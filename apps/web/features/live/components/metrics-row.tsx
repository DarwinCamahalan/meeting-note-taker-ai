import type { SessionMetrics } from '../types';
import { E2E_BUDGET_MS, formatMs } from '../utils/format';

function Metric({ label, value, tone = 'default' }: { label: string; value: string; tone?: 'default' | 'good' | 'warn' }) {
  const color = tone === 'good' ? 'text-emerald-300' : tone === 'warn' ? 'text-amber-300' : 'text-white';
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3">
      <div className="text-xs font-medium uppercase tracking-wider text-white/50">{label}</div>
      <div className={`mt-1 font-mono text-xl font-semibold tabular-nums ${color}`}>{value}</div>
    </div>
  );
}

/** Session totals: answered, cancelled, deduped, reordered, and median latencies. */
export function MetricsRow({ metrics }: { metrics: SessionMetrics }) {
  const e2e = metrics.p50EndToEnd;
  const e2eTone = e2e === null ? 'default' : e2e <= E2E_BUDGET_MS ? 'good' : 'warn';
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
      <Metric label="Answered" value={String(metrics.answered)} />
      <Metric label="Cancelled (stale)" value={String(metrics.stale)} tone={metrics.stale > 0 ? 'warn' : 'default'} />
      <Metric label="Duplicates dropped" value={String(metrics.deduped)} />
      <Metric label="Held for order" value={String(metrics.reordered)} />
      <Metric label="p50 first token" value={formatMs(metrics.p50Ttft)} />
      <Metric label={`p50 end-to-end · budget ${E2E_BUDGET_MS} ms`} value={formatMs(e2e)} tone={e2eTone} />
    </div>
  );
}
