import type { CueFrame, CueRequestBody } from '@/features/live/types';
import { claudeTokens } from './claude-source';
import { liveConfig } from './config';
import { openAiTokens } from './openai-source';
import { demoTokens } from './demo-source';
import { complete, release } from './idempotency-store';
import { liveLog } from './log';

const encoder = new TextEncoder();

function frame(f: CueFrame): Uint8Array {
  return encoder.encode(`${JSON.stringify(f)}\n`);
}

const NDJSON_HEADERS = {
  'content-type': 'application/x-ndjson; charset=utf-8',
  'cache-control': 'no-store, no-transform',
  'x-accel-buffering': 'no',
};

/** A finished answer replayed from the idempotency store, no model call. */
export function replayResponse(body: CueRequestBody, cached: { text: string; none: boolean }): Response {
  const { mode, model } = liveConfig();
  liveLog('cue.replayed', body.cueId, { key: body.idempotencyKey, chars: cached.text.length });
  const frames: CueFrame[] = [
    { type: 'meta', cueId: body.cueId, mode, model },
    ...(cached.none ? [{ type: 'none' } as const] : [{ type: 'delta', text: cached.text } as const]),
    { type: 'done', serverTtftMs: 0, serverTotalMs: 0, replayed: true },
  ];
  return new Response(frames.map((f) => JSON.stringify(f)).join('\n') + '\n', {
    headers: { ...NDJSON_HEADERS, 'x-correlation-id': body.cueId },
  });
}

/**
 * Streams one cue as NDJSON frames. The upstream token source (Claude, OpenAI
 * or the scripted demo) runs under an AbortController tied to the client request,
 * so a cancelled suggestion stops the model call as well as the UI.
 */
export function streamCueResponse(body: CueRequestBody, requestSignal: AbortSignal): Response {
  const { provider, mode, model, apiKey } = liveConfig();
  const upstream = new AbortController();
  const onClientAbort = (): void => upstream.abort(new Error('client aborted'));
  requestSignal.addEventListener('abort', onClientAbort, { once: true });

  const started = performance.now();
  liveLog('cue.request', body.cueId, {
    mode,
    model,
    key: body.idempotencyKey,
    transcriptLines: body.transcript.length,
    questionChars: body.question.length,
  });

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let text = '';
      let ttft: number | null = null;
      try {
        controller.enqueue(frame({ type: 'meta', cueId: body.cueId, mode, model }));
        const tokens: AsyncGenerator<string, 'none' | 'text'> =
          provider === 'anthropic' && apiKey
            ? claudeTokens(body, { apiKey, model, signal: upstream.signal })
            : provider === 'openai' && apiKey
              ? openAiTokens(body, { apiKey, model, signal: upstream.signal })
              : demoTokens(body.answerKey, upstream.signal);

        let step = await tokens.next();
        while (!step.done) {
          if (ttft === null) {
            ttft = performance.now() - started;
            liveLog('cue.first_token', body.cueId, { ttftMs: Math.round(ttft) });
          }
          text += step.value;
          controller.enqueue(frame({ type: 'delta', text: step.value }));
          step = await tokens.next();
        }

        const none = step.value === 'none';
        if (none) {
          controller.enqueue(frame({ type: 'none' }));
          liveLog('cue.none', body.cueId);
        }
        const total = performance.now() - started;
        complete(body.idempotencyKey, body.cueId, text, none);
        controller.enqueue(
          frame({ type: 'done', serverTtftMs: ttft === null ? null : Math.round(ttft), serverTotalMs: Math.round(total), replayed: false }),
        );
        liveLog('cue.done', body.cueId, { totalMs: Math.round(total), chars: text.length });
        controller.close();
      } catch (err) {
        release(body.idempotencyKey);
        if (upstream.signal.aborted) {
          liveLog('cue.aborted', body.cueId, { afterMs: Math.round(performance.now() - started), chars: text.length });
          try {
            controller.close();
          } catch {
            // The client is already gone.
          }
          return;
        }
        const message = err instanceof Error ? err.message : String(err);
        liveLog('cue.error', body.cueId, { message });
        controller.enqueue(frame({ type: 'error', message }));
        controller.close();
      } finally {
        requestSignal.removeEventListener('abort', onClientAbort);
      }
    },
    cancel() {
      upstream.abort(new Error('client cancelled stream'));
    },
  });

  return new Response(stream, { headers: { ...NDJSON_HEADERS, 'x-correlation-id': body.cueId } });
}
