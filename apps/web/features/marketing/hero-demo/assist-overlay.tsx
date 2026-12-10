import Image from 'next/image';
import appIcon from '../assets/assistme-icon.png';
import { EyeOffIcon, FileIcon, SparkIcon } from './icons';
import type { DemoFrame, Suggestion } from './types';
import { splitWords } from './utils';

/** Live waveform in the overlay header; still when nobody is talking. */
function Waveform({ active }: { active: boolean }) {
  return (
    <span className="flex h-3.5 items-center gap-[2px]" aria-hidden>
      {[0.5, 0.9, 0.65, 1, 0.55].map((h, i) => (
        <span
          key={i}
          className={`w-[2px] rounded-full bg-cue-300 ${active ? 'animate-[demo-bar_0.8s_ease-in-out_infinite]' : 'opacity-50'}`}
          style={{ height: `${active ? h * 100 : 30}%`, animationDelay: `${i * 0.12}s` }}
        />
      ))}
    </span>
  );
}

/**
 * Text that keeps its full size while only the first `shown` characters are
 * visible, so the overlay never changes height as lines type in.
 */
function Reveal({ text, shown, caret }: { text: string; shown: number; caret?: boolean }) {
  return (
    <>
      {text.slice(0, shown)}
      {caret ? <span className="ml-px inline-block h-[1em] w-[2px] translate-y-[2px] animate-pulse bg-cue-300" /> : null}
      <span className="invisible">{text.slice(shown)}</span>
    </>
  );
}

function SuggestionCard({ suggestion, frame }: { suggestion: Suggestion; frame: DemoFrame }) {
  const words = splitWords(suggestion.text);
  const shownText = words.slice(0, frame.suggestionWords).join(' ');
  const started = frame.suggestionWords > 0;

  return (
    <div
      className={`mt-3 flex-1 rounded-xl border p-3 transition-colors duration-500 ${
        started || frame.thinking ? 'border-cue-400/40 bg-cue-500/15' : 'border-white/10 bg-white/[0.03]'
      }`}
    >
      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-cue-200">
        <SparkIcon className="size-3.5" />
        {suggestion.heading}
        {frame.thinking ? (
          <span className="ml-1 flex gap-0.5" aria-hidden>
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                className="size-1 rounded-full bg-cue-300 animate-bounce"
                style={{ animationDelay: `${i * 0.12}s` }}
              />
            ))}
          </span>
        ) : null}
      </div>
      <p className="mt-1.5 text-[13px] leading-relaxed text-white/90">
        <Reveal text={suggestion.text} shown={started ? shownText.length : 0} />
      </p>
      <div
        className={`mt-2 inline-flex items-center gap-1 rounded-md bg-white/5 px-1.5 py-0.5 text-[10px] text-white/55 transition-opacity duration-500 ${
          frame.suggestionDone ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <FileIcon className="size-3" />
        From {suggestion.source}
      </div>
    </div>
  );
}

/**
 * The AssistMe overlay as it sits over a call: live transcript of both sides,
 * then a suggestion grounded in the user's own notes, with where it came from.
 */
export function AssistOverlay({ frame, suggestion }: { frame: DemoFrame; suggestion: Suggestion }) {
  return (
    <div className="flex h-full flex-col rounded-2xl border border-cue-300/25 bg-ink-950/85 p-4 shadow-2xl shadow-cue-900/40 ring-1 ring-white/5 backdrop-blur-xl">
      <div className="flex items-center gap-2">
        <Image src={appIcon} alt="" width={20} height={20} className="rounded-[22%]" />
        <span className="text-xs font-semibold text-white">AssistMe</span>
        <span className="flex items-center gap-1.5 rounded-full bg-cue-500/15 px-2 py-0.5 text-[10px] font-medium text-cue-200">
          <Waveform active={frame.activeSpeakerName !== null} />
          Live
        </span>
        <span className="ml-auto flex items-center gap-1 text-[10px] text-white/45">
          <EyeOffIcon className="size-3" />
          Only you see this
        </span>
      </div>

      <div className="mt-3 text-[10px] font-medium uppercase tracking-wider text-white/35">Live transcript</div>
      <ul className="mt-1.5 space-y-1.5">
        {frame.lines.map(({ line, visibleChars, typing }, i) => (
          <li
            key={i}
            className={`text-[12.5px] leading-snug transition-opacity duration-300 ${visibleChars > 0 ? 'opacity-100' : 'opacity-0'}`}
          >
            <span className={`mr-1.5 font-semibold ${line.speaker === 'you' ? 'text-cue-300' : 'text-white/60'}`}>
              {line.name}
            </span>
            <span className="text-white/80">
              <Reveal text={line.text} shown={visibleChars} caret={typing} />
            </span>
          </li>
        ))}
      </ul>

      <SuggestionCard suggestion={suggestion} frame={frame} />
    </div>
  );
}
