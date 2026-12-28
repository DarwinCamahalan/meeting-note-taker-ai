'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { DemoScenario, TranscriptEvent } from '../types';

/** Gap between a final and its scripted redelivery (a reconnect replaying the last segment). */
const REDELIVERY_DELAY_MS = 900;
/** How often interim text updates while a speaker talks. */
const INTERIM_STEP_MS = 120;

export interface DemoSource {
  running: boolean;
  /** 0..1 through the scenario. */
  progress: number;
  start: (onEvent: (event: TranscriptEvent) => void) => void;
  stop: () => void;
}

function scenarioLength(scenario: DemoScenario): number {
  return Math.max(
    ...scenario.utterances.map((u) => u.startMs + u.speechMs + u.sttDelayMs + (u.redeliver ? REDELIVERY_DELAY_MS : 0)),
  ) + 2500;
}

/**
 * Replays a scripted call as an STT provider would deliver it: interim text
 * growing word by word while someone talks, then a final per segment after a
 * provider delay, with the scenario's late and duplicate finals included.
 */
export function useDemoSource(scenario: DemoScenario): DemoSource {
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const timers = useRef<number[]>([]);
  const progressTimer = useRef<number | null>(null);

  const clearAll = useCallback(() => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
    if (progressTimer.current !== null) window.clearInterval(progressTimer.current);
    progressTimer.current = null;
  }, []);

  const stop = useCallback(() => {
    clearAll();
    setRunning(false);
  }, [clearAll]);

  const start = useCallback(
    (onEvent: (event: TranscriptEvent) => void) => {
      clearAll();
      const t0 = performance.now();
      const total = scenarioLength(scenario);
      const at = (ms: number, fn: () => void): void => {
        timers.current.push(window.setTimeout(fn, ms));
      };

      for (const u of scenario.utterances) {
        const words = u.text.split(' ');
        const steps = Math.max(1, Math.floor(u.speechMs / INTERIM_STEP_MS));
        for (let i = 1; i <= steps; i += 1) {
          const shown = Math.max(1, Math.round((words.length * i) / steps));
          at(u.startMs + i * INTERIM_STEP_MS - INTERIM_STEP_MS, () =>
            onEvent({ kind: 'interim', seq: u.seq, speaker: u.speaker, text: words.slice(0, shown).join(' '), emittedAt: performance.now() }),
          );
        }
        const speechEndAt = t0 + u.startMs + u.speechMs;
        const final = (): void =>
          onEvent({
            kind: 'final',
            seq: u.seq,
            speaker: u.speaker,
            text: u.text,
            speechEndAt,
            emittedAt: performance.now(),
            ...(u.answerKey !== undefined ? { answerKey: u.answerKey } : {}),
          });
        at(u.startMs + u.speechMs + u.sttDelayMs, final);
        if (u.redeliver) at(u.startMs + u.speechMs + u.sttDelayMs + REDELIVERY_DELAY_MS, final);
      }

      at(total, () => {
        clearAll();
        setProgress(1);
        setRunning(false);
      });
      progressTimer.current = window.setInterval(() => {
        setProgress(Math.min(1, (performance.now() - t0) / total));
      }, 200);
      setProgress(0);
      setRunning(true);
    },
    [scenario, clearAll],
  );

  useEffect(() => clearAll, [clearAll]);

  return { running, progress, start, stop };
}
