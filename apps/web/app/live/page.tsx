import type { Metadata } from 'next';
import { LiveConsole } from '@/features/live/components/live-console';

export const metadata: Metadata = {
  title: 'Live pipeline',
  description:
    'Watch the AssistMe pipeline work in real time: streaming transcript, end-of-turn decisions, streamed suggestions, stale-answer cancellation and per-step latency.',
};

/** `/live` — the real-time pipeline console (route segment only). */
export default function LivePage() {
  return (
    <main className="min-h-dvh bg-[radial-gradient(70%_40%_at_50%_-5%,color-mix(in_oklch,var(--color-cue-700)_30%,transparent),transparent)]">
      <LiveConsole />
    </main>
  );
}
