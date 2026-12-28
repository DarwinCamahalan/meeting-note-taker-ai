'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { TranscriptEvent } from '../types';

/* Minimal Web Speech API surface (not in TypeScript's DOM lib). */
interface SpeechAlternative {
  transcript: string;
}
interface SpeechResult {
  isFinal: boolean;
  0: SpeechAlternative;
}
interface SpeechResultEvent {
  resultIndex: number;
  results: { length: number; [index: number]: SpeechResult };
}
interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((e: SpeechResultEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}
type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function recognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { SpeechRecognition?: SpeechRecognitionCtor; webkitSpeechRecognition?: SpeechRecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export interface MicSource {
  supported: boolean;
  running: boolean;
  error: string | null;
  start: (onEvent: (event: TranscriptEvent) => void) => void;
  stop: () => void;
}

/**
 * Live microphone input through the browser's speech recognition (Chrome,
 * Edge, Safari). Each recognised phrase becomes a numbered segment. Mic speech
 * is treated as the other party, so questions asked out loud get answered.
 */
export function useMicSource(): MicSource {
  const [supported, setSupported] = useState(false);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const wantRunning = useRef(false);

  useEffect(() => setSupported(recognitionCtor() !== null), []);

  const stop = useCallback(() => {
    wantRunning.current = false;
    recRef.current?.stop();
    recRef.current = null;
    setRunning(false);
  }, []);

  const start = useCallback((onEvent: (event: TranscriptEvent) => void) => {
    const Ctor = recognitionCtor();
    if (!Ctor) {
      setError('Speech recognition is not available in this browser.');
      return;
    }
    let seq = 0;
    let lastHeardAt = performance.now();
    const rec = new Ctor();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = 'en-US';
    rec.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i += 1) {
        const result = e.results[i];
        if (!result) continue;
        const text = result[0].transcript.trim();
        if (!text) continue;
        const now = performance.now();
        if (result.isFinal) {
          seq += 1;
          onEvent({ kind: 'final', seq, speaker: 'them', text, speechEndAt: lastHeardAt, emittedAt: now });
        } else {
          lastHeardAt = now;
          onEvent({ kind: 'interim', seq: seq + 1, speaker: 'them', text, emittedAt: now });
        }
      }
    };
    rec.onerror = (e) => setError(`Speech recognition error: ${e.error}`);
    // Chrome ends continuous recognition after a pause; restart while wanted.
    rec.onend = () => {
      if (wantRunning.current) rec.start();
    };
    wantRunning.current = true;
    recRef.current = rec;
    setError(null);
    rec.start();
    setRunning(true);
  }, []);

  useEffect(() => stop, [stop]);

  return { supported, running, error, start, stop };
}
