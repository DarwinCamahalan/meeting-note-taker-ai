import type { Cue, CueStatus } from '../types';
import { budgetTone, formatMs } from '../utils/format';
import { statusLabel } from '../utils/stages';

const STATUS_STYLE: Record<CueStatus, { card: string; pill: string }> = {
  deciding: { card: 'border-white/15 bg-white/[0.03]', pill: 'bg-white/10 text-white/70' },
  requesting: { card: 'border-cue-400/40 bg-cue-500/[0.07]', pill: 'bg-cue-500/25 text-cue-100' },
  streaming: { card: 'border-cue-400/70 bg-cue-500/10 shadow-lg shadow-cue-700/20', pill: 'bg-cue-400 text-ink-950' },
  answered: { card: 'border-emerald-400/35 bg-emerald-400/[0.05]', pill: 'bg-emerald-400/20 text-emerald-200' },
  none: { card: 'border-white/10 bg-white/[0.02]', pill: 'bg-white/10 text-white/60' },
  stale: { card: 'border-amber-400/30 bg-amber-400/[0.04] opacity-75', pill: 'bg-amber-400/20 text-amber-200' },
  error: { card: 'border-rose-400/40 bg-rose-400/[0.06]', pill: 'bg-rose-400/20 text-rose-200' },
};

const TONE: Record<ReturnType<typeof budgetTone>, string> = {
  good: 'text-emerald-300',
  warn: 'text-amber-300',
  bad: 'text-rose-300',
  none: 'text-white/40',
};

function Chip({ label, value, className = '' }: { label: string; value: number | undefined; className?: string }) {
  return (
    <span className="inline-flex items-baseline gap-1.5 rounded-md bg-black/25 px-2 py-1 text-xs">
      <span className="text-white/45">{label}</span>
      <span className={`font-mono font-semibold tabular-nums ${className || 'text-white/85'}`}>{formatMs(value)}</span>
    </span>
  );
}

/** One suggestion with its lifecycle state, correlation id and latency breakdown. */
export function SuggestionCard({ cue, isLatest }: { cue: Cue; isLatest: boolean }) {
  const style = STATUS_STYLE[cue.status];
  const l = cue.latency;
  const waiting = cue.status === 'deciding' || cue.status === 'requesting';

  return (
    <article className={`rounded-xl border p-4 transition-all duration-300 ${style.card}`}>
      <header className="flex flex-wrap items-center gap-2">
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${style.pill}`}>{statusLabel(cue)}</span>
        {cue.mode === 'demo' ? (
          <span className="rounded-full border border-amber-300/40 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-amber-200">
            demo answer
          </span>
        ) : null}
        <span className="font-mono text-xs text-white/40">seq #{cue.triggerSeq}</span>
        <span className="ml-auto font-mono text-xs text-white/40" title="Correlation id (x-correlation-id)">
          {cue.id}
        </span>
      </header>

      <p className="mt-2 text-sm text-white/55">
        <span className="text-white/35">Q: </span>
        {cue.question}
      </p>

      <div className={`mt-2 min-h-[1.75rem] text-xl leading-relaxed ${cue.status === 'stale' ? 'text-white/50 line-through decoration-amber-400/50' : 'text-white'}`}>
        {cue.text}
        {cue.status === 'streaming' && isLatest ? (
          <span aria-hidden className="ml-1 inline-block h-5 w-2 translate-y-0.5 animate-pulse rounded-sm bg-cue-300" />
        ) : null}
        {waiting ? (
          <span className="text-base text-white/45">
            {cue.status === 'deciding' ? 'Waiting for the end of the turn…' : 'Waiting for the first token…'}
          </span>
        ) : null}
      </div>

      {cue.note ? <p className="mt-2 text-sm text-amber-200/80">{cue.note}</p> : null}

      <footer className="mt-3 flex flex-wrap gap-1.5">
        <Chip label="stt" value={l.stt} />
        <Chip label="order" value={l.order} />
        <Chip label="decide" value={l.decide} />
        <Chip label="ttft" value={l.ttft} />
        <Chip label="stream" value={l.stream} />
        <Chip label="end-to-end" value={l.endToEnd} className={TONE[budgetTone(l)]} />
      </footer>
    </article>
  );
}
