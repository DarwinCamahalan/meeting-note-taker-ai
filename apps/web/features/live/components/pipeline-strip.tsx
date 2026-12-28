import type { StageState, StageView } from '../types';
import { formatMs } from '../utils/format';

const STATE_STYLE: Record<StageState, { ring: string; dot: string; text: string; label: string }> = {
  idle: { ring: 'border-white/10 bg-white/[0.03]', dot: 'bg-white/25', text: 'text-white/40', label: 'idle' },
  active: {
    ring: 'border-cue-400/70 bg-cue-500/15 shadow-[0_0_0_1px] shadow-cue-400/40',
    dot: 'bg-cue-300 animate-pulse',
    text: 'text-cue-200',
    label: 'live',
  },
  done: { ring: 'border-emerald-400/40 bg-emerald-400/[0.08]', dot: 'bg-emerald-400', text: 'text-emerald-300', label: 'done' },
  cancelled: { ring: 'border-amber-400/50 bg-amber-400/10', dot: 'bg-amber-400', text: 'text-amber-300', label: 'cancelled' },
  error: { ring: 'border-rose-400/50 bg-rose-400/10', dot: 'bg-rose-400', text: 'text-rose-300', label: 'error' },
};

/** What each node's latency measures, shown under the number. */
const LATENCY_LABEL: Record<StageView['id'], string> = {
  audio: 'speech end → STT final',
  transcript: 'reorder wait',
  decide: 'end-of-turn wait',
  claude: 'time to first token',
  suggestion: 'speech end → first token',
};

function Arrow({ active }: { active: boolean }) {
  return (
    <div aria-hidden className="hidden items-center lg:flex">
      <div className={`h-0.5 w-6 rounded ${active ? 'bg-cue-400' : 'bg-white/15'}`} />
      <div
        className={`h-0 w-0 border-y-[5px] border-l-[7px] border-y-transparent ${active ? 'border-l-cue-400' : 'border-l-white/15'}`}
      />
    </div>
  );
}

/** Audio → Transcript → Decide → Model (Claude or OpenAI) → Suggestion, with per-step latency for the latest cue. */
export function PipelineStrip({ stages }: { stages: readonly StageView[] }) {
  return (
    <ol className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:flex lg:items-stretch lg:gap-0" aria-label="Pipeline stages">
      {stages.map((stage, i) => {
        const style = STATE_STYLE[stage.state];
        const next = stages[i + 1];
        return (
          <li key={stage.id} className="flex items-stretch lg:flex-1">
            <div className={`flex w-full flex-col rounded-xl border px-4 py-3 transition-colors duration-300 ${style.ring}`}>
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold uppercase tracking-wider text-white/85">{stage.label}</span>
                <span className={`flex items-center gap-1.5 text-xs font-medium ${style.text}`}>
                  <span className={`h-2 w-2 rounded-full ${style.dot}`} />
                  {style.label}
                </span>
              </div>
              <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-white">
                {formatMs(stage.latencyMs)}
              </div>
              <div className="text-xs text-white/45">{LATENCY_LABEL[stage.id]}</div>
              <div className="mt-1.5 truncate text-sm text-white/65" title={stage.detail}>
                {stage.detail}
              </div>
            </div>
            {next ? <Arrow active={stage.state === 'done' && next.state !== 'idle'} /> : null}
          </li>
        );
      })}
    </ol>
  );
}
