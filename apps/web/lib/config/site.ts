/**
 * Static site constants + env-derived config. Secrets never live here; only
 * public URLs pulled from env with safe local-dev defaults.
 */

export const SITE = {
  name: 'AssistMe',
  /** Provisional brand — see docs/01-product-vision.md. */
  tagline: 'Your private AI copilot for live meetings and calls.',
  description:
    'AssistMe transcribes your call in real time and suggests what to say next, grounded in your own notes and documents. Built for sales calls, customer support, team meetings and interview practice.',
} as const;

/**
 * Public site origin, used for canonical/OG URLs. Without NEXT_PUBLIC_SITE_URL, a Vercel build
 * uses the project's production domain, so link previews never point at localhost.
 */
export function siteUrl(): string {
  const explicit = process.env['NEXT_PUBLIC_SITE_URL'];
  if (explicit) return explicit;
  const vercel =
    process.env['NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL'] ?? process.env['VERCEL_PROJECT_PRODUCTION_URL'];
  if (vercel) return `https://${vercel}`;
  return 'http://localhost:3000';
}

/** Cue `api` BFF base URL (device-code approval, /me, sessions). */
export function apiBaseUrl(): string {
  return process.env['NEXT_PUBLIC_API_BASE_URL'] ?? 'http://localhost:3001';
}
