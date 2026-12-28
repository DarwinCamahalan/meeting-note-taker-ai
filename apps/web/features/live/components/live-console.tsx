'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Wordmark } from '@/features/marketing/wordmark';
import { useLivePipeline } from '../hooks/use-live-pipeline';
import { useLiveStatus } from '../hooks/use-live-status';
import { INTERVIEW_SCENARIO } from '../scenarios';
import type { SourceKind } from '../types';
import { ConsoleControls } from './console-controls';
import { EventLog } from './event-log';
import { MetricsRow } from './metrics-row';
import { ModeBanner } from './mode-banner';
import { PipelineStrip } from './pipeline-strip';
import { SuggestionPanel } from './suggestion-panel';
import { TranscriptPanel } from './transcript-panel';
import { TypedInput } from './typed-input';

/**
 * The live pipeline console. Orchestration only: state and behaviour live in
 * {@link useLivePipeline}; each panel is a focused component.
 */
export function LiveConsole() {
  const [source, setSource] = useState<SourceKind>('demo');
  const status = useLiveStatus();
  const p = useLivePipeline(INTERVIEW_SCENARIO, source);
  const canResend = p.state.cues.some((c) => c.status === 'answered');

  return (
    <div className="mx-auto flex max-w-[1600px] flex-col gap-5 px-5 py-5 lg:px-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Link href="/" aria-label="AssistMe home">
            <Wordmark size={32} />
          </Link>
          <div className="hidden h-8 w-px bg-white/15 sm:block" />
          <div>
            <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Live pipeline</h1>
            <p className="text-sm text-white/55">audio → transcript → decide → Claude → suggestion</p>
          </div>
        </div>
        <ConsoleControls
          status={status}
          source={source}
          onSourceChange={setSource}
          micSupported={p.micSupported}
          running={p.running}
          onStart={p.start}
          onStop={p.stop}
          onResend={p.resendLast}
          canResend={canResend}
        />
      </header>

      <ModeBanner status={status} source={source} micError={p.micError} />

      {source === 'typed' ? <TypedInput running={p.running} onSubmit={p.submitTyped} /> : null}

      {p.progress !== null ? (
        <div className="h-1 overflow-hidden rounded-full bg-white/10" aria-hidden>
          <div className="h-full rounded-full bg-cue-400 transition-[width] duration-200" style={{ width: `${p.progress * 100}%` }} />
        </div>
      ) : null}

      <PipelineStrip stages={p.stages} />
      <MetricsRow metrics={p.metrics} />

      <div className="grid gap-5 lg:h-[56vh] lg:grid-cols-12">
        <div className="min-h-0 lg:col-span-5">
          <TranscriptPanel segments={p.state.segments} interims={p.state.interims} held={p.state.held} />
        </div>
        <div className="min-h-0 lg:col-span-7">
          <SuggestionPanel cues={p.state.cues} />
        </div>
      </div>

      <EventLog logs={p.state.logs} />
    </div>
  );
}
