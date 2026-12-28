/**
 * In-memory idempotency store for cue requests, keyed on
 * `${sessionId}:${triggerSeq}`. A repeated key either replays the finished
 * answer or is refused while the first request is still running, so a retry
 * or a redelivered transcript never pays for a second model call.
 *
 * Process-local by design: enough for one Next.js server. A multi-instance
 * deployment would move this to Redis with the same interface.
 */
type Entry =
  | { state: 'in_flight'; cueId: string; at: number }
  | { state: 'done'; cueId: string; at: number; text: string; none: boolean };

const TTL_MS = 10 * 60_000;
const MAX_ENTRIES = 500;

const entries = new Map<string, Entry>();

function prune(now: number): void {
  for (const [key, entry] of entries) {
    if (now - entry.at > TTL_MS) entries.delete(key);
  }
  while (entries.size > MAX_ENTRIES) {
    const oldest = entries.keys().next().value;
    if (oldest === undefined) break;
    entries.delete(oldest);
  }
}

export type ClaimResult =
  | { kind: 'claimed' }
  | { kind: 'in_flight'; cueId: string }
  | { kind: 'done'; cueId: string; text: string; none: boolean };

/** Claim a key for a new request, or report what already holds it. */
export function claim(key: string, cueId: string): ClaimResult {
  const now = Date.now();
  prune(now);
  const existing = entries.get(key);
  if (existing?.state === 'in_flight') return { kind: 'in_flight', cueId: existing.cueId };
  if (existing?.state === 'done') {
    return { kind: 'done', cueId: existing.cueId, text: existing.text, none: existing.none };
  }
  entries.set(key, { state: 'in_flight', cueId, at: now });
  return { kind: 'claimed' };
}

/** Record a finished answer so a repeat of the key can be replayed. */
export function complete(key: string, cueId: string, text: string, none: boolean): void {
  entries.set(key, { state: 'done', cueId, at: Date.now(), text, none });
}

/** Free a key whose request was aborted or failed, so a retry may run. */
export function release(key: string): void {
  entries.delete(key);
}
