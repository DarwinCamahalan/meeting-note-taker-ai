import type { CueRequestBody } from '@/features/live/types';

/** What every model token source receives besides the cue itself. */
export interface TokenSourceOptions {
  apiKey: string;
  model: string;
  /** Aborts the upstream HTTP request when the client cancels the cue. */
  signal: AbortSignal;
}

/**
 * A provider's streaming answer for one cue: yields text deltas, returns
 * `'none'` when the model chose to say nothing, `'text'` otherwise.
 */
export type TokenSource = (body: CueRequestBody, opts: TokenSourceOptions) => AsyncGenerator<string, 'none' | 'text'>;

/** Which backend answers cues. */
export type LiveProvider = 'anthropic' | 'openai' | 'demo';
