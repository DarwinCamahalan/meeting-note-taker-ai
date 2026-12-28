'use client';

import type { Cue } from '../types';
import { Panel } from './panel';
import { SuggestionCard } from './suggestion-card';

/** Newest suggestion first; older and cancelled ones stay visible below it. */
export function SuggestionPanel({ cues }: { cues: readonly Cue[] }) {
  const ordered = [...cues].reverse();
  const latestId = cues[cues.length - 1]?.id;
  return (
    <Panel title="Suggestions" aside="newest first" className="h-full">
      <div className="h-full max-h-[60vh] space-y-3 overflow-y-auto p-4 lg:max-h-none">
        {ordered.length === 0 ? (
          <p className="py-10 text-center text-white/40">
            Suggestions appear when the other person asks a question and finishes their turn.
          </p>
        ) : (
          ordered.map((cue) => <SuggestionCard key={cue.id} cue={cue} isLatest={cue.id === latestId} />)
        )}
      </div>
    </Panel>
  );
}
