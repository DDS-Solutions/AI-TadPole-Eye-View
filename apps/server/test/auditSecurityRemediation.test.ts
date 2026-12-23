import {
  type AuthenticatedIdentityContext,
  GEV_PRODUCTION_IDENTITY_PROFILE,
  type IdentityBearerVerifier,
} from '@gev/contracts';
import { FrozenClock } from '@gev/core';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/index.js';
import { resolveCorsOrigin } from '../src/middleware/securityHeaders.js';
import { resolveSafeCctvContentType } from '../src/routes/cctv.js';
import { MAX_ROOMS_PER_TENANT, isAllowedWebSocketOrigin } from '../src/routes/collab.js';
import { resolveSafeRadioContentType } from '../src/routes/radio.js';

const TEST_EPOCH = 1_731_400_000_000;

function makeIdentity(tenantId: string, role: AuthenticatedIdentityContext['role'] = 'operator') {
  const nowSec = Math.floor(TEST_EPOCH / 1000);
  return {
    actor: 'human' as const,
    principal: `auth0|${tenantId}`,
    tenant_id: tenantId,
    role,
    client_id: 'gev-web',
    token_id: `tok-${tenantId}`,
    issuer: GEV_PRODUCTION_IDENTITY_PROFILE.issuer,
    audience: GEV_PRODUCTION_IDENTITY_PROFILE.rest_resource,
    resource: GEV_PRODUCTION_IDENTITY_PROFILE.rest_resource,
    scopes: ['read.telemetry', 'read.audit', 'write.scenes'] as const,
    issued_at_epoch_seconds: nowSec - 10,
    not_before_epoch_seconds: nowSec - 10,
    expires_at_epoch_seconds: nowSec + 290,
  };
}

function createVerifier(): IdentityBearerVerifier {
  return {
    verify: async ({ access_token }) => {
      if (access_token === 'token-alpha')
        return { ...makeIdentity('tenant-alpha'), scopes: ['read.telemetry', 'write.scenes'] };
      if (access_token === 'token-beta')
        return { ...makeIdentity('tenant-beta'), scopes: ['read.telemetry', 'write.scenes'] };
      return null;
    },
  };
}

describe('Pre-Task 13.4 Security & Governance Audit Remediation', () => {
  it('C-01: rejects cross-tenant spoofing and caps per-tenant collab rooms without exhausting other tenants', async () => {
    const clock = new FrozenClock(TEST_EPOCH);
    const context = createApp({ clock, identityBearerVerifier: createVerifier() });
    try {
      // Cross-tenant spoofing on /api/collab/join fails closed with 403
      const spoofed = await context.app.request('/api/collab/join', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer token-alpha',
          'X-GEV-Tenant': 'tenant-beta',
        },
        body: JSON.stringify({ roomId: 'room-secret', callsign: 'Attacker', role: 'viewer' }),
      });
      expect(spoofed.status).toBe(403);
      expect(spoofed.headers.get('Cache-Control')).toBe('no-store');
      expect(spoofed.headers.get('Vary')).toContain('X-GEV-Tenant');

      // Exhaust tenant-alpha room quota with active peers so eviction cannot recycle them
      for (let i = 0; i < MAX_ROOMS_PER_TENANT; i += 1) {
        const room = context.collabRoomManager.getOrCreateRoom(`alpha-room-${i}`, 'tenant-alpha');
        room.peers.set(`conn-${i}`, {
          connId: `conn-${i}`,
          clientId: `cli-${i}`,
          callsign: `Op-${i}`,
          role: 'operator',
          color: '#00f0ff',
        });
      }

      const overflowAlpha = await context.app.request('/api/collab/join', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer token-alpha',
        },
        body: JSON.stringify({ roomId: 'alpha-overflow', callsign: 'Op', role: 'operator' }),
      });
      expect(overflowAlpha.status).toBe(429);

      // Tenant Beta remains unaffected and can join its own room
      const betaJoin = await context.app.request('/api/collab/join', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer token-beta',
        },
        body: JSON.stringify({ roomId: 'beta-room-1', callsign: 'BetaOp', role: 'operator' }),
      });
      expect(betaJoin.status).toBe(200);
      expect(betaJoin.headers.get('Cache-Control')).toBe('no-store');
    } finally {
      context.auditSink.close();
    }
  });

  it('C-03: strictly allowlists safe CCTV and radio MIME types and rejects HTML/SVG XSS types', () => {
    expect(resolveSafeCctvContentType('image/jpeg; charset=binary')).toBe('image/jpeg');
    expect(resolveSafeCctvContentType('image/jpg')).toBe('image/jpeg');
    expect(resolveSafeCctvContentType('image/png')).toBe('image/png');
    expect(resolveSafeCctvContentType('image/webp')).toBe('image/webp');
    expect(resolveSafeCctvContentType('image/svg+xml')).toBeNull();
    expect(resolveSafeCctvContentType('text/html; charset=utf-8')).toBeNull();
    expect(resolveSafeCctvContentType('application/javascript')).toBeNull();

    expect(resolveSafeRadioContentType('audio/mpeg')).toBe('audio/mpeg');
    expect(resolveSafeRadioContentType('audio/aacp; charset=utf-8')).toBe('audio/aacp');
    expect(resolveSafeRadioContentType('application/ogg')).toBe('application/ogg');
    expect(resolveSafeRadioContentType('text/html')).toBeNull();
    expect(resolveSafeRadioContentType('image/svg+xml')).toBeNull();
  });

  it('H-01: CostGovernor fails closed on invalid tokens and cross-tenant spoofing even when requireAuth is false', async () => {
    const clock = new FrozenClock(TEST_EPOCH);
    const context = createApp({
      clock,
      identityBearerVerifier: createVerifier(),
      costGovernorOptions: { requireAuth: false },
    });
    try {
      const invalidTokenRes = await context.app.request('/api/flights', {
        headers: { Authorization: 'Bearer forged-token' },
      });
      expect(invalidTokenRes.status).toBe(401);
      expect((await invalidTokenRes.json()).code).toBe('INVALID_BEARER_TOKEN');

      const crossTenantRes = await context.app.request('/api/flights', {
        headers: {
          Authorization: 'Bearer token-alpha',
          'X-GEV-Tenant': 'tenant-beta',
        },
      });
      expect(crossTenantRes.status).toBe(403);
      expect((await crossTenantRes.json()).code).toBe('TENANT_ACCESS_DENIED');
    } finally {
      context.auditSink.close();
    }
  });

  it('H-04: POST /api/overpass does not serve stale cached responses across distinct POST bodies', async () => {
    const clock = new FrozenClock(TEST_EPOCH);
    const context = createApp({ clock });
    try {
      const res1 = await context.app.request('/api/overpass', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ql: 'node["amenity"="hospital"]; out;',
          bbox: { min_lat: 37.0, min_lon: -122.5, max_lat: 38.0, max_lon: -121.5 },
        }),
      });
      expect(res1.status).toBe(200);
      const data1 = (await res1.json()) as { elements: Array<{ lat: number; lon: number }> };

      // Second POST with completely different bounding box must NOT collide with first response
      const res2 = await context.app.request('/api/overpass', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ql: 'node["amenity"="hospital"]; out;',
          bbox: { min_lat: 40.0, min_lon: -74.5, max_lat: 41.0, max_lon: -73.5 },
        }),
      });
      expect(res2.status).toBe(200);
      const data2 = (await res2.json()) as { elements: Array<{ lat: number; lon: number }> };
      expect(data2.elements[0]?.lat).toBeCloseTo(40.05, 2);
      expect(data2.elements[0]?.lat).not.toBeCloseTo(data1.elements[0]?.lat ?? 0, 2);

      // Third POST with invalid oversized fallbackBbox must be rejected with 400, NOT cached 200
      const res3 = await context.app.request('/api/overpass', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ql: 'node["amenity"="hospital"]; out;',
          bbox: { min_lat: -90, min_lon: -180, max_lat: 90, max_lon: 180 },
        }),
      });
      expect(res3.status).toBe(400);
      expect((await res3.json()).code).toBe('OVERPASS_FAILED');
    } finally {
      context.auditSink.close();
    }
  });

  it('H-05: rejects oversized payloads and prototype-pollution keys via streaming bounded JSON reader', async () => {
    const context = createApp();
    try {
      const protoRes = await context.app.request('/api/economic/market/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{"__proto__":{"polluted":true},"target_geography":{"level":"county","county_fips":"48453"}}',
      });
      expect(protoRes.status).toBe(400);
      expect((await protoRes.json()).code).toBe('INVALID_INPUT');

      const hugeBody = JSON.stringify({ ql: 'a'.repeat(40_000) });
      const oversizedRes = await context.app.request('/api/overpass', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: hugeBody,
      });
      expect(oversizedRes.status).toBe(413);
      expect((await oversizedRes.json()).code).toBe('PAYLOAD_TOO_LARGE');
    } finally {
      context.auditSink.close();
    }
  });

  it('H-11: emits global security headers, private no-store headers, and fails closed on unset prod CORS/WS origins', async () => {
    const context = createApp();
    try {
      const health = await context.app.request('/api/health');
      expect(health.headers.get('X-Content-Type-Options')).toBe('nosniff');
      expect(health.headers.get('X-Frame-Options')).toBe('DENY');
      expect(health.headers.get('Referrer-Policy')).toBe('no-referrer');

      const opsRes = await context.app.request('/ops/audit');
      expect(opsRes.headers.get('Cache-Control')).toBe('no-store');
      expect(opsRes.headers.get('Vary')).toContain('Authorization');
      expect(opsRes.headers.get('Vary')).toContain('X-GEV-Tenant');

      expect(resolveCorsOrigin({ NODE_ENV: 'production' })).toBe('');
      expect(
        resolveCorsOrigin({ NODE_ENV: 'production', GEV_CORS_ORIGIN: 'https://app.gev.example' })
      ).toBe('https://app.gev.example');
      expect(resolveCorsOrigin({ NODE_ENV: 'development' })).toBe('http://localhost:5173');

      expect(isAllowedWebSocketOrigin('http://localhost:5173', '', { allowLocalhost: false })).toBe(
        false
      );
      expect(
        isAllowedWebSocketOrigin('https://app.gev.example', 'https://app.gev.example', {
          allowLocalhost: false,
        })
      ).toBe(true);
    } finally {
      context.auditSink.close();
    }
  });
});
