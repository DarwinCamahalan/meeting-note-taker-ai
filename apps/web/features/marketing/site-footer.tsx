import Link from 'next/link';
import { SITE } from '@/lib/config/site';
import { NAV_LINKS } from './content';
import { Wordmark } from './wordmark';

/** Marketing footer (server component). */
export function SiteFooter() {
  const year = new Date().getFullYear();
  return (
    <footer className="border-t border-white/10 bg-ink-950">
      <div className="mx-auto flex max-w-6xl flex-col gap-8 px-6 py-10 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <Link href="/" aria-label={`${SITE.name} home`}>
            <Wordmark size={24} />
          </Link>
          <p className="mt-3 text-sm text-white/50">
            © {year} {SITE.name}. A private layer for your conversations.
          </p>
          <p className="mt-1 text-sm text-white/40">
            Built by{' '}
            <a
              href="https://darwincamahalan.github.io/"
              className="text-white/70 underline-offset-4 transition hover:text-white hover:underline"
            >
              Darwin Camahalan
            </a>
          </p>
        </div>
        <div className="flex flex-wrap gap-6 text-sm text-white/60">
          {NAV_LINKS.map((link) => (
            <Link key={link.href} href={link.href} className="transition hover:text-white">
              {link.label}
            </Link>
          ))}
          <Link href="/activate" className="transition hover:text-white">
            Activate a device
          </Link>
        </div>
      </div>
    </footer>
  );
}
