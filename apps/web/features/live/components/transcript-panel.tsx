'use client';

import type { Segment, Speaker } from '../types';
import { useAutoScroll } from '../hooks/use-auto-scroll';
import { formatMs } from '../utils/format';
import type { InterimLine } from '../utils/pipeline-reducer';
import { Panel } from './panel';

const SPEAKER: Record<Speaker, { name: string; badge: string }> = {
  them: { name: 'Them', badge: 'bg-sky-400/15 text-sky-200 border-sky-400/30' },
  you: { name: 'You', badge: 'bg-cue-500/20 text-cue-100 border-cue-400/30' },
};

function SeqTag({ seq }: { seq: number }) {
  return <span className="font-mono text-xs tabular-nums text-white/35">#{seq}</span>;
}

function Line({ seq, speaker, children, meta }: { seq: number; speaker: Speaker; children: React.ReactNode; meta?: React.ReactNode }) {
  const s = SPEAKER[speaker];
  return (
    <li className="flex gap-3 px-5 py-2.5">
      <div className="flex w-16 shrink-0 flex-col items-start gap-1 pt-0.5">
        <span className={`rounded-md border px-2 py-0.5 text-xs font-semibold ${s.badge}`}>{s.name}</span>
        <SeqTag seq={seq} />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-lg leading-relaxed">{children}</p>
        {meta ? <div className="mt-0.5 text-xs text-white/40">{meta}</div> : null}
      </div>
    </li>
  );
}

/** Ordered finals, then held and interim lines still in progress. */
export function TranscriptPanel({
  segments,
  interims,
  held,
}: {
  segments: readonly Segment[];
  interims: readonly InterimLine[];
  held: readonly number[];
}) {
  const ref = useAutoScroll<HTMLDivElement>(`${segments.length}:${interims.map((i) => i.text.length).join(',')}`);
  const empty = segments.length === 0 && interims.length === 0;

  return (
    <Panel title="Live transcript" aside="ordered by sequence number" className="h-full">
      <div ref={ref} className="h-full max-h-[52vh] overflow-y-auto py-2 lg:max-h-none">
        {empty ? (
          <p className="px-5 py-10 text-center text-white/40">Press Start to stream the call.</p>
        ) : (
          <ol>
            {segments.map((s) => (
              <Line
                key={`f${s.seq}`}
                seq={s.seq}
                speaker={s.speaker}
                meta={
                  <>
                    final · stt {formatMs(s.finalAt - s.speechEndAt)}
                    {s.orderedAt - s.finalAt > 5 ? (
                      <span className="text-amber-300/80"> · held {formatMs(s.orderedAt - s.finalAt)} for order</span>
                    ) : null}
                  </>
                }
              >
                <span className="text-white/95">{s.text}</span>
              </Line>
            ))}
            {interims.map((l) => (
              <Line
                key={`i${l.seq}`}
                seq={l.seq}
                speaker={l.speaker}
                meta={held.includes(l.seq) ? <span className="text-amber-300/80">final received, waiting for earlier segment</span> : 'interim'}
              >
                <span className="italic text-white/50">{l.text}</span>
                <span aria-hidden className="ml-1 inline-block h-5 w-0.5 translate-y-1 animate-pulse bg-cue-300" />
              </Line>
            ))}
          </ol>
        )}
      </div>
    </Panel>
  );
}
