'use client';

import { useCallback, useRef, useState } from 'react';
import type { Speaker, TranscriptEvent } from '../types';

export interface TypedSource {
  running: boolean;
  start: (onEvent: (event: TranscriptEvent) => void) => void;
  stop: () => void;
  /** Push one line as a final segment from the chosen speaker. */
  submit: (text: string, speaker: Speaker) => void;
}

/**
 * Typed input as a transcript source: each submitted line becomes the next
 * numbered final segment. Useful when there is no microphone, and it drives
 * exactly the same ordering, decision and streaming path as speech.
 */
export function useTypedSource(): TypedSource {
  const [running, setRunning] = useState(false);
  const sinkRef = useRef<((event: TranscriptEvent) => void) | null>(null);
  const seqRef = useRef(0);

  const start = useCallback((onEvent: (event: TranscriptEvent) => void) => {
    sinkRef.current = onEvent;
    seqRef.current = 0;
    setRunning(true);
  }, []);

  const stop = useCallback(() => {
    sinkRef.current = null;
    setRunning(false);
  }, []);

  const submit = useCallback((text: string, speaker: Speaker) => {
    const sink = sinkRef.current;
    const trimmed = text.trim();
    if (!sink || !trimmed) return;
    seqRef.current += 1;
    const now = performance.now();
    sink({ kind: 'final', seq: seqRef.current, speaker, text: trimmed, speechEndAt: now, emittedAt: now });
  }, []);

  return { running, start, stop, submit };
}
