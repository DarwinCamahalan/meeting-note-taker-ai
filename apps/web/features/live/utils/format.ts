import type { Cue, CueLatency, CueMode, SessionMetrics } from '../types';

/** Human name of the backend behind a mode, for badges and the pipeline strip. */
export function providerLabel(mode: CueMode | undefined): string {
  if (mode === 'claude') return 'Claude';
  if (mode === 'openai') return 'OpenAI';
  if (mode === 'demo') return 'Model (demo)';
  return 'Model';
}

/** Short random id with a readable prefix, e.g. `cue_7f3a9c`. */
export function shortId(prefix: string): string {
  const bytes = new Uint8Array(4);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${prefix}_${hex}`;
}

/** The key that makes one trigger segment ask at most once. */
export function idempotencyKey(sessionId: string, triggerSeq: number): string {
  return `${sessionId}:${triggerSeq}`;
}

/** `412 ms`, `1.24 s`, or an em dash for a value not measured yet. */
export function formatMs(ms: number | undefined | null): string {
  if (ms === undefined || ms === null || !Number.isFinite(ms)) return '—';
  if (ms < 1000) return `${Math.round(ms)} ms`;
  return `${(ms / 1000).toFixed(2)} s`;
}

/** `00:12.4` from a ms offset, for log timestamps. */
export function formatClock(ms: number): string {
  const total = Math.max(0, ms) / 1000;
  const minutes = Math.floor(total / 60);
  const seconds = (total % 60).toFixed(1).padStart(4, '0');
  return `${String(minutes).padStart(2, '0')}:${seconds}`;
}

/** Median of the defined values, or null when there are none. */
export function median(values: readonly (number | undefined)[]): number | null {
  const nums = values.filter((v): v is number => v !== undefined).sort((a, b) => a - b);
  if (nums.length === 0) return null;
  const mid = Math.floor(nums.length / 2);
  return nums.length % 2 === 0 ? ((nums[mid - 1] ?? 0) + (nums[mid] ?? 0)) / 2 : (nums[mid] ?? null);
}

/** Fold the cue list and counters into the metrics row. */
export function computeMetrics(
  cues: readonly Cue[],
  counters: { deduped: number; reordered: number },
): SessionMetrics {
  // Replays come from the idempotency cache, not the model, so they would flatter the medians.
  const answered = cues.filter((c) => c.status === 'answered' && !c.replayed);
  return {
    answered: answered.length,
    stale: cues.filter((c) => c.status === 'stale').length,
    deduped: counters.deduped,
    reordered: counters.reordered,
    p50Ttft: median(answered.map((c) => c.latency.ttft)),
    p50EndToEnd: median(answered.map((c) => c.latency.endToEnd)),
  };
}

/**
 * User-perceived budget from end of speech to first token on screen
 * (docs/21-ai-pipeline.md §4: full e2e p95 < 1.2 s).
 */
export const E2E_BUDGET_MS = 1200;

/** Tone for an end-to-end number against the budget. */
export function budgetTone(latency: CueLatency): 'good' | 'warn' | 'bad' | 'none' {
  const e2e = latency.endToEnd;
  if (e2e === undefined) return 'none';
  if (e2e <= E2E_BUDGET_MS) return 'good';
  if (e2e <= E2E_BUDGET_MS * 1.5) return 'warn';
  return 'bad';
}
