import type { Cue, StageState, StageView } from '../types';
import { providerLabel } from './format';
import type { PipelineState } from './pipeline-reducer';

/**
 * Derive the five pipeline-strip nodes from the current state. The latency on
 * each node is for the most recent cue, so the strip reads as one request
 * travelling left to right.
 */
export function deriveStages(state: PipelineState, running: boolean, sourceLabel: string): StageView[] {
  const cue: Cue | undefined = state.cues[state.cues.length - 1];
  const hearing = state.interims.length > 0;
  const l = cue?.latency ?? {};

  const decideState: StageState = !cue
    ? 'idle'
    : cue.status === 'deciding'
      ? 'active'
      : cue.status === 'stale' && l.decide === undefined
        ? 'cancelled'
        : 'done';

  const claudeState: StageState = !cue || cue.status === 'deciding'
    ? 'idle'
    : cue.status === 'requesting' || cue.status === 'streaming'
      ? 'active'
      : cue.status === 'stale'
        ? 'cancelled'
        : cue.status === 'error'
          ? 'error'
          : 'done';

  const suggestionState: StageState = !cue
    ? 'idle'
    : cue.status === 'streaming'
      ? 'active'
      : cue.status === 'answered' || cue.status === 'none'
        ? 'done'
        : cue.status === 'stale' && cue.text.length > 0
          ? 'cancelled'
          : cue.status === 'error'
            ? 'error'
            : 'idle';

  return [
    {
      id: 'audio',
      label: 'Audio',
      detail: hearing ? 'speech detected' : running ? sourceLabel : 'idle',
      state: hearing ? 'active' : running ? 'done' : 'idle',
      ...(l.stt !== undefined ? { latencyMs: l.stt } : {}),
    },
    {
      id: 'transcript',
      label: 'Transcript',
      detail: state.held.length > 0 ? `holding seq ${state.held.join(', ')}` : `${state.segments.length} segments`,
      state: state.held.length > 0 ? 'active' : state.segments.length > 0 ? 'done' : 'idle',
      ...(l.order !== undefined ? { latencyMs: l.order } : {}),
    },
    {
      id: 'decide',
      label: 'Decide',
      detail: cue?.status === 'deciding' ? 'waiting for end of turn' : (state.decision ?? 'no question yet'),
      state: decideState,
      ...(l.decide !== undefined ? { latencyMs: l.decide } : {}),
    },
    {
      id: 'claude',
      label: providerLabel(cue?.mode),
      detail: claudeState === 'active' ? 'time to first token' : claudeState === 'cancelled' ? 'aborted' : (cue?.model ?? 'idle'),
      state: claudeState,
      ...(l.ttft !== undefined ? { latencyMs: l.ttft } : {}),
    },
    {
      id: 'suggestion',
      label: 'Suggestion',
      detail: cue ? statusLabel(cue) : 'idle',
      state: suggestionState,
      ...(l.endToEnd !== undefined ? { latencyMs: l.endToEnd } : {}),
    },
  ];
}

export function statusLabel(cue: Cue): string {
  switch (cue.status) {
    case 'deciding':
      return 'deciding';
    case 'requesting':
      return 'requesting';
    case 'streaming':
      return 'streaming';
    case 'answered':
      return cue.replayed ? 'answered (replayed)' : 'answered';
    case 'none':
      return 'nothing to add';
    case 'stale':
      return 'cancelled: stale';
    case 'error':
      return 'error';
  }
}
