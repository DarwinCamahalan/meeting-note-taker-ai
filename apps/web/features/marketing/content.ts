/**
 * Static marketing copy + nav data. Kept out of the components so the route
 * segments stay thin and the copy is easy to review against product vision
 * (docs/01-product-vision.md) — preparation & accessibility, never deception.
 */

export interface NavLink {
  href: string;
  label: string;
}

export const NAV_LINKS: readonly NavLink[] = [
  { href: '/#features', label: 'Features' },
  { href: '/#how-it-works', label: 'How it works' },
  { href: '/live', label: 'Live demo' },
  { href: '/pricing', label: 'Pricing' },
  { href: '/download', label: 'Download' },
];

export interface ValueProp {
  title: string;
  body: string;
  /** Inline SVG glyph key rendered by the ValueProps grid. */
  icon: 'shield' | 'waveform' | 'spark' | 'docs';
}

export const VALUE_PROPS: readonly ValueProp[] = [
  {
    icon: 'shield',
    title: 'A private layer, only you see',
    body: 'Content protection keeps the overlay out of screen shares and recordings. Your cues stay yours.',
  },
  {
    icon: 'waveform',
    title: 'Real-time transcription',
    body: 'Low-latency speech-to-text captures both sides of the call so nothing gets missed.',
  },
  {
    icon: 'spark',
    title: 'Cues the moment you need them',
    body: 'Streaming Claude suggestions appear inline as the conversation unfolds — no tab-switching.',
  },
  {
    icon: 'docs',
    title: 'Grounded in your context',
    body: 'Bring your resume, job description, or knowledge base. AssistMe answers from what actually matters.',
  },
];

export interface UseCase {
  title: string;
  body: string;
  /** Inline SVG glyph key rendered by the UseCases grid. */
  icon: 'mic' | 'chart' | 'lifebuoy' | 'notes';
}

export const USE_CASES: readonly UseCase[] = [
  { icon: 'mic', title: 'Interview practice', body: 'Rehearse your answers before the real thing, with feedback grounded in the role.' },
  { icon: 'chart', title: 'Sales calls', body: 'Objection handling and next-best-question, in the moment.' },
  { icon: 'lifebuoy', title: 'Support', body: 'Surface the right KB answer without leaving the call.' },
  { icon: 'notes', title: 'Meeting notes', body: 'A clean transcript and summary, disclosed to the room.' },
];

export interface HowStep {
  title: string;
  body: string;
}

/** The three steps from install to the first suggestion, shown on the landing page. */
export const HOW_STEPS: readonly HowStep[] = [
  {
    title: 'Download and sign in',
    body: 'Install the desktop app for macOS, Windows or Linux and approve the sign-in from your browser.',
  },
  {
    title: 'Add your context',
    body: 'Upload your notes, resume, job description or knowledge base. Suggestions are grounded in them.',
  },
  {
    title: 'Join your call',
    body: 'Start listening. The transcript and suggestions appear in an overlay that only you can see.',
  },
];
