import type { ReactNode } from 'react';

/** Shared card shell for the console's panels. */
export function Panel({
  title,
  aside,
  children,
  className = '',
}: {
  title: string;
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`flex min-h-0 flex-col rounded-2xl border border-white/10 bg-ink-900/80 shadow-xl shadow-black/20 ${className}`}
    >
      <header className="flex items-center justify-between gap-4 border-b border-white/10 px-5 py-3.5">
        <h2 className="text-base font-semibold tracking-tight text-white">{title}</h2>
        {aside ? <div className="text-sm text-white/60">{aside}</div> : null}
      </header>
      <div className="min-h-0 flex-1">{children}</div>
    </section>
  );
}
