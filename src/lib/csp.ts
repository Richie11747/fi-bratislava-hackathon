/**
 * Content Security Policy for every page, with a fresh nonce per request (set in src/proxy.ts; Next adds the
 * nonce to its own scripts while rendering). Scripts run only from this site and what they load ('strict-dynamic'),
 * so an injected <script> does nothing. Styles keep 'unsafe-inline': components use style attributes.
 */
export function buildCsp({ nonce, dev, supabaseUrl }: { nonce: string; dev: boolean; supabaseUrl?: string }): string {
  const supabase = supabaseUrl ? new URL(supabaseUrl) : null;
  const turnstile = "https://challenges.cloudflare.com";
  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    // React in dev rebuilds server error stacks with eval; production never evals
    "script-src": ["'self'", `'nonce-${nonce}'`, "'strict-dynamic'", ...(dev ? ["'unsafe-eval'"] : [])],
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "data:", "blob:", "https:"],
    "font-src": ["'self'", "data:"],
    "connect-src": [
      "'self'",
      ...(supabase ? [supabase.origin, `wss://${supabase.host}`] : []),
      turnstile,
      ...(dev ? ["ws:"] : []), // hot reload
    ],
    "frame-src": [turnstile],
    "form-action": ["'self'"],
    "frame-ancestors": ["'none'"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
  };
  const policy = Object.entries(directives).map(([name, values]) => `${name} ${values.join(" ")}`);
  if (!dev) policy.push("upgrade-insecure-requests");
  return policy.join("; ");
}

/** 128 random bits, base64: a nonce nobody can guess. */
export function createNonce(): string {
  return btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))));
}
