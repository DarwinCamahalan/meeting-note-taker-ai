import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Segment, Speaker, TranscriptEvent } from '../types';
import { computeMetrics, formatMs, idempotencyKey, median } from './format';
import { ReorderBuffer } from './reorder-buffer';
import { judgeSegment } from './turn-detector';

function final(seq: number, at = 0): TranscriptEvent {
  return { kind: 'final', seq, speaker: 'them', text: `segment ${seq}`, speechEndAt: at, emittedAt: at };
}

function segment(text: string, speaker: Speaker = 'them'): Segment {
  return { seq: 1, speaker, text, speechEndAt: 0, finalAt: 0, orderedAt: 0, afterGap: false };
}

describe('ReorderBuffer', () => {
  it('releases in-order finals immediately', () => {
    const buf = new ReorderBuffer({ gapTimeoutMs: 1000 });
    const out = buf.push(final(1), 0);
    assert.equal(out.kind, 'released');
    assert.deepEqual(out.kind === 'released' && out.segments.map((s) => s.seq), [1]);
  });

  it('holds a segment that arrives ahead of a gap, then releases both in order', () => {
    const buf = new ReorderBuffer({ gapTimeoutMs: 1000 });
    buf.push(final(1), 0);
    const held = buf.push(final(3), 10);
    assert.deepEqual(held, { kind: 'held', seq: 3, waitingFor: 2 });
    const out = buf.push(final(2), 50);
    assert.deepEqual(out.kind === 'released' && out.segments.map((s) => s.seq), [2, 3]);
  });

  it('drops a redelivered segment', () => {
    const buf = new ReorderBuffer({ gapTimeoutMs: 1000 });
    buf.push(final(1), 0);
    assert.deepEqual(buf.push(final(1), 5), { kind: 'duplicate', seq: 1 });
  });

  it('drops a duplicate that is still waiting behind a gap', () => {
    const buf = new ReorderBuffer({ gapTimeoutMs: 1000 });
    buf.push(final(2), 0);
    assert.deepEqual(buf.push(final(2), 5), { kind: 'duplicate', seq: 2 });
  });

  it('skips a gap after the timeout and marks the released segment', () => {
    const buf = new ReorderBuffer({ gapTimeoutMs: 500 });
    buf.push(final(1), 0);
    buf.push(final(3), 100);
    assert.deepEqual(buf.flushExpired(400), []);
    const out = buf.flushExpired(700);
    assert.deepEqual(out.map((s) => [s.seq, s.afterGap]), [[3, true]]);
    assert.equal(buf.hasPending, false);
  });
});

describe('judgeSegment', () => {
  it('answers the other party’s questions', () => {
    assert.equal(judgeSegment(segment('How would you keep the host responsive?')).answer, true);
    assert.equal(judgeSegment(segment('Walk me through your last project.')).answer, true);
  });

  it('skips small talk, statements and the user’s own speech', () => {
    assert.deepEqual(judgeSegment(segment('Hi there. Can you hear me okay?')), { answer: false, reason: 'small talk' });
    assert.deepEqual(judgeSegment(segment('One more thing.')), { answer: false, reason: 'not a question' });
    assert.deepEqual(judgeSegment(segment('What should I say?', 'you')), { answer: false, reason: 'you are speaking' });
  });
});

describe('format helpers', () => {
  it('formats latencies', () => {
    assert.equal(formatMs(undefined), '—');
    assert.equal(formatMs(412.4), '412 ms');
    assert.equal(formatMs(1240), '1.24 s');
  });

  it('builds idempotency keys from session and trigger sequence', () => {
    assert.equal(idempotencyKey('ses_1', 7), 'ses_1:7');
  });

  it('takes the median of defined values', () => {
    assert.equal(median([]), null);
    assert.equal(median([3, undefined, 1, 2]), 2);
    assert.equal(median([1, 2, 3, 4]), 2.5);
  });

  it('leaves replayed answers out of the latency medians', () => {
    const base = { idempotencyKey: 'k', triggerSeq: 1, question: 'q', text: 't', createdAt: 0 } as const;
    const metrics = computeMetrics(
      [
        { ...base, id: 'a', status: 'answered', latency: { ttft: 400, endToEnd: 1000 } },
        { ...base, id: 'b', status: 'answered', replayed: true, latency: { ttft: 5, endToEnd: 5 } },
        { ...base, id: 'c', status: 'stale', latency: {} },
      ],
      { deduped: 1, reordered: 2 },
    );
    assert.deepEqual(metrics, { answered: 1, stale: 1, deduped: 1, reordered: 2, p50Ttft: 400, p50EndToEnd: 1000 });
  });
});
