import type { CueMode, LiveStatus } from '@/features/live/types';
import type { LiveProvider } from './types';

/** Default Anthropic model for live suggestions: the low-latency tier (RULES.md, AI defaults). */
export const DEFAULT_ANTHROPIC_MODEL = 'claude-haiku-4-5';
/** Default OpenAI model for live suggestions. */
export const DEFAULT_OPENAI_MODEL = 'gpt-6.2-sol';

export type LiveEnv = Readonly<Record<string, string | undefined>>;

export interface LiveConfig {
  provider: LiveProvider;
  mode: CueMode;
  model: string;
  apiKey: string | null;
}

const DEMO: LiveConfig = { provider: 'demo', mode: 'demo', model: 'scripted demo', apiKey: null };

function read(env: LiveEnv, name: string): string | null {
  return env[name]?.trim() || null;
}

/** `LIVE_PROVIDER`, normalised; `claude` is accepted for `anthropic`. Unknown values are ignored. */
function requestedProvider(env: LiveEnv): LiveProvider | null {
  const value = read(env, 'LIVE_PROVIDER')?.toLowerCase();
  if (value === 'anthropic' || value === 'claude') return 'anthropic';
  if (value === 'openai' || value === 'demo') return value;
  return null;
}

/**
 * Pure provider selection, exported for tests.
 *
 * 1. `LIVE_DEMO_MODE=1` forces demo.
 * 2. `LIVE_PROVIDER=openai|anthropic|demo` picks explicitly (demo if that provider has no key).
 * 3. Otherwise `ANTHROPIC_API_KEY` -> Anthropic, else `OPENAI_API_KEY` -> OpenAI, else demo.
 */
export function resolveLiveConfig(env: LiveEnv): LiveConfig {
  if (env['LIVE_DEMO_MODE'] === '1') return DEMO;
  const anthropicKey = read(env, 'ANTHROPIC_API_KEY');
  const openaiKey = read(env, 'OPENAI_API_KEY');
  const anthropic = (key: string): LiveConfig => ({
    provider: 'anthropic',
    mode: 'claude',
    model: read(env, 'LIVE_CUE_MODEL') ?? DEFAULT_ANTHROPIC_MODEL,
    apiKey: key,
  });
  const openai = (key: string): LiveConfig => ({
    provider: 'openai',
    mode: 'openai',
    model: read(env, 'LIVE_OPENAI_MODEL') ?? DEFAULT_OPENAI_MODEL,
    apiKey: key,
  });

  switch (requestedProvider(env)) {
    case 'demo':
      return DEMO;
    case 'anthropic':
      return anthropicKey ? anthropic(anthropicKey) : DEMO;
    case 'openai':
      return openaiKey ? openai(openaiKey) : DEMO;
    default:
      if (anthropicKey) return anthropic(anthropicKey);
      if (openaiKey) return openai(openaiKey);
      return DEMO;
  }
}

/** Server-only config for `/api/live/*`, read from the process environment. */
export function liveConfig(): LiveConfig {
  return resolveLiveConfig(process.env);
}

/** What `/api/live/status` returns. Never includes the key. */
export function liveStatus(): LiveStatus {
  const { mode, model } = liveConfig();
  return { mode, model };
}
