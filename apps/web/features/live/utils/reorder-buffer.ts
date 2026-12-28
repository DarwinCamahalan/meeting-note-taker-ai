import type { Segment, TranscriptEvent } from '../types';

/** What the buffer did with one final event. */
export type ReorderOutcome =
  | { kind: 'released'; segments: Segment[] }
  | { kind: 'held'; seq: number; waitingFor: number }
  | { kind: 'duplicate'; seq: number };

export interface ReorderBufferOptions {
  /** Sequence number expected first. */
  firstSeq?: number;
  /** How long a gap may block later segments before they are released anyway. */
  gapTimeoutMs: number;
}

/**
 * Puts final transcript segments back in sequence order.
 *
 * STT providers number their segments, but over a real network finals can
 * arrive late, out of order, or twice after a reconnect. The buffer releases
 * segments strictly in order, holds any that arrive ahead of a gap, drops
 * sequence numbers it has already seen, and gives up on a gap after
 * `gapTimeoutMs` so one lost packet never freezes the transcript.
 */
export class ReorderBuffer {
  private nextSeq: number;
  private readonly pending = new Map<number, TranscriptEvent>();
  private readonly seen = new Set<number>();
  private readonly gapTimeoutMs: number;
  /** performance.now() when the oldest held segment started waiting. */
  private gapSince: number | null = null;

  constructor({ firstSeq = 1, gapTimeoutMs }: ReorderBufferOptions) {
    this.nextSeq = firstSeq;
    this.gapTimeoutMs = gapTimeoutMs;
  }

  push(event: TranscriptEvent, now: number): ReorderOutcome {
    if (this.seen.has(event.seq) || event.seq < this.nextSeq) {
      return { kind: 'duplicate', seq: event.seq };
    }
    this.seen.add(event.seq);
    this.pending.set(event.seq, event);

    const segments = this.drain(now, false);
    if (segments.length > 0) return { kind: 'released', segments };
    this.gapSince ??= now;
    return { kind: 'held', seq: event.seq, waitingFor: this.nextSeq };
  }

  /**
   * Release held segments whose gap has waited longer than the timeout.
   * Call it on a timer; it returns nothing while the gap is still young.
   */
  flushExpired(now: number): Segment[] {
    if (this.gapSince === null || now - this.gapSince < this.gapTimeoutMs) return [];
    return this.drain(now, true);
  }

  /** True while segments are waiting behind a gap. */
  get hasPending(): boolean {
    return this.pending.size > 0;
  }

  private drain(now: number, skipGap: boolean): Segment[] {
    const out: Segment[] = [];
    if (skipGap && !this.pending.has(this.nextSeq) && this.pending.size > 0) {
      this.nextSeq = Math.min(...this.pending.keys());
    }
    let afterGap = skipGap;
    for (let event = this.pending.get(this.nextSeq); event; event = this.pending.get(this.nextSeq)) {
      this.pending.delete(this.nextSeq);
      out.push(toSegment(event, now, afterGap));
      afterGap = false;
      this.nextSeq += 1;
    }
    this.gapSince = this.pending.size > 0 ? now : null;
    return out;
  }
}

function toSegment(event: TranscriptEvent, now: number, afterGap: boolean): Segment {
  return {
    seq: event.seq,
    speaker: event.speaker,
    text: event.text,
    speechEndAt: event.speechEndAt ?? event.emittedAt,
    finalAt: event.emittedAt,
    orderedAt: now,
    afterGap,
    ...(event.answerKey !== undefined ? { answerKey: event.answerKey } : {}),
  };
}
