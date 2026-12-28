'use client';

import type { LogEntry, LogLevel, StageId } from '../types';
import { useAutoScroll } from '../hooks/use-auto-scroll';
import { formatClock } from '../utils/format';
import { Panel } from './panel';

const LEVEL: Record<LogLevel, string> = {
  info: 'text-sky-300',
  warn: 'text-amber-300',
  error: 'text-rose-300',
};

const STAGE: Record<StageId, string> = {
  audio: 'audio',
  transcript: 'transcript',
  decide: 'decide',
  claude: 'claude',
  suggestion: 'suggestion',
};

/** Structured event log; every cue line carries its correlation id. */
export function EventLog({ logs }: { logs: readonly LogEntry[] }) {
  const ref = useAutoScroll<HTMLDivElement>(logs.length);
  return (
    <Panel title="Event log" aside="correlation ids match the server logs">
      <div ref={ref} className="h-56 overflow-y-auto px-5 py-3 font-mono text-[13px] leading-6">
        {logs.length === 0 ? (
          <p className="text-white/35">No events yet.</p>
        ) : (
          logs.map((entry) => (
            <div key={entry.id} className="flex gap-3 whitespace-nowrap">
              <span className="text-white/35 tabular-nums">{formatClock(entry.at)}</span>
              <span className={`w-11 uppercase ${LEVEL[entry.level]}`}>{entry.level}</span>
              <span className="w-24 text-white/50">{STAGE[entry.stage]}</span>
              <span className="w-28 text-cue-300/80">{entry.correlationId ?? ''}</span>
              <span className="truncate whitespace-normal text-white/85">{entry.message}</span>
            </div>
          ))
        )}
      </div>
    </Panel>
  );
}
