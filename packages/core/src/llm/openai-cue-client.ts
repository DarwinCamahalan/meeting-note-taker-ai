import { randomUUID } from 'node:crypto';
import type { CueEvent } from '@cue/types';
import type { CueContext } from '../types.js';
import {
  NONE_SENTINEL,
  SESSION_RAG_HEADER,
  STABLE_SYSTEM_PROMPT,
  buildCueUserPrompt,
  type CueStreamOverrides,
} from './claude-cue-client.js';

/** Default OpenAI model for live cues (fast, low cost). */
export const DEFAULT_OPENAI_CUE_MODEL = 'gpt-6.2-sol';

/** Same glanceable ceiling as the Claude path. */
const MAX_TOKENS = 160;

const OPENAI_URL = 'https://api.openai.com/v1/chat/completions';

/** Construction options for the OpenAI cue client. */
export interface OpenAiCueOptions {
  apiKey: string;
  /** Override the model id; defaults to {@link DEFAULT_OPENAI_CUE_MODEL}. */
  model?: string;
  /** Injected for tests; defaults to the global fetch. */
  fetchImpl?: typeof fetch;
}

/**
 * Newer OpenAI models (gpt-5 and later, o-series) take `max_completion_tokens`
 * and `reasoning_effort`, and reject `temperature`. Their reasoning tokens
 * count against the completion budget, so the budget is widened.
 */
export function openAiGenerationParams(model: string, maxTokens: number): Record<string, unknown> {
  if (/^(gpt-([5-9]|\d{2})|o\d)/.test(model)) {
    return { max_completion_tokens: maxTokens * 4, reasoning_effort: 'low' };
  }
  return { max_tokens: maxTokens, temperature: 0.3 };
}

/**
 * Streaming cue generation over OpenAI Chat Completions, with the same output
 * contract as {@link ClaudeCueClient}: `delta` frames, then `done`; a reply of
 * `<none>` becomes one `none` frame. Uses fetch + SSE, so no extra dependency.
 */
export class OpenAiCueClient {
  private readonly apiKey: string;
  private readonly model: string;
  private readonly fetchImpl: typeof fetch;

  constructor(options: OpenAiCueOptions) {
    this.apiKey = options.apiKey;
    this.model = options.model || DEFAULT_OPENAI_CUE_MODEL;
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  get modelId(): string {
    return this.model;
  }

  private buildSystem(context: CueContext): string {
    const sessionBlock = context.rag?.sessionBlock?.trim();
    return sessionBlock
      ? `${STABLE_SYSTEM_PROMPT}\n\n${SESSION_RAG_HEADER}${sessionBlock}`
      : STABLE_SYSTEM_PROMPT;
  }

  async *streamCue(
    context: CueContext,
    signal?: AbortSignal,
    overrides?: CueStreamOverrides,
  ): AsyncGenerator<CueEvent> {
    const id = randomUUID();
    const maxTokens = clampMaxTokens(overrides?.maxTokens);
    let buffer = '';
    let committed = false;

    try {
      const res = await this.fetchImpl(OPENAI_URL, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${this.apiKey}` },
        body: JSON.stringify({
          model: this.model,
          stream: true,
          messages: [
            { role: 'system', content: this.buildSystem(context) },
            { role: 'user', content: buildCueUserPrompt(context) },
          ],
          ...openAiGenerationParams(this.model, maxTokens),
        }),
        ...(signal ? { signal } : {}),
      });
      if (!res.ok || !res.body) {
        yield { kind: 'error', id, text: await describeHttpError(res) };
        return;
      }

      for await (const text of readDeltas(res.body)) {
        if (signal?.aborted) return;
        if (committed) {
          yield { kind: 'delta', id, text };
          continue;
        }
        buffer += text;
        if (NONE_SENTINEL.startsWith(buffer.trim())) continue;
        committed = true;
        yield { kind: 'delta', id, text: buffer };
      }
    } catch (err) {
      if (signal?.aborted) return;
      yield { kind: 'error', id, text: err instanceof Error ? err.message : String(err) };
      return;
    }

    if (!committed) {
      if (buffer.trim() === NONE_SENTINEL) {
        yield { kind: 'none', id };
        return;
      }
      if (buffer.length > 0) yield { kind: 'delta', id, text: buffer };
    }
    yield { kind: 'done', id };
  }
}

/** Yield the text deltas from an OpenAI SSE stream. */
async function* readDeltas(body: ReadableStream<Uint8Array>): AsyncGenerator<string> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let pending = '';
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      pending += decoder.decode(value, { stream: true });
      let newline: number;
      while ((newline = pending.indexOf('\n')) >= 0) {
        const line = pending.slice(0, newline).trim();
        pending = pending.slice(newline + 1);
        if (!line.startsWith('data:')) continue;
        const data = line.slice(5).trim();
        if (data === '[DONE]') return;
        const text = parseDelta(data);
        if (text) yield text;
      }
    }
  } finally {
    reader.releaseLock();
  }
}

function parseDelta(data: string): string | undefined {
  try {
    const json = JSON.parse(data) as { choices?: { delta?: { content?: string } }[] };
    return json.choices?.[0]?.delta?.content ?? undefined;
  } catch {
    return undefined;
  }
}

/** A readable error that never echoes the key. */
async function describeHttpError(res: Response): Promise<string> {
  let detail = '';
  try {
    const json = (await res.json()) as { error?: { message?: string } };
    detail = json.error?.message ?? '';
  } catch {
    /* body was not JSON */
  }
  const hint =
    res.status === 401 ? 'OpenAI rejected the API key'
    : res.status === 404 ? 'OpenAI model not found'
    : res.status === 429 ? 'OpenAI rate limit or quota reached'
    : `OpenAI request failed (${res.status})`;
  return detail ? `${hint}: ${detail.replace(/sk-[A-Za-z0-9_-]+/g, 'sk-…')}` : hint;
}

function clampMaxTokens(override?: number): number {
  if (override === undefined || !Number.isFinite(override) || override <= 0) return MAX_TOKENS;
  return Math.min(MAX_TOKENS, Math.floor(override));
}
