/**
 * Minimal Server-Sent Events reader shared by the model providers. Yields the
 * text of each `data:` field (multi-line data joined with `\n`), one per event.
 * Comments, `event:`/`id:` fields and blank events are skipped. Accepts LF and
 * CRLF line endings, and events split across network chunks.
 */
export async function* sseData(body: ReadableStream<Uint8Array>): AsyncGenerator<string> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  try {
    for (;;) {
      const { value, done } = await reader.read();
      buffer += done ? decoder.decode() : decoder.decode(value, { stream: true });
      buffer = buffer.replace(/\r\n?/g, '\n');
      let split = buffer.indexOf('\n\n');
      while (split !== -1) {
        const data = eventData(buffer.slice(0, split));
        buffer = buffer.slice(split + 2);
        if (data !== null) yield data;
        split = buffer.indexOf('\n\n');
      }
      if (done) {
        const data = eventData(buffer);
        if (data !== null) yield data;
        return;
      }
    }
  } finally {
    reader.releaseLock();
  }
}

/** The joined `data:` lines of one event block, or null when it has none. */
export function eventData(block: string): string | null {
  const parts: string[] = [];
  for (const line of block.split('\n')) {
    if (!line.startsWith('data:')) continue;
    const value = line.slice(5);
    parts.push(value.startsWith(' ') ? value.slice(1) : value);
  }
  return parts.length > 0 ? parts.join('\n') : null;
}
