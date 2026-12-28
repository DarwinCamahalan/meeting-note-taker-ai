import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_ANTHROPIC_MODEL, DEFAULT_OPENAI_MODEL, resolveLiveConfig } from './config';
import { chatCompletionBody, isReasoningModel, openAiDeltas } from './openai-source';
import { filterNoneSentinel } from './prompt';
import { eventData, sseData } from './sse';
import { redactKeys, upstreamErrorMessage } from './upstream-error';

/** A byte stream that delivers the given string chunks one by one. */
function streamOf(chunks: readonly string[]): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
      controller.close();
    },
  });
}

async function collect<T>(iter: AsyncIterable<T>): Promise<T[]> {
  const out: T[] = [];
  for await (const item of iter) out.push(item);
  return out;
}

async function* from(items: readonly string[]): AsyncGenerator<string> {
  for (const item of items) yield await Promise.resolve(item);
}

describe('resolveLiveConfig', () => {
  it('is demo with no keys', () => {
    const c = resolveLiveConfig({});
    assert.equal(c.provider, 'demo');
    assert.equal(c.mode, 'demo');
    assert.equal(c.apiKey, null);
  });

  it('prefers Anthropic when both keys are set', () => {
    const c = resolveLiveConfig({ ANTHROPIC_API_KEY: 'a', OPENAI_API_KEY: 'o' });
    assert.deepEqual(c, { provider: 'anthropic', mode: 'claude', model: DEFAULT_ANTHROPIC_MODEL, apiKey: 'a' });
  });

  it('falls back to OpenAI with only an OpenAI key, default model', () => {
    const c = resolveLiveConfig({ OPENAI_API_KEY: ' o ' });
    assert.deepEqual(c, { provider: 'openai', mode: 'openai', model: DEFAULT_OPENAI_MODEL, apiKey: 'o' });
    assert.equal(DEFAULT_OPENAI_MODEL, 'gpt-6.2-sol');
  });

  it('honours LIVE_PROVIDER and per-provider model overrides', () => {
    const env = { ANTHROPIC_API_KEY: 'a', OPENAI_API_KEY: 'o', LIVE_OPENAI_MODEL: 'gpt-4.1-mini', LIVE_CUE_MODEL: 'claude-x' };
    assert.equal(resolveLiveConfig({ ...env, LIVE_PROVIDER: 'openai' }).model, 'gpt-4.1-mini');
    assert.equal(resolveLiveConfig({ ...env, LIVE_PROVIDER: 'OpenAI' }).provider, 'openai');
    assert.equal(resolveLiveConfig({ ...env, LIVE_PROVIDER: 'claude' }).model, 'claude-x');
    assert.equal(resolveLiveConfig({ ...env, LIVE_PROVIDER: 'demo' }).provider, 'demo');
    assert.equal(resolveLiveConfig({ ...env, LIVE_PROVIDER: 'bogus' }).provider, 'anthropic');
  });

  it('is demo when the requested provider has no key', () => {
    assert.equal(resolveLiveConfig({ ANTHROPIC_API_KEY: 'a', LIVE_PROVIDER: 'openai' }).provider, 'demo');
    assert.equal(resolveLiveConfig({ OPENAI_API_KEY: 'o', LIVE_PROVIDER: 'anthropic' }).provider, 'demo');
  });

  it('LIVE_DEMO_MODE=1 beats everything', () => {
    const c = resolveLiveConfig({ OPENAI_API_KEY: 'o', LIVE_PROVIDER: 'openai', LIVE_DEMO_MODE: '1' });
    assert.equal(c.provider, 'demo');
    assert.equal(c.apiKey, null);
  });
});

describe('sseData', () => {
  it('yields data payloads across chunk splits and CRLF', async () => {
    const out = await collect(
      sseData(streamOf([': keep-alive\n\nda', 'ta: {"a":1}\r\n\r\nevent: x\ndata: two\n', 'data: lines\n\ndata: [DONE]'])),
    );
    assert.deepEqual(out, ['{"a":1}', 'two\nlines', '[DONE]']);
  });

  it('ignores blocks without data', () => {
    assert.equal(eventData('event: ping\nid: 3'), null);
    assert.equal(eventData('data:x'), 'x');
  });
});

describe('openAiDeltas', () => {
  it('extracts content deltas and stops at [DONE]', async () => {
    const chunk = (content: string | null): string => `data: ${JSON.stringify({ choices: [{ delta: { content } }] })}\n\n`;
    const body = streamOf([
      `data: ${JSON.stringify({ choices: [{ delta: { role: 'assistant' } }] })}\n\n`,
      chunk('Hello'),
      chunk(null),
      chunk(' world'),
      'data: [DONE]\n\n',
      chunk('ignored'),
    ]);
    assert.deepEqual(await collect(openAiDeltas(body)), ['Hello', ' world']);
  });

  it('throws on an in-stream error object', async () => {
    const body = streamOf([`data: ${JSON.stringify({ error: { message: 'boom' } })}\n\n`]);
    await assert.rejects(collect(openAiDeltas(body)), /OpenAI stream error: boom/);
  });
});

describe('OpenAI request parameters', () => {
  it('classifies reasoning models', () => {
    for (const m of ['gpt-5', 'gpt-5-mini', 'gpt-6.2-sol', 'gpt-10', 'o3', 'o4-mini']) assert.equal(isReasoningModel(m), true, m);
    for (const m of ['gpt-4o', 'gpt-4.1-mini', 'gpt-3.5-turbo']) assert.equal(isReasoningModel(m), false, m);
  });

  it('sends max_completion_tokens and reasoning_effort, no temperature, to new models', () => {
    const body = chatCompletionBody('gpt-6.2-sol', 'q');
    assert.equal(body.stream, true);
    assert.equal(body.reasoning_effort, 'low');
    assert.ok((body.max_completion_tokens ?? 0) >= 1000);
    assert.equal('temperature' in body, false);
    assert.equal('max_tokens' in body, false);
  });

  it('keeps temperature and max_tokens for gpt-4 models', () => {
    const body = chatCompletionBody('gpt-4o-mini', 'q');
    assert.equal(typeof body.temperature, 'number');
    assert.equal(typeof body.max_tokens, 'number');
    assert.equal('max_completion_tokens' in body, false);
    assert.equal('reasoning_effort' in body, false);
  });
});

describe('filterNoneSentinel', () => {
  it('returns none for a split sentinel', async () => {
    const gen = filterNoneSentinel(from(['<no', 'ne>']));
    const first = await gen.next();
    assert.deepEqual(first, { done: true, value: 'none' });
  });

  it('passes normal text through', async () => {
    assert.deepEqual(await collect(filterNoneSentinel(from(['<', 'b>', ' ok']))), ['<b>', ' ok']);
  });
});

describe('upstream errors', () => {
  it('gives a clear 401 card without provider text', () => {
    const msg = upstreamErrorMessage('OpenAI', 401, '{"error":{"message":"Incorrect API key provided: sk-dumm***1234"}}');
    assert.match(msg, /OpenAI rejected the API key \(401\)/);
    assert.match(msg, /OPENAI_API_KEY/);
    assert.doesNotMatch(msg, /sk-/);
  });

  it('explains 429 and 5xx', () => {
    assert.match(upstreamErrorMessage('OpenAI', 429, '{"error":{"message":"quota"}}'), /rate limit or quota.*quota/);
    assert.match(upstreamErrorMessage('Anthropic', 529, 'overloaded'), /Anthropic is unavailable right now \(529\)/);
  });

  it('redacts key-like strings', () => {
    assert.equal(redactKeys('bad sk-proj-abc123XYZ here'), 'bad [redacted] here');
  });
});
