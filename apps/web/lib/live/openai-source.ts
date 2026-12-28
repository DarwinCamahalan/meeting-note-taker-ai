import type { CueRequestBody } from '@/features/live/types';
import { SYSTEM_PROMPT, buildUserPrompt, filterNoneSentinel } from './prompt';
import { sseData } from './sse';
import type { TokenSourceOptions } from './types';
import { upstreamError } from './upstream-error';

const OPENAI_URL = 'https://api.openai.com/v1/chat/completions';

/** Output budget for older chat models (gpt-4*, gpt-3.5): the answer alone. */
const LEGACY_MAX_TOKENS = 160;
/**
 * Budget for reasoning models. Hidden reasoning tokens count against
 * `max_completion_tokens`, so it must be far above the ~60-token answer or the
 * reply can come back empty with `finish_reason: "length"`.
 */
const REASONING_MAX_COMPLETION_TOKENS = 2048;

/**
 * True for models that take the reasoning-model parameters: gpt-5 and later
 * and the o-series. They reject `temperature`/`top_p` and `max_tokens`.
 */
export function isReasoningModel(model: string): boolean {
  const id = model.trim().toLowerCase();
  if (/^o\d/.test(id)) return true;
  const gpt = /^gpt-(\d+)/.exec(id);
  return gpt !== null && Number(gpt[1]) >= 5;
}

export interface ChatCompletionRequest {
  model: string;
  stream: true;
  messages: { role: 'system' | 'user'; content: string }[];
  max_completion_tokens?: number;
  reasoning_effort?: 'low';
  max_tokens?: number;
  temperature?: number;
}

/** The Chat Completions body for one cue, with parameters that fit the model. */
export function chatCompletionBody(model: string, userPrompt: string): ChatCompletionRequest {
  const base = {
    model,
    stream: true as const,
    messages: [
      { role: 'system' as const, content: SYSTEM_PROMPT },
      { role: 'user' as const, content: userPrompt },
    ],
  };
  if (isReasoningModel(model)) {
    return { ...base, max_completion_tokens: REASONING_MAX_COMPLETION_TOKENS, reasoning_effort: 'low' };
  }
  return { ...base, max_tokens: LEGACY_MAX_TOKENS, temperature: 0.3 };
}

interface ChatCompletionChunk {
  choices?: { delta?: { content?: string | null } }[];
  error?: { message?: string };
}

/** Text deltas from a Chat Completions SSE stream, ending at `[DONE]`. */
export async function* openAiDeltas(body: ReadableStream<Uint8Array>): AsyncGenerator<string> {
  for await (const data of sseData(body)) {
    if (data.trim() === '[DONE]') return;
    const chunk = JSON.parse(data) as ChatCompletionChunk;
    if (chunk.error) throw new Error(`OpenAI stream error: ${chunk.error.message ?? 'unknown'}`);
    const text = chunk.choices?.[0]?.delta?.content;
    if (typeof text === 'string' && text.length > 0) yield text;
  }
}

/**
 * Streams an OpenAI Chat Completions answer for one cue. Uses the caller's
 * abort signal, so cancelling a stale suggestion in the browser also cancels
 * the upstream OpenAI request.
 */
export async function* openAiTokens(body: CueRequestBody, opts: TokenSourceOptions): AsyncGenerator<string, 'none' | 'text'> {
  const res = await fetch(OPENAI_URL, {
    method: 'POST',
    signal: opts.signal,
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${opts.apiKey}`,
    },
    body: JSON.stringify(chatCompletionBody(opts.model, buildUserPrompt(body))),
  });
  if (!res.ok || !res.body) throw await upstreamError('OpenAI', res);
  return yield* filterNoneSentinel(openAiDeltas(res.body));
}
