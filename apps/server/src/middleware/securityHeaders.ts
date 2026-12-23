import type { Context, MiddlewareHandler, Next } from 'hono';

const PRIVATE_CACHE_PREFIXES = [
  '/ops/',
  '/api/voice/',
  '/api/collab/',
  '/api/economic/',
  '/api/telemetry/',
] as const;

function isPrivateSensitivePath(pathname: string): boolean {
  if (pathname === '/ops' || pathname === '/api/voice' || pathname === '/api/collab') {
    return true;
  }
  return PRIVATE_CACHE_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

/**
 * Resolves the browser CORS origin. Fails closed (empty string) in production
 * whenever GEV_CORS_ORIGIN is not explicitly configured.
 */
export function resolveCorsOrigin(env: NodeJS.ProcessEnv = process.env): string {
  const configured = env.GEV_CORS_ORIGIN?.trim();
  if (configured) return configured;
  return env.NODE_ENV === 'production' ? '' : 'http://localhost:5173';
}

/**
 * Applies baseline defensive HTTP security headers to all server responses,
 * plus Cache-Control: no-store and Vary: Authorization, X-GEV-Tenant on
 * privileged/tenant-scoped paths (including error responses).
 */
export function createSecurityHeadersMiddleware(): MiddlewareHandler {
  return async (c: Context, next: Next) => {
    await next();

    if (!c.res.headers.has('X-Content-Type-Options')) {
      c.res.headers.set('X-Content-Type-Options', 'nosniff');
    }
    if (!c.res.headers.has('X-Frame-Options')) {
      c.res.headers.set('X-Frame-Options', 'DENY');
    }
    if (!c.res.headers.has('Referrer-Policy')) {
      c.res.headers.set('Referrer-Policy', 'no-referrer');
    }

    if (isPrivateSensitivePath(c.req.path)) {
      c.res.headers.set('Cache-Control', 'no-store');
      const existingVary = c.res.headers.get('Vary');
      if (!existingVary) {
        c.res.headers.set('Vary', 'Authorization, X-GEV-Tenant');
      } else {
        const parts = existingVary
          .split(',')
          .map((part) => part.trim())
          .filter(Boolean);
        const lower = new Set(parts.map((part) => part.toLowerCase()));
        if (!lower.has('authorization')) parts.push('Authorization');
        if (!lower.has('x-gev-tenant')) parts.push('X-GEV-Tenant');
        c.res.headers.set('Vary', parts.join(', '));
      }
    }
  };
}
