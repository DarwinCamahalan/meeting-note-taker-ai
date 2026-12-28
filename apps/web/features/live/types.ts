/**
 * Types for the live pipeline console (`/live`): a transcript source feeds
 * ordered segments into a turn detector, which decides when to ask the model
 * (Claude or OpenAI) for a suggestion and cancels the ones that go stale.
 */

/** Who is talking. `them` is the other party; `you` is the AssistMe user. */
export type Speaker = 'them' | 'you';

/** Where transcript events come from. */
export type SourceKind = 'demo' | 'mic' | 'typed';

/** How the server answers cue requests: scripted replay, or a real model (Claude or OpenAI). */
export type CueMode = 'demo' | 'claude' | 'openai';

/** One scripted utterance in a demo scenario. */
export interface ScriptedUtterance {
  /** Monotonic sequence number, as an STT provider would assign it. */
  seq: number;
  speaker: Speaker;
  text: string;
  /** When the speaker starts, in ms from the start of the scenario. */
  startMs: number;
  /** How long the speaker talks. Interim words are spread across it. */
  speechMs: number;
  /** STT finalisation delay after the speech ends (simulated provider latency). */
  sttDelayMs: number;
  /** Deliver the final twice, as a provider redelivery after a reconnect would. */
  redeliver?: boolean;
  /** Key into the scenario's scripted answers, used by demo mode only. */
  answerKey?: string;
}

export interface DemoScenario {
  id: string;
  label: string;
  /** One line on what the scenario shows. */
  summary: string;
  utterances: readonly ScriptedUtterance[];
}

/** A transcript event as the source emits it (possibly out of order or twice). */
export interface TranscriptEvent {
  kind: 'interim' | 'final';
  seq: number;
  speaker: Speaker;
  text: string;
  /** performance.now() when the speech for this segment ended (finals only). */
  speechEndAt?: number;
  /** performance.now() when the event was emitted by the source. */
  emittedAt: number;
  answerKey?: string;
}

/** A final segment after it has been put in sequence order. */
export interface Segment {
  seq: number;
  speaker: Speaker;
  text: string;
  speechEndAt: number;
  finalAt: number;
  /** performance.now() when the reorder buffer released it in order. */
  orderedAt: number;
  /** True when the segment was released early because a gap timed out. */
  afterGap: boolean;
  answerKey?: string;
}

/** Lifecycle of one suggestion request. */
export type CueStatus = 'deciding' | 'requesting' | 'streaming' | 'answered' | 'none' | 'stale' | 'error';

/** Per-step latency for one cue, all in ms. Missing values are not reached yet. */
export interface CueLatency {
  /** Speech end -> STT final. */
  stt?: number;
  /** STT final -> released in order by the reorder buffer. */
  order?: number;
  /** Released in order -> decision to answer (endpointing wait). */
  decide?: number;
  /** Request sent -> first token received (client-measured). */
  ttft?: number;
  /** First token -> stream complete. */
  stream?: number;
  /** Speech end -> first token on screen. The number the user feels. */
  endToEnd?: number;
}

export interface Cue {
  /** Correlation id, sent as `x-correlation-id` and logged on both sides. */
  id: string;
  /** `${sessionId}:${triggerSeq}`: the same trigger never asks twice. */
  idempotencyKey: string;
  triggerSeq: number;
  question: string;
  status: CueStatus;
  text: string;
  mode?: CueMode;
  model?: string;
  latency: CueLatency;
  /** Why the cue stopped early (superseded, error message, server replay). */
  note?: string;
  /** True when the server answered from its idempotency cache. */
  replayed?: boolean;
  createdAt: number;
}

export type LogLevel = 'info' | 'warn' | 'error';

/** One structured line in the on-screen event log. */
export interface LogEntry {
  id: number;
  at: number;
  level: LogLevel;
  /** Pipeline stage that produced the line. */
  stage: StageId;
  message: string;
  correlationId?: string;
}

/** The five steps drawn in the pipeline strip. */
export type StageId = 'audio' | 'transcript' | 'decide' | 'claude' | 'suggestion';

export type StageState = 'idle' | 'active' | 'done' | 'cancelled' | 'error';

export interface StageView {
  id: StageId;
  label: string;
  detail: string;
  state: StageState;
  /** Latency for this step on the current cue, if measured. */
  latencyMs?: number;
}

/** Server -> client stream frames (NDJSON, one per line). */
export type CueFrame =
  | { type: 'meta'; cueId: string; mode: CueMode; model: string }
  | { type: 'delta'; text: string }
  | { type: 'none' }
  | { type: 'done'; serverTtftMs: number | null; serverTotalMs: number; replayed: boolean }
  | { type: 'error'; message: string };

/** Body of `POST /api/live/cue`. */
export interface CueRequestBody {
  sessionId: string;
  cueId: string;
  idempotencyKey: string;
  /** Recent ordered transcript, oldest first. */
  transcript: readonly { speaker: Speaker; text: string }[];
  /** The segment that triggered the decision. */
  question: string;
  /** Demo mode only: which scripted answer to stream. */
  answerKey?: string;
}

/** `GET /api/live/status`. */
export interface LiveStatus {
  mode: CueMode;
  model: string;
}

/** Aggregate numbers over the session, for the metrics row. */
export interface SessionMetrics {
  answered: number;
  stale: number;
  deduped: number;
  reordered: number;
  p50Ttft: number | null;
  p50EndToEnd: number | null;
}
