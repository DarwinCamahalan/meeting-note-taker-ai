import { liveStatus } from '@/lib/live/config';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** `GET /api/live/status` — which mode the cue route runs in. Never exposes the key. */
export function GET(): Response {
  return Response.json(liveStatus(), { headers: { 'cache-control': 'no-store' } });
}
