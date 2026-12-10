import type { DemoFrame, DemoScenario, VisibleLine } from './types';

/** Pause before the first line starts typing. */
const START_DELAY_MS = 500;
/** Typing speed of the live transcript, per character. */
const CHAR_MS = 32;
/** Pause between transcript lines. */
const LINE_GAP_MS = 500;
/** "Thinking" time between the last line and the first word of the suggestion. */
const THINK_MS = 1100;
/** Streaming speed of the suggestion, per word. */
const WORD_MS = 90;
/** How long the finished scenario stays on screen before the next one. */
const HOLD_MS = 3800;

export function splitWords(text: string): string[] {
  return text.split(/\s+/).filter(Boolean);
}

/** When the suggestion starts streaming, after every line and the thinking pause. */
function suggestionStart(scenario: DemoScenario): number {
  let t = START_DELAY_MS;
  for (const line of scenario.transcript) t += line.text.length * CHAR_MS + LINE_GAP_MS;
  return t + THINK_MS;
}

/** Full length of a scenario's timeline, hold included. */
export function scenarioDuration(scenario: DemoScenario): number {
  return suggestionStart(scenario) + splitWords(scenario.suggestion.text).length * WORD_MS + HOLD_MS;
}

/**
 * What the demo shows `elapsed` milliseconds into a scenario. Pure, so the
 * reduced-motion view is simply the frame at the end of the timeline.
 */
export function frameAt(scenario: DemoScenario, elapsed: number): DemoFrame {
  const lines: VisibleLine[] = [];
  let activeSpeakerName: string | null = null;
  let t = START_DELAY_MS;

  for (const line of scenario.transcript) {
    const duration = line.text.length * CHAR_MS;
    const visibleChars =
      elapsed < t ? 0 : Math.min(line.text.length, Math.floor((elapsed - t) / CHAR_MS) + 1);
    const typing = elapsed >= t && elapsed < t + duration;
    if (typing) activeSpeakerName = line.name;
    lines.push({ line, visibleChars, typing });
    t += duration + LINE_GAP_MS;
  }

  const start = suggestionStart(scenario);
  const totalWords = splitWords(scenario.suggestion.text).length;
  const words =
    elapsed < start ? 0 : Math.min(totalWords, Math.floor((elapsed - start) / WORD_MS) + 1);

  return {
    lines,
    activeSpeakerName,
    thinking: elapsed >= t && elapsed < start,
    suggestionWords: words,
    suggestionTotalWords: totalWords,
    suggestionDone: words >= totalWords,
    progress: Math.min(1, elapsed / scenarioDuration(scenario)),
  };
}
