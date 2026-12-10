'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { DemoFrame, DemoScenario } from '../types';
import { frameAt, scenarioDuration } from '../utils';

/** Longest step the clock takes in one frame, so a stalled tab does not skip a scenario. */
const MAX_STEP_MS = 100;

export interface DemoPlayback {
  index: number;
  scenario: DemoScenario;
  frame: DemoFrame;
  /** Jump to a scenario and play it from the start. */
  select: (index: number) => void;
}

/**
 * Plays the scripted scenarios one after another on a requestAnimationFrame
 * clock. While `playing` is false the clock holds where it is; with `complete`
 * every scenario is shown finished (reduced motion), and only `select` changes it.
 */
export function useDemoPlayback(
  scenarios: readonly DemoScenario[],
  { playing, complete }: { playing: boolean; complete: boolean },
): DemoPlayback {
  const [index, setIndex] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const elapsedRef = useRef(0);

  const scenario = scenarios[index] ?? scenarios[0]!;
  const duration = useMemo(() => scenarioDuration(scenario), [scenario]);

  useEffect(() => {
    if (!playing || complete) return;
    let frameId = 0;
    let last: number | null = null;

    const tick = (now: number): void => {
      const step = last === null ? 0 : Math.min(MAX_STEP_MS, now - last);
      last = now;
      const next = elapsedRef.current + step;
      if (next >= duration) {
        elapsedRef.current = 0;
        setElapsed(0);
        setIndex((i) => (i + 1) % scenarios.length);
        return;
      }
      elapsedRef.current = next;
      setElapsed(next);
      frameId = requestAnimationFrame(tick);
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
    // `index` restarts the loop for the next scenario even when its duration is the same.
  }, [playing, complete, duration, index, scenarios.length]);

  const select = useCallback((next: number) => {
    elapsedRef.current = 0;
    setElapsed(0);
    setIndex(next);
  }, []);

  const frame = useMemo(
    () => frameAt(scenario, complete ? duration : elapsed),
    [scenario, complete, duration, elapsed],
  );

  return { index, scenario, frame, select };
}
