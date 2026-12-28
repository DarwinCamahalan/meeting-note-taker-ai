/**
 * Structured server logs for the live cue route. One JSON object per line,
 * always with the correlation id. Transcript text is never logged, only its
 * size (AGENTS.md: no transcripts or PII in telemetry).
 */
export type LiveLogEvent =
  | 'cue.request'
  | 'cue.first_token'
  | 'cue.done'
  | 'cue.none'
  | 'cue.aborted'
  | 'cue.error'
  | 'cue.replayed'
  | 'cue.duplicate_in_flight';

export function liveLog(
  event: LiveLogEvent,
  correlationId: string,
  fields: Record<string, string | number | boolean | null> = {},
): void {
  const line = JSON.stringify({
    ts: new Date().toISOString(),
    svc: 'web.live',
    event,
    correlationId,
    ...fields,
  });
  if (event === 'cue.error') console.error(line);
  else console.info(line);
}
