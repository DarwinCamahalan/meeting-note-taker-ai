import type { UseCase } from './content';
import { USE_CASES } from './content';

/** Use-case cards, each with its own glyph (server component). */
export function UseCases() {
  return (
    <section className="border-y border-white/10 bg-ink-900/40">
      <div className="mx-auto max-w-6xl px-6 py-16">
        <h2 className="text-sm font-semibold uppercase tracking-widest text-white/40">
          One overlay, many conversations
        </h2>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {USE_CASES.map((uc) => (
            <div
              key={uc.title}
              className="rounded-2xl border border-white/10 bg-ink-950/60 p-5 transition hover:border-cue-400/40"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/5 text-cue-200">
                <UseCaseIcon icon={uc.icon} />
              </span>
              <h3 className="mt-4 text-base font-semibold">{uc.title}</h3>
              <p className="mt-1.5 text-sm text-white/55">{uc.body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function UseCaseIcon({ icon }: { icon: UseCase['icon'] }) {
  const common = {
    width: 18,
    height: 18,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.7,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
  };
  switch (icon) {
    case 'mic':
      return (
        <svg {...common}>
          <rect x="9" y="3" width="6" height="11" rx="3" />
          <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" />
        </svg>
      );
    case 'chart':
      return (
        <svg {...common}>
          <path d="M4 20h16M7 16v-5M12 16V6M17 16v-8" />
        </svg>
      );
    case 'lifebuoy':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8.5" />
          <circle cx="12" cy="12" r="3.5" />
          <path d="M6 6l3.5 3.5M14.5 14.5L18 18M18 6l-3.5 3.5M9.5 14.5L6 18" />
        </svg>
      );
    case 'notes':
      return (
        <svg {...common}>
          <path d="M7 3h7l4 4v14H7z" />
          <path d="M14 3v4h4M9.5 12h6M9.5 16h4" />
        </svg>
      );
  }
}
