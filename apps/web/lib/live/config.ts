import type { CueMode, LiveStatus } from '@/features/live/types';

/** Default model for live suggestions: the low-latency tier (RULES.md, AI defaults). */
const DEFAULT_MODEL = 'claude-haiku-4-5';

/**
 * Server-only config for `/api/live/*`. With `ANTHROPIC_API_KEY` set the
 * console asks Claude; without it the server streams scripted demo answers.
 * `LIVE_DEMO_MODE=1` forces demo mode even when a key is present.
 */
export function liveConfig(): { mode: CueMode; model: string; apiKey: string | null } {
  const apiKey = process.env['ANTHROPIC_API_KEY']?.trim() || null;
  const forceDemo = process.env['LIVE_DEMO_MODE'] === '1';
  const model = process.env['LIVE_CUE_MODEL']?.trim() || DEFAULT_MODEL;
  if (!apiKey || forceDemo) return { mode: 'demo', model: 'scripted demo', apiKey: null };
  return { mode: 'claude', model, apiKey };
}

export function liveStatus(): LiveStatus {
  const { mode, model } = liveConfig();
  return { mode, model };
}
