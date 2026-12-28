import type { LiveStatus, SourceKind } from '../types';
import { providerLabel } from '../utils/format';

const INPUT: Record<SourceKind, string> = {
  demo: 'Input: a scripted sample call with simulated STT timing, including one late and one duplicate segment.',
  mic: 'Input: your microphone through the browser’s speech recognition. Speech counts as the other party, so ask a question out loud.',
  typed: 'Input: lines you type, each sent as the next transcript segment from the speaker you pick.',
};

/** Says plainly what is real and what is scripted in the current mode. */
export function ModeBanner({ status, source, micError }: { status: LiveStatus | null; source: SourceKind; micError: string | null }) {
  if (micError) {
    return <p className="rounded-xl border border-rose-400/40 bg-rose-400/10 px-4 py-3 text-rose-100">{micError}</p>;
  }
  if (!status) return null;

  const demo = status.mode === 'demo';
  const headline = demo
    ? 'Demo mode: answers are scripted text streamed with model-like timing. No model is called.'
    : `Live: answers stream from ${providerLabel(status.mode)} ${status.model}. Cancelling a card aborts the upstream request.`;

  return (
    <details
      className={`group rounded-xl border px-4 py-2.5 text-[15px] leading-relaxed ${
        demo ? 'border-amber-300/30 bg-amber-300/[0.07] text-amber-50/90' : 'border-emerald-300/30 bg-emerald-300/[0.06] text-emerald-50/90'
      }`}
    >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4">
        <span>
          {headline}
          {source !== 'demo' ? <span className="block text-white/70">{INPUT[source]}</span> : null}
        </span>
        <span className="shrink-0 text-sm text-white/50 group-open:hidden">What is real?</span>
        <span className="hidden shrink-0 text-sm text-white/50 group-open:inline">Hide</span>
      </summary>
      <div className="mt-2 space-y-1 border-t border-white/10 pt-2 text-white/75">
        {source === 'demo' ? <p>{INPUT[source]}</p> : null}
        {demo ? <p>Set ANTHROPIC_API_KEY (Claude) or OPENAI_API_KEY (OpenAI) in apps/web/.env.local to get real answers through the same route.</p> : null}
        <p>
          Real in every mode: sequence ordering, duplicate drop, the end-of-turn decision, streaming over fetch,
          AbortController cancel (client and server), idempotency keys and correlation ids.
        </p>
      </div>
    </details>
  );
}
