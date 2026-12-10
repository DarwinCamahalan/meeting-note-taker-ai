'use client';

import { useRef } from 'react';
import { AssistOverlay } from './assist-overlay';
import { useDemoPlayback } from './hooks/use-demo-playback';
import { useInView } from './hooks/use-in-view';
import { useReducedMotion } from './hooks/use-reduced-motion';
import { MeetingWindow } from './meeting-window';
import { ScenarioSwitcher } from './scenario-switcher';
import { DEMO_SCENARIOS } from './scenarios';
import { frameAt, scenarioDuration } from './utils';

/**
 * Every example as it looks when finished. Drawn invisibly under the live
 * overlay so the box always has the height of the tallest example, and the page
 * below never moves when the demo changes example.
 */
const FINISHED_FRAMES = DEMO_SCENARIOS.map((s) => frameAt(s, scenarioDuration(s)));

/**
 * The landing hero's product demo: a call with the AssistMe overlay on top,
 * transcribing both sides and then suggesting what to say from the user's own
 * notes. It plays the examples in turn while it is on screen, holds still when
 * scrolled away or in a background tab, and shows each example finished when
 * the visitor prefers reduced motion.
 */
export function HeroDemo() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { rootMargin: '200px' });
  const reduced = useReducedMotion();
  const { index, scenario, frame, select } = useDemoPlayback(DEMO_SCENARIOS, {
    playing: inView && !reduced,
    complete: reduced,
  });

  return (
    <div ref={ref} className="relative mx-auto w-full max-w-xl lg:max-w-none">
      <div aria-hidden className="pointer-events-none absolute -inset-8 -z-10 rounded-[2rem] bg-cue-600/10 blur-3xl" />

      {/* The animated picture is decorative; the copy beside it carries the meaning. */}
      <div aria-hidden>
        <div className="w-[92%]">
          <MeetingWindow
            title={scenario.meetingTitle}
            participants={scenario.participants}
            activeSpeakerName={frame.activeSpeakerName}
          />
        </div>
        <div className="relative z-10 -mt-10 ml-auto grid w-[88%] sm:-mt-12">
          {DEMO_SCENARIOS.map((s, i) => (
            <div key={s.id} className="invisible col-start-1 row-start-1">
              <AssistOverlay frame={FINISHED_FRAMES[i]!} suggestion={s.suggestion} />
            </div>
          ))}
          <div className="col-start-1 row-start-1">
            <AssistOverlay frame={frame} suggestion={scenario.suggestion} />
          </div>
        </div>
      </div>

      <div className="mt-6">
        <ScenarioSwitcher
          scenarios={DEMO_SCENARIOS}
          activeIndex={index}
          progress={frame.progress}
          onSelect={select}
        />
      </div>
    </div>
  );
}
