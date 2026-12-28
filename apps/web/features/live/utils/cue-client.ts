import type { CueFrame, CueMode, CueRequestBody } from '../types';

export interface CueStreamHandlers {
  onMeta: (mode: CueMode, model: string) => void;
  onDelta: (text: string) => void;
  onNone: () => void;
  onDone: (info: { serverTtftMs: number | null; serverTotalMs: number; replayed: boolean }) => void;
  onError: (message: string) => void;
}

/** Thrown for a 409: the server already has this idempotency key in flight. */
export class DuplicateInFlightError extends Error {
  constructor(readonly owner: string) {
    super(`duplicate of in-flight cue ${owner}`);
  }
}

function isAbort(err: unknown): boolean {
  return err instanceof DOMException && err.name === 'AbortError';
}

/**
 * POST one cue request and read the NDJSON reply frame by frame. Aborting
 * `signal` cancels the fetch, which closes the stream and, on the server,
 * aborts the upstream model call. An abort resolves quietly; callers already
 * know they cancelled.
 */
export async function streamCue(
  body: CueRequestBody,
  signal: AbortSignal,
  handlers: CueStreamHandlers,
): Promise<void> {
  try {
    const res = await fetch('/api/live/cue', {
      method: 'POST',
      signal,
      headers: { 'content-type': 'application/json', 'x-correlation-id': body.cueId },
      body: JSON.stringify(body),
    });
    if (res.status === 409) {
      const info = (await res.json().catch(() => ({}))) as { owner?: string };
      throw new DuplicateInFlightError(info.owner ?? 'unknown');
    }
    if (!res.ok || !res.body) {
      handlers.onError(`HTTP ${res.status}`);
      return;
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let newline = buffer.indexOf('\n');
      while (newline !== -1) {
        const line = buffer.slice(0, newline).trim();
        buffer = buffer.slice(newline + 1);
        if (line) dispatchFrame(JSON.parse(line) as CueFrame, handlers);
        newline = buffer.indexOf('\n');
      }
    }
  } catch (err) {
    if (isAbort(err) || signal.aborted) return;
    if (err instanceof DuplicateInFlightError) throw err;
    handlers.onError(err instanceof Error ? err.message : String(err));
  }
}

function dispatchFrame(frame: CueFrame, handlers: CueStreamHandlers): void {
  switch (frame.type) {
    case 'meta':
      handlers.onMeta(frame.mode, frame.model);
      break;
    case 'delta':
      handlers.onDelta(frame.text);
      break;
    case 'none':
      handlers.onNone();
      break;
    case 'done':
      handlers.onDone(frame);
      break;
    case 'error':
      handlers.onError(frame.message);
      break;
  }
}
