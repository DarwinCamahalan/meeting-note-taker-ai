import type { Metadata } from 'next';
import { SITE, siteUrl } from '../config/site';

/**
 * Per-route metadata builder (canonical + OpenGraph + Twitter). Mirrors
 * `docs/11-web-landing.md §7`.
 *
 * A route that sets its own `openGraph` replaces the root one, which would drop
 * the share card from `app/opengraph-image.png`, so the card is named here too.
 */
const SHARE_IMAGE = {
  url: '/opengraph-image.png',
  width: 1200,
  height: 630,
  alt: `${SITE.name}: your private AI copilot for live meetings and calls`,
} as const;

export function buildMetadata(p: {
  title: string;
  description: string;
  path: string;
}): Metadata {
  const url = `${siteUrl()}${p.path}`;
  return {
    title: p.title,
    description: p.description,
    alternates: { canonical: url },
    openGraph: {
      title: p.title,
      description: p.description,
      url,
      siteName: SITE.name,
      type: 'website',
      images: [SHARE_IMAGE],
    },
    twitter: {
      card: 'summary_large_image',
      title: p.title,
      description: p.description,
      images: [SHARE_IMAGE.url],
    },
  };
}
