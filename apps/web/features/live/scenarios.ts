import type { DemoScenario } from './types';

/**
 * Scripted sample call for demo mode. It is replayed through the same
 * pipeline as live input (ordering, turn detection, streaming, cancel), and
 * its timing is chosen to exercise each case on purpose:
 *
 * - seq 1: small talk question -> the turn detector skips it.
 * - seq 3: a real question -> a suggestion streams.
 * - seq 5 then seq 6: a follow-up lands while seq 5's answer is still
 *   streaming -> seq 5 is aborted and marked stale.
 * - seq 7 / seq 8: seq 7's final arrives late (network delay), so seq 8 is
 *   held in the reorder buffer until 7 is in.
 * - seq 8: delivered twice -> the duplicate is dropped.
 */
export const INTERVIEW_SCENARIO: DemoScenario = {
  id: 'realtime-interview',
  label: 'Technical interview: real-time AI',
  summary: 'An interviewer asks about latency, turn-taking, cancellation and duplicates.',
  utterances: [
    {
      seq: 1,
      speaker: 'them',
      text: 'Hi, thanks for joining today. Can you hear me okay?',
      startMs: 400,
      speechMs: 2200,
      sttDelayMs: 220,
    },
    {
      seq: 2,
      speaker: 'you',
      text: 'Yes, loud and clear. Thanks for having me.',
      startMs: 3300,
      speechMs: 1800,
      sttDelayMs: 200,
    },
    {
      seq: 3,
      speaker: 'them',
      text: "Great. Let's start with latency. How would you keep an AI game host feeling responsive when the model is slow?",
      startMs: 5600,
      speechMs: 4400,
      sttDelayMs: 260,
      answerKey: 'responsive',
    },
    {
      seq: 4,
      speaker: 'you',
      text: "I'd stream everything and get something on screen early, then refine it as tokens arrive.",
      startMs: 15200,
      speechMs: 3800,
      sttDelayMs: 230,
    },
    {
      seq: 5,
      speaker: 'them',
      text: 'Nice. And how do you decide when the assistant should jump in and answer?',
      startMs: 19800,
      speechMs: 3200,
      sttDelayMs: 240,
      answerKey: 'turn-taking',
    },
    {
      seq: 6,
      speaker: 'them',
      text: "Actually, scratch that. How do you cancel a reply that's no longer relevant?",
      startMs: 23900,
      speechMs: 2600,
      sttDelayMs: 250,
      answerKey: 'cancel',
    },
    {
      seq: 7,
      speaker: 'them',
      text: 'One more thing.',
      startMs: 33800,
      speechMs: 1000,
      sttDelayMs: 4600,
    },
    {
      seq: 8,
      speaker: 'them',
      text: 'If the transcript arrives twice or out of order, how do you stop duplicate answers?',
      startMs: 35100,
      speechMs: 3600,
      sttDelayMs: 210,
      redeliver: true,
      answerKey: 'dedupe',
    },
    {
      seq: 9,
      speaker: 'you',
      text: 'Sequence numbers and an idempotency key on every request.',
      startMs: 45500,
      speechMs: 2600,
      sttDelayMs: 220,
    },
  ],
};

export const DEMO_SCENARIOS: readonly DemoScenario[] = [INTERVIEW_SCENARIO];

/**
 * Scripted answers streamed by the server in demo mode. They are fixed text,
 * not model output; the UI labels every demo suggestion as such.
 */
export const DEMO_ANSWERS: Readonly<Record<string, string>> = {
  responsive:
    'Stream tokens the moment they arrive and put a short first line on screen fast. Use Haiku on the live path, cache the stable prompt, and switch to shorter replies when time-to-first-token climbs.',
  'turn-taking':
    'Wait for an end-of-turn signal: a final transcript plus roughly 500 ms of silence. Answer real questions only, skip small talk, and reset the timer if the speaker keeps going. Then tune the silence window per speaker so you never cut people off mid-thought or answer too late to matter.',
  cancel:
    'Give every reply an AbortController and a correlation id. When a newer question lands, abort the old stream end to end, mark its card stale, and ignore any late tokens whose id no longer matches the active request.',
  dedupe:
    'Order segments by sequence number with a small reorder buffer, then key each request on session plus trigger sequence. The client skips keys it has already sent, and the server replays its cached answer for a repeated key instead of calling the model twice.',
};

/** Fallback when a demo request has no scripted answer (e.g. mic input in demo mode). */
export const DEMO_FALLBACK_ANSWER =
  'Demo mode has no model behind it, so this is a placeholder. Add ANTHROPIC_API_KEY or OPENAI_API_KEY to apps/web/.env.local to get real suggestions for live speech.';
