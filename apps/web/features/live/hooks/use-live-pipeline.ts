'use client';

import { useCallback, useEffect, useMemo, useReducer, useRef } from 'react';
import type { Cue, DemoScenario, LogLevel, Segment, SourceKind, StageId, TranscriptEvent } from '../types';
import { computeMetrics, formatMs, idempotencyKey, shortId } from '../utils/format';
import { initialPipelineState, pipelineReducer } from '../utils/pipeline-reducer';
import { ReorderBuffer } from '../utils/reorder-buffer';
import { deriveStages } from '../utils/stages';
import { judgeSegment } from '../utils/turn-detector';
import { useCueRunner } from './use-cue-runner';
import { useDemoSource } from './use-demo-source';
import { useMicSource } from './use-mic-source';
import { useTypedSource } from './use-typed-source';

/** Silence after a question before answering. Browser speech and typing already end on a pause. */
const ENDPOINT_MS: Record<SourceKind, number> = { demo: 500, mic: 250, typed: 300 };
/** How long a sequence gap may hold later segments. */
const GAP_TIMEOUT_MS = 1500;

const SOURCE_LABEL: Record<SourceKind, string> = { demo: 'scripted audio', mic: 'microphone', typed: 'typed input' };

interface PendingDecision {
  cue: Cue;
  segment: Segment;
  timer: number | null;
}

/**
 * The live pipeline: source events -> reorder buffer -> turn detector ->
 * cue runner. Page components only render what this returns.
 */
export function useLivePipeline(scenario: DemoScenario, source: SourceKind) {
  const [state, dispatch] = useReducer(pipelineReducer, initialPipelineState);
  const demo = useDemoSource(scenario);
  const mic = useMicSource();
  const typed = useTypedSource();

  const sessionRef = useRef('');
  const startedAtRef = useRef(0);
  const bufferRef = useRef(new ReorderBuffer({ gapTimeoutMs: GAP_TIMEOUT_MS }));
  const segmentsRef = useRef<Segment[]>([]);
  const seenKeysRef = useRef(new Set<string>());
  const pendingRef = useRef<PendingDecision | null>(null);
  const gapTimerRef = useRef<number | null>(null);
  const sourceRef = useRef(source);
  sourceRef.current = source;

  const log = useCallback(
    (level: LogLevel, stage: StageId, message: string, correlationId?: string) =>
      dispatch({
        type: 'log',
        level,
        stage,
        message,
        at: performance.now() - startedAtRef.current,
        ...(correlationId !== undefined ? { correlationId } : {}),
      }),
    [],
  );
  const getSession = useCallback(() => sessionRef.current, []);
  const runner = useCueRunner(dispatch, log, getSession);

  const armDecision = useCallback(
    (pending: PendingDecision) => {
      if (pending.timer !== null) window.clearTimeout(pending.timer);
      pending.timer = window.setTimeout(() => {
        if (pendingRef.current !== pending) return;
        pendingRef.current = null;
        log('info', 'decide', `end of turn after seq ${pending.segment.seq}: answering`, pending.cue.id);
        runner.fire(pending.cue, pending.segment, segmentsRef.current);
      }, ENDPOINT_MS[sourceRef.current]);
    },
    [log, runner],
  );

  const handleSegment = useCallback(
    (seg: Segment) => {
      const verdict = judgeSegment(seg);
      const pending = pendingRef.current;
      if (seg.speaker === 'them' && pending) {
        if (verdict.answer) {
          if (pending.timer !== null) window.clearTimeout(pending.timer);
          pendingRef.current = null;
          dispatch({ type: 'cue/patch', id: pending.cue.id, patch: { status: 'stale', note: `Superseded by seq ${seg.seq} before it was sent.` } });
          log('warn', 'decide', `seq ${pending.segment.seq} superseded by seq ${seg.seq} before sending`, pending.cue.id);
        } else {
          log('info', 'decide', `seq ${seg.seq} added no new question; resuming the wait`, pending.cue.id);
          armDecision(pending);
        }
      }
      dispatch({ type: 'decision', text: `${verdict.answer ? 'answer' : 'skip'} #${seg.seq}: ${verdict.reason}` });
      if (!verdict.answer) {
        log('info', 'decide', `skip seq ${seg.seq}: ${verdict.reason}`);
        return;
      }
      if (runner.hasActive()) runner.abortActive(`superseded by seq ${seg.seq}`);

      const key = idempotencyKey(sessionRef.current, seg.seq);
      if (seenKeysRef.current.has(key)) {
        dispatch({ type: 'count', key: 'deduped' });
        log('warn', 'decide', `key ${key} already handled: not asking twice`);
        return;
      }
      seenKeysRef.current.add(key);
      const cue: Cue = {
        id: shortId('cue'),
        idempotencyKey: key,
        triggerSeq: seg.seq,
        question: seg.text,
        status: 'deciding',
        text: '',
        latency: { stt: seg.finalAt - seg.speechEndAt, order: seg.orderedAt - seg.finalAt },
        createdAt: performance.now(),
      };
      dispatch({ type: 'cue/add', cue });
      log('info', 'decide', `seq ${seg.seq}: ${verdict.reason}; waiting ${ENDPOINT_MS[sourceRef.current]} ms for end of turn`, cue.id);
      const next: PendingDecision = { cue, segment: seg, timer: null };
      pendingRef.current = next;
      armDecision(next);
    },
    [armDecision, log, runner],
  );

  const onSegments = useCallback(
    (segments: Segment[]) => {
      dispatch({ type: 'segments', segments });
      for (const seg of segments) {
        segmentsRef.current.push(seg);
        const held = seg.orderedAt - seg.finalAt;
        const heldNote = held > 5 ? `, held ${formatMs(held)} for order` : '';
        log(seg.afterGap ? 'warn' : 'info', 'transcript', `seq ${seg.seq} final (${seg.speaker}), stt ${formatMs(seg.finalAt - seg.speechEndAt)}${heldNote}${seg.afterGap ? ', gap timed out' : ''}`);
        handleSegment(seg);
      }
    },
    [handleSegment, log],
  );

  const handleEvent = useCallback(
    (ev: TranscriptEvent) => {
      if (ev.kind === 'interim') {
        dispatch({ type: 'interim', line: { seq: ev.seq, speaker: ev.speaker, text: ev.text } });
        const pending = pendingRef.current;
        if (ev.speaker === 'them' && pending && ev.seq > pending.segment.seq && pending.timer !== null) {
          window.clearTimeout(pending.timer);
          pending.timer = null;
          log('info', 'decide', 'speaker is still talking: holding the answer', pending.cue.id);
        }
        return;
      }
      const outcome = bufferRef.current.push(ev, performance.now());
      if (outcome.kind === 'duplicate') {
        dispatch({ type: 'count', key: 'deduped' });
        log('warn', 'transcript', `seq ${outcome.seq} delivered again: duplicate dropped`);
      } else if (outcome.kind === 'held') {
        dispatch({ type: 'count', key: 'reordered' });
        dispatch({ type: 'held', seq: outcome.seq });
        log('warn', 'transcript', `seq ${outcome.seq} arrived before seq ${outcome.waitingFor}: holding it`);
      } else {
        onSegments(outcome.segments);
      }
    },
    [log, onSegments],
  );

  const handlerRef = useRef(handleEvent);
  handlerRef.current = handleEvent;

  const teardown = useCallback(() => {
    if (gapTimerRef.current !== null) window.clearInterval(gapTimerRef.current);
    gapTimerRef.current = null;
    const pending = pendingRef.current;
    if (pending?.timer != null) window.clearTimeout(pending.timer);
    pendingRef.current = null;
  }, []);

  const stop = useCallback(() => {
    demo.stop();
    mic.stop();
    typed.stop();
    runner.abortActive('session stopped');
    teardown();
    log('info', 'audio', 'session stopped');
  }, [demo, mic, typed, runner, teardown, log]);

  const start = useCallback(() => {
    demo.stop();
    mic.stop();
    typed.stop();
    runner.abortActive('session restarted');
    teardown();
    sessionRef.current = shortId('ses');
    startedAtRef.current = performance.now();
    bufferRef.current = new ReorderBuffer({ gapTimeoutMs: GAP_TIMEOUT_MS });
    segmentsRef.current = [];
    seenKeysRef.current = new Set();
    dispatch({ type: 'reset', startedAt: startedAtRef.current });
    log('info', 'audio', `session ${sessionRef.current} started (${SOURCE_LABEL[source]}${source === 'demo' ? `: ${scenario.label}` : ''})`);
    gapTimerRef.current = window.setInterval(() => {
      const released = bufferRef.current.flushExpired(performance.now());
      if (released.length > 0) onSegments(released);
    }, 200);
    const onEvent = (e: TranscriptEvent): void => handlerRef.current(e);
    if (source === 'demo') demo.start(onEvent);
    else if (source === 'mic') mic.start(onEvent);
    else typed.start(onEvent);
  }, [demo, mic, typed, runner, teardown, log, source, scenario.label, onSegments]);

  useEffect(() => teardown, [teardown]);

  const running = source === 'demo' ? demo.running : source === 'mic' ? mic.running : typed.running;
  const sourceLabel = SOURCE_LABEL[source];
  const stages = useMemo(() => deriveStages(state, running, sourceLabel), [state, running, sourceLabel]);
  const metrics = useMemo(() => computeMetrics(state.cues, state.counters), [state.cues, state.counters]);

  return {
    state,
    stages,
    metrics,
    running,
    progress: source === 'demo' ? demo.progress : null,
    micSupported: mic.supported,
    micError: mic.error,
    start,
    stop,
    resendLast: runner.resendLast,
    submitTyped: typed.submit,
  };
}

export type LivePipeline = ReturnType<typeof useLivePipeline>;
