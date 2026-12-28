'use client';

import { useEffect, useState } from 'react';
import type { LiveStatus } from '../types';

/** Reads which mode the server's cue route is in (scripted demo, Claude or OpenAI). */
export function useLiveStatus(): LiveStatus | null {
  const [status, setStatus] = useState<LiveStatus | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/live/status', { signal: controller.signal, cache: 'no-store' })
      .then((r) => r.json() as Promise<LiveStatus>)
      .then(setStatus)
      .catch(() => {
        if (!controller.signal.aborted) setStatus({ mode: 'demo', model: 'scripted demo' });
      });
    return () => controller.abort();
  }, []);
  return status;
}
