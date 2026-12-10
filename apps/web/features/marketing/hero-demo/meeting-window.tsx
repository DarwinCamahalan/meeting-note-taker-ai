import { CameraIcon, MicIcon, PhoneDownIcon, ScreenIcon } from './icons';
import type { Participant, TileTone } from './types';

const TILE_TONES: Record<TileTone, string> = {
  violet: 'from-cue-700/60 to-ink-800',
  amber: 'from-amber-600/45 to-ink-800',
  teal: 'from-teal-600/45 to-ink-800',
  rose: 'from-rose-600/45 to-ink-800',
};

const AVATAR_TONES: Record<TileTone, string> = {
  violet: 'bg-cue-500/80',
  amber: 'bg-amber-500/80',
  teal: 'bg-teal-500/80',
  rose: 'bg-rose-500/80',
};

/** Three bars that bounce while a participant is talking. */
function TalkingBars() {
  return (
    <span className="flex h-3 items-end gap-[2px]" aria-hidden>
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="w-[3px] origin-bottom rounded-full bg-white animate-[demo-bar_0.9s_ease-in-out_infinite]"
          style={{ height: '100%', animationDelay: `${i * 0.15}s` }}
        />
      ))}
    </span>
  );
}

function Tile({ person, talking }: { person: Participant; talking: boolean }) {
  return (
    <div
      className={`relative flex min-h-0 items-center justify-center overflow-hidden rounded-lg bg-gradient-to-br ${TILE_TONES[person.tone]} ring-2 transition-shadow duration-300 ${
        talking ? 'ring-cue-300/90' : 'ring-transparent'
      }`}
    >
      <span
        className={`flex size-12 items-center justify-center rounded-full text-sm font-semibold text-white sm:size-14 ${AVATAR_TONES[person.tone]} ${
          person.isYou ? 'text-xs' : ''
        }`}
      >
        {person.initials}
      </span>
      <span className="absolute bottom-1.5 left-1.5 flex items-center gap-1.5 rounded-md bg-black/45 px-1.5 py-0.5 text-[10px] font-medium text-white/90">
        {talking ? <TalkingBars /> : <MicIcon className="size-3 text-white/60" />}
        {person.name}
      </span>
    </div>
  );
}

/**
 * A generic video-call window: title bar, one tile per participant and the
 * call controls. The tile of whoever is talking gets a ring.
 */
export function MeetingWindow({
  title,
  participants,
  activeSpeakerName,
}: {
  title: string;
  participants: readonly Participant[];
  activeSpeakerName: string | null;
}) {
  const cols = participants.length > 2 ? 'grid-cols-3' : 'grid-cols-2';

  return (
    <div className="overflow-hidden rounded-2xl border border-white/10 bg-ink-900 shadow-2xl shadow-black/50">
      <div className="flex items-center gap-3 border-b border-white/5 px-4 py-2.5">
        <span className="flex gap-1.5" aria-hidden>
          <span className="size-2.5 rounded-full bg-white/15" />
          <span className="size-2.5 rounded-full bg-white/15" />
          <span className="size-2.5 rounded-full bg-white/15" />
        </span>
        <span className="truncate text-xs font-medium text-white/70">{title}</span>
        <span className="ml-auto flex items-center gap-1.5 text-[11px] tabular-nums text-white/45">
          <span className="size-1.5 rounded-full bg-emerald-400" />
          24:13
        </span>
      </div>

      <div className={`grid aspect-[16/8] gap-2 p-2 ${cols}`}>
        {participants.map((person) => (
          <Tile
            key={person.name}
            person={person}
            talking={activeSpeakerName !== null && person.name.startsWith(activeSpeakerName)}
          />
        ))}
      </div>

      <div className="flex items-center justify-center gap-2 pb-3" aria-hidden>
        {[MicIcon, CameraIcon, ScreenIcon].map((Icon, i) => (
          <span key={i} className="flex size-7 items-center justify-center rounded-full bg-white/10 text-white/70">
            <Icon className="size-3.5" />
          </span>
        ))}
        <span className="flex size-7 items-center justify-center rounded-full bg-rose-500/90 text-white">
          <PhoneDownIcon className="size-3.5" />
        </span>
      </div>
    </div>
  );
}
