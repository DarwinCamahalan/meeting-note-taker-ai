import type { CueRequestBody } from '@/features/live/types';
import { SYSTEM_PROMPT, buildUserPrompt, filterNoneSentinel } from './prompt';
import { sseData } from './sse';
import { upstreamError } from './upstream-error';
import type { TokenSourceOptions } from './types';

const ANTHROPIC_URL = 'https://api.anthropic.com/v1/messages';
const MAX_TOKENS = 160;

interface AnthropicEvent {
  type?: string;
  delta?: { type?: string; text?: string };
  error?: { message?: string };
}

/** Text deltas from an Anthropic Messages SSE stream. */
async function* anthropicDeltas(body: ReadableStream<Uint8Array>): AsyncGenerator<string> {
  for await (const data of sseData(body)) {
    const event = JSON.parse(data) as AnthropicEvent;
    if (event.type === 'error') throw new Error(`Anthropic stream error: ${event.error?.message ?? 'unknown'}`);
    if (event.type === 'content_block_delta' && event.delta?.type === 'text_delta') yield event.delta.text ?? '';
  }
}

/**
 * Streams Claude's text for one cue. The request is made with the caller's
 * abort signal, so when the browser cancels a stale suggestion the upstream
 * Anthropic request is cancelled too and stops costing tokens.
 */
export async function* claudeTokens(body: CueRequestBody, opts: TokenSourceOptions): AsyncGenerator<string, 'none' | 'text'> {
  const res = await fetch(ANTHROPIC_URL, {
    method: 'POST',
    signal: opts.signal,
    headers: {
      'content-type': 'application/json',
      'x-api-key': opts.apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: opts.model,
      max_tokens: MAX_TOKENS,
      stream: true,
      system: [{ type: 'text', text: SYSTEM_PROMPT, cache_control: { type: 'ephemeral' } }],
      messages: [{ role: 'user', content: buildUserPrompt(body) }],
    }),
  });
  if (!res.ok || !res.body) throw await upstreamError('Anthropic', res);
  return yield* filterNoneSentinel(anthropicDeltas(res.body));
}

