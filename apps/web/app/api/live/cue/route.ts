import type { CueRequestBody } from '@/features/live/types';
import { claim } from '@/lib/live/idempotency-store';
import { liveLog } from '@/lib/live/log';
import { replayResponse, streamCueResponse } from '@/lib/live/cue-response';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_TRANSCRIPT_LINES = 40;
const MAX_TEXT = 2000;

function isString(v: unknown, max = MAX_TEXT): v is string {
  return typeof v === 'string' && v.length > 0 && v.length <= max;
}

/** Validate the untrusted JSON body without pulling in a schema library. */
function parseBody(raw: unknown): CueRequestBody | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const b = raw as Record<string, unknown>;
  if (!isString(b['sessionId'], 64) || !isString(b['cueId'], 64) || !isString(b['idempotencyKey'], 140)) return null;
  if (!isString(b['question'])) return null;
  const transcript = b['transcript'];
  if (!Array.isArray(transcript) || transcript.length > MAX_TRANSCRIPT_LINES) return null;
  const lines: { speaker: 'them' | 'you'; text: string }[] = [];
  for (const line of transcript as unknown[]) {
    if (typeof line !== 'object' || line === null) return null;
    const l = line as Record<string, unknown>;
    const speaker = l['speaker'];
    if ((speaker !== 'them' && speaker !== 'you') || !isString(l['text'])) return null;
    lines.push({ speaker, text: l['text'] });
  }
  const answerKey = b['answerKey'];
  return {
    sessionId: b['sessionId'],
    cueId: b['cueId'],
    idempotencyKey: b['idempotencyKey'],
    question: b['question'],
    transcript: lines,
    ...(isString(answerKey, 64) ? { answerKey } : {}),
  };
}

/**
 * `POST /api/live/cue` — stream one suggestion as NDJSON.
 *
 * Idempotent on `idempotencyKey`: a key already answered is replayed from
 * memory, and a key still streaming is refused with 409, so neither a client
 * retry nor a redelivered transcript segment calls the model twice.
 */
export async function POST(request: Request): Promise<Response> {
  const body = parseBody(await request.json().catch(() => null));
  if (!body) return Response.json({ error: 'invalid request body' }, { status: 400 });

  const claimed = claim(body.idempotencyKey, body.cueId);
  if (claimed.kind === 'done') return replayResponse(body, claimed);
  if (claimed.kind === 'in_flight') {
    liveLog('cue.duplicate_in_flight', body.cueId, { key: body.idempotencyKey, owner: claimed.cueId });
    return Response.json(
      { error: 'duplicate request in flight', owner: claimed.cueId },
      { status: 409, headers: { 'x-correlation-id': body.cueId } },
    );
  }
  return streamCueResponse(body, request.signal);
}
