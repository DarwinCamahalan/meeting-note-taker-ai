import type { LiveStatus, SourceKind } from '../types';
import { providerLabel } from '../utils/format';

function ModeBadge({ status }: { status: LiveStatus | null }) {
  if (!status) {
    return <span className="rounded-full bg-white/10 px-3 py-1 text-sm text-white/60">checking…</span>;
  }
  if (status.mode === 'demo') {
    return (
      <span className="inline-flex items-center gap-2 rounded-full border border-amber-300/50 bg-amber-300/15 px-3 py-1 text-sm font-semibold text-amber-100">
        <span className="h-2 w-2 rounded-full bg-amber-300" />
        Demo mode
      </span>
    );
  }
  return (
    <span
      title={`Answers from ${providerLabel(status.mode)}`}
      className="inline-flex items-center gap-2 rounded-full border border-emerald-300/50 bg-emerald-300/15 px-3 py-1 text-sm font-semibold text-emerald-100"
    >
      <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-300" />
      Live · {status.model}
    </span>
  );
}

function SourceToggle({
  source,
  onChange,
  micSupported,
  disabled,
}: {
  source: SourceKind;
  onChange: (s: SourceKind) => void;
  micSupported: boolean;
  disabled: boolean;
}) {
  const options: { id: SourceKind; label: string; enabled: boolean }[] = [
    { id: 'demo', label: 'Scripted call', enabled: true },
    { id: 'mic', label: 'Microphone', enabled: micSupported },
    { id: 'typed', label: 'Type', enabled: true },
  ];
  return (
    <div role="radiogroup" aria-label="Transcript source" className="inline-flex rounded-xl border border-white/15 bg-white/5 p-1">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={source === o.id}
          disabled={disabled || !o.enabled}
          title={o.enabled ? undefined : 'Speech recognition is not available in this browser'}
          onClick={() => onChange(o.id)}
          className={`rounded-lg px-3.5 py-1.5 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-40 ${
            source === o.id ? 'bg-white text-ink-950' : 'text-white/70 hover:text-white'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Mode badge, source picker, start/stop and the idempotency re-send button. */
export function ConsoleControls({
  status,
  source,
  onSourceChange,
  micSupported,
  running,
  onStart,
  onStop,
  onResend,
  canResend,
}: {
  status: LiveStatus | null;
  source: SourceKind;
  onSourceChange: (s: SourceKind) => void;
  micSupported: boolean;
  running: boolean;
  onStart: () => void;
  onStop: () => void;
  onResend: () => void;
  canResend: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <ModeBadge status={status} />
      <SourceToggle source={source} onChange={onSourceChange} micSupported={micSupported} disabled={running} />
      <button
        type="button"
        onClick={onResend}
        disabled={!canResend}
        className="btn-secondary !px-4 !py-2"
        title="Send the last request again with the same idempotency key. The server replays its cached answer instead of calling the model."
      >
        Re-send last (idempotency)
      </button>
      {running ? (
        <button type="button" onClick={onStop} className="btn-secondary !border-rose-300/40 !px-5 !py-2 !text-rose-100">
          Stop
        </button>
      ) : (
        <button type="button" onClick={onStart} className="btn-primary !px-5 !py-2">
          Start
        </button>
      )}
    </div>
  );
}
