import { BUSINESS_CONTEXT_LIMITS, parseBoundedJsonPayload } from '@gev/contracts';
import type { Context } from 'hono';

export interface BoundedJsonBodyOptions {
  maxBytes?: number;
  setPrivateHeaders?: boolean;
}

export type BoundedJsonBodyResult = { ok: true; data: unknown } | { ok: false; response: Response };

function applyPrivateHeaders(context: Context): void {
  context.header('Cache-Control', 'no-store');
  context.header('Vary', 'Authorization, X-GEV-Tenant');
}

/**
 * Streams and bounds a JSON HTTP request body before UTF-8 decoding and JSON.parse,
 * rejecting oversized payloads (413), malformed Content-Length headers (400),
 * excessive nesting depth (400), and prototype-pollution keys (400).
 */
export async function readBoundedJsonBody(
  context: Context,
  options: BoundedJsonBodyOptions = {}
): Promise<BoundedJsonBodyResult> {
  const maxBytes = options.maxBytes ?? BUSINESS_CONTEXT_LIMITS.maxPayloadBytes;
  const setHeaders = options.setPrivateHeaders ?? false;

  const fail = (status: 400 | 413, code: 'INVALID_INPUT' | 'PAYLOAD_TOO_LARGE', error: string) => {
    if (setHeaders) applyPrivateHeaders(context);
    return {
      ok: false as const,
      response: context.json({ error, code }, status),
    };
  };

  const declaredLength = context.req.header('content-length');
  if (declaredLength !== undefined) {
    if (!/^\d+$/.test(declaredLength.trim())) {
      return fail(400, 'INVALID_INPUT', 'Invalid Content-Length header');
    }
    const declaredBytes = Number(declaredLength.trim());
    if (!Number.isSafeInteger(declaredBytes)) {
      return fail(400, 'INVALID_INPUT', 'Invalid Content-Length header');
    }
    if (declaredBytes > maxBytes) {
      return fail(
        413,
        'PAYLOAD_TOO_LARGE',
        `Payload size (${declaredBytes} bytes) exceeds ${maxBytes} byte limit`
      );
    }
  }

  let rawText: string;
  const rawBody = context.req.raw.body;
  if (rawBody === null) {
    rawText = '';
  } else {
    const reader = rawBody.getReader();
    const chunks: Uint8Array[] = [];
    let totalBytes = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (!value) continue;
        totalBytes += value.byteLength;
        if (totalBytes > maxBytes) {
          await reader.cancel('Payload size limit exceeded').catch(() => undefined);
          return fail(
            413,
            'PAYLOAD_TOO_LARGE',
            `Payload size (${totalBytes} bytes) exceeds ${maxBytes} byte limit`
          );
        }
        chunks.push(value);
      }
    } catch {
      return fail(400, 'INVALID_INPUT', 'Failed to read JSON request body');
    } finally {
      reader.releaseLock();
    }

    const combined = new Uint8Array(totalBytes);
    let offset = 0;
    for (const chunk of chunks) {
      combined.set(chunk, offset);
      offset += chunk.byteLength;
    }
    rawText = new TextDecoder('utf-8', { fatal: false }).decode(combined);
  }

  try {
    return { ok: true, data: parseBoundedJsonPayload(rawText, maxBytes) };
  } catch (err) {
    return fail(
      400,
      'INVALID_INPUT',
      err instanceof Error ? err.message : 'Invalid JSON request payload'
    );
  }
}
