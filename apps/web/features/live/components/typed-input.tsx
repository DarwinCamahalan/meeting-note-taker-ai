'use client';

import { useState, type FormEvent } from 'react';
import type { Speaker } from '../types';

/** Text box for the typed source: each line becomes the next final segment. */
export function TypedInput({ running, onSubmit }: { running: boolean; onSubmit: (text: string, speaker: Speaker) => void }) {
  const [text, setText] = useState('');
  const [speaker, setSpeaker] = useState<Speaker>('them');

  const submit = (e: FormEvent): void => {
    e.preventDefault();
    if (!text.trim()) return;
    onSubmit(text, speaker);
    setText('');
  };

  return (
    <form onSubmit={submit} className="flex flex-wrap items-center gap-3 rounded-xl border border-white/10 bg-ink-900/80 p-3">
      <select
        value={speaker}
        onChange={(e) => setSpeaker(e.target.value === 'you' ? 'you' : 'them')}
        aria-label="Speaker"
        className="rounded-lg border border-white/15 bg-ink-800 px-3 py-2 text-base text-white"
      >
        <option value="them">Them</option>
        <option value="you">You</option>
      </select>
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        disabled={!running}
        placeholder={running ? 'Type what is said, e.g. "How would you handle a slow model?" and press Enter' : 'Press Start, then type a line'}
        aria-label="Transcript line"
        className="min-w-[16rem] flex-1 rounded-lg border border-white/15 bg-ink-950 px-4 py-2 text-lg text-white placeholder:text-white/35 focus:border-cue-400 focus:outline-none disabled:opacity-50"
      />
      <button type="submit" disabled={!running || !text.trim()} className="btn-primary !px-5 !py-2">
        Send
      </button>
    </form>
  );
}
