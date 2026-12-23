import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  ANALYSIS_RECEIPT_LIMITS,
  type AnalysisReceiptCreateRequest,
  GEV_PRODUCTION_IDENTITY_PROFILE,
  type IdentityBearerVerifier,
  type ImmutableAnalysisReceipt,
} from '@gev/contracts';
import { FrozenClock } from '@gev/core';
import { createStandardDictionaryRef } from '@gev/economic';
import { GOVERNANCE_SCHEMA_VERSION, inspectAuditIntegrity } from '@gev/governance';
import { afterEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/index.js';

const tempDirs: string[] = [];

function tempDbPath(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gev-receipt-routes-'));
  tempDirs.push(dir);
  return path.join(dir, 'governance.sqlite');
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3, retryDelay: 25 });
  }
});

const BASE_IAT = Math.floor(Date.parse('2026-12-22T12:00:00.000Z') / 1000);

function createIdentityVerifier(): IdentityBearerVerifier {
  const tokens: Record<
    string,
    {
      principal: string;
      tenant_id: string;
      role: 'operator' | 'tenant_admin' | 'ai_copilot';
      actor: 'human' | 'ai';
      client_id: string;
    }
  > = {
    'tok-alpha-op': {
      principal: 'auth0|alpha-op',
      tenant_id: 'tenant-alpha',
      role: 'operator',
      actor: 'human',
      client_id: 'gev-web',
    },
    'tok-alpha-ai': {
      principal: 'auth0|alpha-ai',
      tenant_id: 'tenant-alpha',
      role: 'ai_copilot',
      actor: 'ai',
      client_id: 'tadpole-agent',
    },
    'tok-beta-op': {
      principal: 'auth0|beta-op',
      tenant_id: 'tenant-beta',
      role: 'operator',
      actor: 'human',
      client_id: 'gev-web',
    },
  };
  return {
    verify: async (request) => {
      const match = tokens[request.access_token];
      if (!match) return null;
      return {
        issuer: GEV_PRODUCTION_IDENTITY_PROFILE.issuer,
        audience: GEV_PRODUCTION_IDENTITY_PROFILE.rest_resource,
        resource: GEV_PRODUCTION_IDENTITY_PROFILE.rest_resource,
        issued_at_epoch_seconds: BASE_IAT - 30,
        not_before_epoch_seconds: BASE_IAT - 30,
        expires_at_epoch_seconds: BASE_IAT + 240,
        principal: match.principal,
        tenant_id: match.tenant_id,
        role: match.role,
        actor: match.actor,
        client_id: match.client_id,
        token_id: `id-${request.access_token}`,
        scopes: ['read.telemetry', 'read.audit'],
        session_id: `sess-${request.access_token}`,
      };
    },
  };
}

function makeHttpPayload(tenantId: string, receiptId: string): AnalysisReceiptCreateRequest {
  const provenance = {
    schema_version: 1 as const,
    source: {
      provider_id: 'census-acs',
      feed_id: 'acs-5yr-2023',
      name: 'U.S. Census Bureau ACS 5-Year',
      canonical_url: 'https://api.census.gov/data/2023/acs/acs5',
    },
    retrieved_at: '2026-12-22T12:00:00.000Z',
    observation_period: {
      status: 'available' as const,
      start: '2019-01-01T00:00:00.000Z',
      end: '2023-12-31T23:59:59.000Z',
    },
    vintage: { status: 'available' as const, value: '2019-2023 ACS 5-Year' },
    mode: 'seed' as const,
    source_mode: 'seed' as const,
    license: { id: 'us-government-public-domain', name: 'US Government Public Domain' },
    attribution: 'U.S. Census Bureau, ACS 5-Year Estimates',
    fixture_id: 'census-acs-synthetic-v1',
    cache: null,
    freshness: { status: 'fresh' as const, age_seconds: 0, fresh_for_seconds: 86400 },
  };
  const geo = {
    level: 'county' as const,
    county_fips: '48453',
    state_fips: '48',
    name: 'Travis County, TX',
  };

  return {
    receipt_id: receiptId,
    analysis_kind: 'market_analysis',
    context_id: 'ctx-austin-01',
    variable_dictionaries: [createStandardDictionaryRef('census-acs', ['B01003_001E'])],
    scoring_config: {
      config_id: 'market-score-v1',
      config_version: '1.0.0',
      algorithm: 'deterministic-hhi-lq-v1',
      parameters: { radius_m: 5000 },
    },
    code_revision: {
      package_version: '1.1.0',
      git_commit: '28aa2ca',
      schema_version: GOVERNANCE_SCHEMA_VERSION,
      runtime_mode: 'seed',
    },
    bundle: {
      bundle_id: `bundle-${receiptId}`,
      tenant_id: tenantId,
      title: 'Travis County Evidence',
      target_geography: geo,
      created_at: '2026-12-22T12:00:00.000Z',
      provenance,
      records: [
        {
          evidence_id: 'ev-pop-1',
          source_id: 'census-acs',
          metric_id: 'total-population',
          variable_name: 'B01003_001E',
          label: 'Total Population',
          geography: geo,
          estimate: {
            status: 'available',
            value: 1_290_188,
            margin_of_error: 0,
            confidence_level: 0.9,
            sample_size: null,
            unit: 'people',
          },
          provenance,
        },
        {
          evidence_id: 'ev-supp-2',
          source_id: 'census-acs',
          metric_id: 'suppressed-payroll',
          variable_name: 'PAYANN',
          label: 'Annual Payroll',
          geography: geo,
          estimate: {
            status: 'suppressed',
            reason: 'disclosure_avoidance',
            detail: 'Title 13 disclosure avoidance (D)',
          },
          provenance,
        },
      ],
    },
  };
}

describe('Task 13.2 Protected Evidence Receipt HTTP API (/api/economic/receipts)', () => {
  it('enforces auth, RBAC, immutability, tenant isolation, claim tracing, tamper 409, STASIS 423, and M1 audit chain', async () => {
    const dbPath = tempDbPath();
    const clock = new FrozenClock(Date.parse('2026-12-22T12:00:00.000Z'));
    let economicEnabled = true;

    const { app, governanceContext } = createApp({
      clock,
      governanceDbPath: dbPath,
      opsAuth: { requireAuth: true },
      identityBearerVerifier: createIdentityVerifier(),
      isProviderEnabled: (name) => (name === 'economic' ? economicEnabled : true),
    });

    try {
      const alphaOp = {
        Authorization: 'Bearer tok-alpha-op',
        'X-GEV-Tenant': 'tenant-alpha',
        'Content-Type': 'application/json',
      };
      const alphaAi = {
        Authorization: 'Bearer tok-alpha-ai',
        'X-GEV-Tenant': 'tenant-alpha',
        'Content-Type': 'application/json',
      };
      const betaOp = {
        Authorization: 'Bearer tok-beta-op',
        'X-GEV-Tenant': 'tenant-beta',
        'Content-Type': 'application/json',
      };

      // 1. Unauthenticated blocked 401
      const unauth = await app.request('/api/economic/receipts');
      expect(unauth.status).toBe(401);

      // 2. ai_copilot cannot create receipts (403)
      const aiCreate = await app.request('/api/economic/receipts', {
        method: 'POST',
        headers: alphaAi,
        body: JSON.stringify(makeHttpPayload('tenant-alpha', 'rcpt-ai-denied')),
      });
      expect(aiCreate.status).toBe(403);

      // 3. Oversized payload rejected 413
      const tooLarge = await app.request('/api/economic/receipts', {
        method: 'POST',
        headers: alphaOp,
        body: JSON.stringify({ pad: 'a'.repeat(ANALYSIS_RECEIPT_LIMITS.maxPayloadBytes + 128) }),
      });
      expect(tooLarge.status).toBe(413);

      // 4. Operator creates immutable receipt (201)
      const createRes = await app.request('/api/economic/receipts', {
        method: 'POST',
        headers: alphaOp,
        body: JSON.stringify(makeHttpPayload('tenant-alpha', 'rcpt-http-1')),
      });
      expect(createRes.status).toBe(201);
      expect(createRes.headers.get('Cache-Control')).toBe('no-store');
      const created = (await createRes.json()) as ImmutableAnalysisReceipt;
      expect(created.receipt_id).toBe('rcpt-http-1');
      expect(created.sequence).toBe(1);
      expect(created.suppressed_signal_count).toBe(1);
      expect(created.audit_intent_id).toBeTruthy();

      // 5. Duplicate receipt_id rejected 409 ALREADY_EXISTS
      const dupRes = await app.request('/api/economic/receipts', {
        method: 'POST',
        headers: alphaOp,
        body: JSON.stringify(makeHttpPayload('tenant-alpha', 'rcpt-http-1')),
      });
      expect(dupRes.status).toBe(409);

      // 6. PUT / PATCH / DELETE explicitly rejected 405 RECEIPT_IMMUTABLE
      for (const method of ['PUT', 'PATCH', 'DELETE'] as const) {
        const mutRes = await app.request('/api/economic/receipts/rcpt-http-1', {
          method,
          headers: alphaOp,
        });
        expect(mutRes.status).toBe(405);
        expect(((await mutRes.json()) as { code: string }).code).toBe('RECEIPT_IMMUTABLE');
      }

      // 7. Cross-tenant isolation (tenant-beta gets 404 on read/verify/trace and 403 on mismatched write)
      expect(
        (await app.request('/api/economic/receipts/rcpt-http-1', { headers: betaOp })).status
      ).toBe(404);
      expect(
        (await app.request('/api/economic/receipts/rcpt-http-1/verify', { headers: betaOp })).status
      ).toBe(404);
      const crossWrite = await app.request('/api/economic/receipts', {
        method: 'POST',
        headers: betaOp,
        body: JSON.stringify(makeHttpPayload('tenant-alpha', 'rcpt-cross-tenant')),
      });
      expect(crossWrite.status).toBe(403);

      // 8. List, verify, chain verify, and claim-to-source tracing succeed (including read-only ai_copilot)
      const listRes = await app.request('/api/economic/receipts', { headers: alphaAi });
      expect(listRes.status).toBe(200);
      expect(((await listRes.json()) as { receipts: unknown[] }).receipts).toHaveLength(1);

      const verifyRes = await app.request('/api/economic/receipts/rcpt-http-1/verify', {
        headers: alphaAi,
      });
      expect(verifyRes.status).toBe(200);
      expect(((await verifyRes.json()) as { valid: boolean }).valid).toBe(true);

      const chainRes = await app.request('/api/economic/receipts/chain/verify', {
        headers: alphaOp,
      });
      expect(chainRes.status).toBe(200);
      expect(((await chainRes.json()) as { status: string }).status).toBe('valid');

      const suppClaim = created.claims.find((c) => c.evidence_id === 'ev-supp-2')!;
      const traceRes = await app.request(
        `/api/economic/receipts/rcpt-http-1/claims/${suppClaim.claim_id}`,
        { headers: alphaAi }
      );
      expect(traceRes.status).toBe(200);
      const traced = (await traceRes.json()) as {
        claim: { estimate_status: string; numeric_value?: number };
        audit_intent_id: string;
      };
      expect(traced.claim.estimate_status).toBe('suppressed');
      expect(traced.claim.numeric_value).toBeUndefined();
      expect(traced.audit_intent_id).toBe(created.audit_intent_id);

      // 9. Kill-switch (503) & STASIS (423)
      economicEnabled = false;
      expect((await app.request('/api/economic/receipts', { headers: alphaOp })).status).toBe(503);
      economicEnabled = true;

      governanceContext.budgetGovernor.trip('BUDGET_BREACH', 'drill');
      expect((await app.request('/api/economic/receipts', { headers: alphaOp })).status).toBe(423);
      governanceContext.budgetGovernor.resume('human');

      // 10. Post-write DB tamper returns 409 on verify and chain/verify
      const tamperDb = new DatabaseSync(dbPath);
      try {
        tamperDb.exec('DROP TRIGGER governance_analysis_receipts_immutable_update;');
        tamperDb
          .prepare(
            "UPDATE governance_analysis_receipts SET chain_hash = ? WHERE receipt_id = 'rcpt-http-1'"
          )
          .run('0'.repeat(64));
      } finally {
        tamperDb.close();
      }
      expect(
        (await app.request('/api/economic/receipts/rcpt-http-1/verify', { headers: alphaOp }))
          .status
      ).toBe(409);
      expect(
        (await app.request('/api/economic/receipts/chain/verify', { headers: alphaOp })).status
      ).toBe(409);

      // 11. Independent M1 audit chain integrity verified
      expect(inspectAuditIntegrity({ dbPath, clock }).status).toBe('valid');
    } finally {
      governanceContext.close();
    }
  });
});
