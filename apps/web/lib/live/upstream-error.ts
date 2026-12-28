export type ProviderName = 'Anthropic' | 'OpenAI';

const KEY_ENV: Record<ProviderName, string> = {
  Anthropic: 'ANTHROPIC_API_KEY',
  OpenAI: 'OPENAI_API_KEY',
};

/** Strip anything that looks like an API key, even a masked one, from provider text. */
export function redactKeys(text: string): string {
  return text.replace(/\b(sk|key)[-_][A-Za-z0-9_*.-]{4,}/g, '[redacted]');
}

/** Pull `error.message` out of a provider's JSON error body, if it has one. */
function providerMessage(detail: string): string {
  try {
    const parsed = JSON.parse(detail) as { error?: { message?: unknown } | string };
    if (typeof parsed.error === 'string') return parsed.error;
    if (typeof parsed.error?.message === 'string') return parsed.error.message;
  } catch {
    // Not JSON: fall back to the raw text.
  }
  return detail;
}

/**
 * Turns a failed upstream HTTP response into the one-line message shown on the
 * suggestion's error card. Never includes the key; the provider's own text is
 * trimmed and redacted, and left out entirely for auth failures.
 */
export function upstreamErrorMessage(provider: ProviderName, status: number, detail: string): string {
  const env = KEY_ENV[provider];
  if (status === 401 || status === 403) {
    return `${provider} rejected the API key (${status}). Check ${env} in apps/web/.env.local and restart the server.`;
  }
  const said = redactKeys(providerMessage(detail)).replace(/\s+/g, ' ').trim().slice(0, 160);
  const suffix = said ? ` ${provider} said: ${said}` : '';
  if (status === 429) {
    return `${provider} rate limit or quota reached (429). Wait a moment, or check the account's billing and limits.${suffix}`;
  }
  if (status >= 500) return `${provider} is unavailable right now (${status}). Try again shortly.${suffix}`;
  if (status === 404) return `${provider} does not know this model or endpoint (404).${suffix}`;
  return `${provider} API error ${status}.${suffix}`;
}

/** Error raised for a non-OK upstream response, carrying the HTTP status. */
export class UpstreamError extends Error {
  constructor(
    readonly provider: ProviderName,
    readonly status: number,
    detail: string,
  ) {
    super(upstreamErrorMessage(provider, status, detail));
    this.name = 'UpstreamError';
  }
}

/** Read a failed response's body (bounded) into a clear UpstreamError to throw. */
export async function upstreamError(provider: ProviderName, res: Response): Promise<UpstreamError> {
  const detail = await res.text().catch(() => '');
  return new UpstreamError(provider, res.status, detail.slice(0, 2000));
}
