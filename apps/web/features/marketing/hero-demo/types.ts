/**
 * Types for the landing hero's product demo: a call window with the AssistMe
 * overlay on top, playing a short scripted example of a real use case.
 */

/** Who is talking on a transcript line, as the overlay labels it. */
export type Speaker = 'them' | 'you';

/** Background tone of a participant's video tile. */
export type TileTone = 'violet' | 'amber' | 'teal' | 'rose';

export interface Participant {
  name: string;
  initials: string;
  tone: TileTone;
  /** The AssistMe user. Their tile is labelled "You". */
  isYou?: boolean;
}

export interface TranscriptLine {
  speaker: Speaker;
  /** Name shown before the line, the same as the speaker's tile. */
  name: string;
  text: string;
}

export interface Suggestion {
  /** Card title, such as "Suggested reply" or "Notes so far". */
  heading: string;
  text: string;
  /** Where the suggestion came from: one of the user's documents, or the call itself. */
  source: string;
}

export interface DemoScenario {
  id: string;
  /** Short label on the scenario switcher. */
  label: string;
  /** Title in the call window's top bar. */
  meetingTitle: string;
  participants: readonly Participant[];
  transcript: readonly TranscriptLine[];
  suggestion: Suggestion;
}

/** One transcript line as it is drawn at a given moment. */
export interface VisibleLine {
  line: TranscriptLine;
  /** Characters typed so far; the rest of the line is reserved but invisible. */
  visibleChars: number;
  /** True while this line is still being typed. */
  typing: boolean;
}

/** Everything the demo shows at one moment of a scenario's timeline. */
export interface DemoFrame {
  lines: readonly VisibleLine[];
  /** Name of the participant talking right now, if anyone. */
  activeSpeakerName: string | null;
  /** True between the last line and the first word of the suggestion. */
  thinking: boolean;
  suggestionWords: number;
  suggestionTotalWords: number;
  /** True once the whole suggestion is shown. */
  suggestionDone: boolean;
  /** 0 to 1 through the scenario, for the switcher's progress bar. */
  progress: number;
}
