import type { Segment } from '../types';

/** Verdict on whether a segment deserves a suggestion. */
export type TurnVerdict =
  | { answer: true; reason: string }
  | { answer: false; reason: string };

const SMALL_TALK = [
  /\bcan you hear me\b/i,
  /\bhow are you\b/i,
  /\bhow's it going\b/i,
  /\bnice to meet you\b/i,
  /\bthanks for (joining|having)\b/i,
  /\bis my (audio|screen|video)\b/i,
];

const PROMPTS = [
  /^(how|what|why|when|where|which|who|can|could|would|should|do|does|did|is|are|have|has)\b/i,
  /\b(walk me through|tell me about|explain|describe|talk me through|give me an example)\b/i,
];

/**
 * Decides whether the other party's segment is something to answer.
 *
 * A deliberately simple, explainable rule set: only the other party's speech,
 * only questions or prompts, never small talk. Every verdict carries a reason
 * so the console can show why the assistant stayed quiet.
 */
export function judgeSegment(segment: Segment): TurnVerdict {
  if (segment.speaker !== 'them') return { answer: false, reason: 'you are speaking' };
  const text = segment.text.trim();
  if (text.length === 0) return { answer: false, reason: 'empty segment' };

  const lastSentence = lastClause(text);
  if (SMALL_TALK.some((re) => re.test(lastSentence))) {
    return { answer: false, reason: 'small talk' };
  }
  if (text.includes('?') || PROMPTS.some((re) => re.test(lastSentence))) {
    return { answer: true, reason: 'question detected' };
  }
  return { answer: false, reason: 'not a question' };
}

/** The final sentence, which is where the actual ask usually is. */
function lastClause(text: string): string {
  const parts = text.split(/(?<=[.!?])\s+/).filter((p) => p.trim().length > 0);
  return parts[parts.length - 1] ?? text;
}
