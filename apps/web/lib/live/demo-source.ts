import { DEMO_ANSWERS, DEMO_FALLBACK_ANSWER } from '@/features/live/scenarios';

/** Simulated model timing for demo mode, close to Haiku on a warm cache. */
const DEMO_TTFT_MS = 340;
const DEMO_MS_PER_WORD = 70;

function sleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(signal.reason instanceof Error ? signal.reason : new Error('aborted'));
      return;
    }
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(signal.reason instanceof Error ? signal.reason : new Error('aborted'));
    };
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

/**
 * Streams a scripted answer word by word with model-like timing. It honours
 * the abort signal between words, so cancelling a demo request stops it on
 * the server exactly as it would stop a Claude stream.
 */
export async function* demoTokens(answerKey: string | undefined, signal: AbortSignal): AsyncGenerator<string, 'text'> {
  const text = (answerKey && DEMO_ANSWERS[answerKey]) || DEMO_FALLBACK_ANSWER;
  const words = text.split(' ');
  await sleep(DEMO_TTFT_MS, signal);
  for (let i = 0; i < words.length; i += 1) {
    if (i > 0) await sleep(DEMO_MS_PER_WORD, signal);
    yield i === 0 ? words[i]! : ` ${words[i]!}`;
  }
  return 'text';
}
