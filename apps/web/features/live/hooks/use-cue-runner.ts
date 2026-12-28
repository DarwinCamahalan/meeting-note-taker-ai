'use client';

import { useCallback, useRef, type Dispatch } from 'react';
import type { Cue, CueRequestBody, LogLevel, Segment, StageId } from '../types';
import { DuplicateInFlightError, streamCue } from '../utils/cue-client';
import { formatMs, shortId } from '../utils/format';
import type { PipelineAction } from '../utils/pipeline-reducer';

/** How many recent segments ride along as transcript context. */
const CONTEXT_SEGMENTS = 12;

export type Logger = (level: LogLevel, stage: StageId, message: string, correlationId?: string) => void;

interface ActiveCue {
  id: string;
  controller: AbortController;
}

export interface CueRunner {
  /** Send a cue request and stream its answer into the cue card. */
  fire: (cue: Cue, trigger: Segment, context: readonly Segment[]) => void;
  /** Abort the in-flight cue, if any, and mark it stale. */
  abortActive: (reason: string) => void;
  /** Re-send the last request with the same idempotency key (server should replay). */
  resendLast: () => void;
  hasActive: () => boolean;
}

/**
 * Owns the one in-flight cue request. Each request gets its own
 * AbortController and correlation id; frames that arrive for an id that is no
 * longer active are ignored, so a cancelled answer can never overwrite a
 * newer one.
 */
export function useCueRunner(dispatch: Dispatch<PipelineAction>, log: Logger, sessionId: () => string): CueRunner {
  const activeRef = useRef<ActiveCue | null>(null);
  const lastRef = useRef<{ body: CueRequestBody; trigger: Segment } | null>(null);

  const patch = useCallback(
    (id: string, p: Partial<Cue>) => dispatch({ type: 'cue/patch', id, patch: p }),
    [dispatch],
  );

  const run = useCallback(
    (cue: Cue, trigger: Segment, body: CueRequestBody) => {
      const controller = new AbortController();
      activeRef.current = { id: cue.id, controller };
      lastRef.current = { body, trigger };
      const sentAt = performance.now();
      let firstAt: number | null = null;
      const isActive = (): boolean => activeRef.current?.id === cue.id;

      patch(cue.id, { status: 'requesting', latency: { decide: sentAt - trigger.orderedAt } });
      log('info', 'claude', `POST /api/live/cue key=${body.idempotencyKey}`, cue.id);

      streamCue(body, controller.signal, {
        onMeta: (mode, model) => {
          if (isActive()) patch(cue.id, { mode, model });
        },
        onDelta: (text) => {
          if (!isActive()) {
            log('warn', 'suggestion', 'late token for a cancelled cue ignored', cue.id);
            return;
          }
          if (firstAt === null) {
            firstAt = performance.now();
            const ttft = firstAt - sentAt;
            const endToEnd = firstAt - trigger.speechEndAt;
            patch(cue.id, { status: 'streaming', latency: { ttft, endToEnd } });
            log('info', 'claude', `first token in ${formatMs(ttft)} (end-to-end ${formatMs(endToEnd)})`, cue.id);
          }
          dispatch({ type: 'cue/delta', id: cue.id, text });
        },
        onNone: () => {
          if (isActive()) log('info', 'suggestion', 'model chose to stay quiet (<none>)', cue.id);
        },
        onDone: ({ serverTtftMs, serverTotalMs, replayed }) => {
          if (!isActive()) return;
          activeRef.current = null;
          const stream = firstAt === null ? undefined : performance.now() - firstAt;
          patch(cue.id, {
            status: firstAt === null ? 'none' : 'answered',
            replayed,
            ...(replayed ? { note: 'Served from the server idempotency cache: no model call.' } : {}),
            latency: stream !== undefined ? { stream } : {},
          });
          log(
            'info',
            'suggestion',
            replayed
              ? `server replayed cached answer for ${body.idempotencyKey} (no model call)`
              : `done: server ttft ${formatMs(serverTtftMs)}, total ${formatMs(serverTotalMs)}`,
            cue.id,
          );
        },
        onError: (message) => {
          if (!isActive()) return;
          activeRef.current = null;
          patch(cue.id, { status: 'error', note: message });
          log('error', 'claude', `cue failed: ${message}`, cue.id);
        },
      }).catch((err: unknown) => {
        if (!isActive()) return;
        activeRef.current = null;
        const note = err instanceof DuplicateInFlightError ? `server refused: ${err.message}` : String(err);
        patch(cue.id, { status: 'stale', note });
        log('warn', 'claude', note, cue.id);
      });
    },
    [dispatch, log, patch],
  );

  const fire = useCallback(
    (cue: Cue, trigger: Segment, context: readonly Segment[]) => {
      const body: CueRequestBody = {
        sessionId: sessionId(),
        cueId: cue.id,
        idempotencyKey: cue.idempotencyKey,
        question: trigger.text,
        transcript: context.slice(-CONTEXT_SEGMENTS).map((s) => ({ speaker: s.speaker, text: s.text })),
        ...(trigger.answerKey !== undefined ? { answerKey: trigger.answerKey } : {}),
      };
      run(cue, trigger, body);
    },
    [run, sessionId],
  );

  const abortActive = useCallback(
    (reason: string) => {
      const active = activeRef.current;
      if (!active) return;
      activeRef.current = null;
      active.controller.abort();
      patch(active.id, { status: 'stale', note: reason });
      log('warn', 'claude', `aborted in-flight request: ${reason}`, active.id);
    },
    [log, patch],
  );

  const resendLast = useCallback(() => {
    const last = lastRef.current;
    if (!last) {
      log('warn', 'claude', 'nothing to re-send yet');
      return;
    }
    if (activeRef.current) {
      log('warn', 'claude', 'wait for the current answer to finish before re-sending');
      return;
    }
    const id = shortId('cue');
    const cue: Cue = {
      id,
      idempotencyKey: last.body.idempotencyKey,
      triggerSeq: last.trigger.seq,
      question: last.trigger.text,
      status: 'requesting',
      text: '',
      latency: {},
      createdAt: performance.now(),
    };
    dispatch({ type: 'cue/add', cue });
    log('info', 'decide', `re-sending seq ${last.trigger.seq} with the same idempotency key`, id);
    // A replay is measured from the click, not from the original speech.
    run(cue, { ...last.trigger, orderedAt: performance.now(), speechEndAt: performance.now() }, { ...last.body, cueId: id });
  }, [dispatch, log, run]);

  const hasActive = useCallback(() => activeRef.current !== null, []);

  return { fire, abortActive, resendLast, hasActive };
}
