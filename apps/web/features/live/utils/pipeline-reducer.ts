import type { Cue, LogEntry, LogLevel, Segment, Speaker, StageId } from '../types';

const MAX_LOG = 250;

export interface InterimLine {
  seq: number;
  speaker: Speaker;
  text: string;
}

export interface PipelineState {
  startedAt: number | null;
  segments: Segment[];
  /** Interim text per sequence number, removed once the final is in order. */
  interims: InterimLine[];
  /** Sequence numbers currently held behind a gap. */
  held: number[];
  cues: Cue[];
  /** The turn detector's latest verdict, e.g. "skipped #1: small talk". */
  decision: string | null;
  logs: LogEntry[];
  counters: { deduped: number; reordered: number };
}

export const initialPipelineState: PipelineState = {
  startedAt: null,
  segments: [],
  interims: [],
  held: [],
  cues: [],
  decision: null,
  logs: [],
  counters: { deduped: 0, reordered: 0 },
};

export type PipelineAction =
  | { type: 'reset'; startedAt: number | null }
  | { type: 'interim'; line: InterimLine }
  | { type: 'held'; seq: number }
  | { type: 'segments'; segments: Segment[] }
  | { type: 'cue/add'; cue: Cue }
  | { type: 'cue/patch'; id: string; patch: Partial<Cue> }
  | { type: 'cue/delta'; id: string; text: string }
  | { type: 'decision'; text: string }
  | { type: 'count'; key: 'deduped' | 'reordered' }
  | { type: 'log'; level: LogLevel; stage: StageId; message: string; correlationId?: string; at: number };

let logSeq = 0;

export function pipelineReducer(state: PipelineState, action: PipelineAction): PipelineState {
  switch (action.type) {
    case 'reset':
      return { ...initialPipelineState, startedAt: action.startedAt };
    case 'interim': {
      if (state.segments.some((s) => s.seq === action.line.seq)) return state;
      const others = state.interims.filter((l) => l.seq !== action.line.seq);
      return { ...state, interims: [...others, action.line].sort((a, b) => a.seq - b.seq) };
    }
    case 'held':
      return state.held.includes(action.seq) ? state : { ...state, held: [...state.held, action.seq] };
    case 'segments': {
      const seqs = new Set(action.segments.map((s) => s.seq));
      return {
        ...state,
        segments: [...state.segments, ...action.segments],
        interims: state.interims.filter((l) => !seqs.has(l.seq)),
        held: state.held.filter((s) => !seqs.has(s)),
      };
    }
    case 'cue/add':
      return { ...state, cues: [...state.cues, action.cue] };
    case 'cue/patch':
      return {
        ...state,
        cues: state.cues.map((c) =>
          c.id === action.id
            ? { ...c, ...action.patch, latency: { ...c.latency, ...action.patch.latency } }
            : c,
        ),
      };
    case 'cue/delta':
      return {
        ...state,
        cues: state.cues.map((c) => (c.id === action.id ? { ...c, text: c.text + action.text } : c)),
      };
    case 'decision':
      return { ...state, decision: action.text };
    case 'count':
      return {
        ...state,
        counters: { ...state.counters, [action.key]: state.counters[action.key] + 1 },
      };
    case 'log': {
      logSeq += 1;
      const entry: LogEntry = {
        id: logSeq,
        at: action.at,
        level: action.level,
        stage: action.stage,
        message: action.message,
        ...(action.correlationId !== undefined ? { correlationId: action.correlationId } : {}),
      };
      const logs = [...state.logs, entry];
      return { ...state, logs: logs.length > MAX_LOG ? logs.slice(-MAX_LOG) : logs };
    }
  }
}
