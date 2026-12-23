import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { AnalysisReceiptCreateRequest } from '@gev/contracts';
import { FrozenClock } from '@gev/core';
import { createStandardDictionaryRef } from '@gev/economic';
import {
  EvidenceReceiptStoreError,
  GOVERNANCE_SCHEMA_VERSION,
  createGovernanceRuntimeContext,
  inspectAuditIntegrity,
} from '../src/index.js';
import { afterEach, describe, expect, it } from 'vitest';

const tempDirs: string[] = [];

function createTempDbPath(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gev-receipt-store-'));
  tempDirs.push(dir);
  return path.join(dir, 'governance.sqlite');
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3, retryDelay: 25 });
  }
});

function makeRequest(tenantId: string, receiptId?: string): AnalysisReceiptCreateRequest {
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
    ...(receiptId ? { receipt_id: receiptId } : {}),
    analysis_kind: 'market_analysis',
    context_id: 'ctx-austin-cafe',
    variable_dictionaries: [
      createStandardDictionaryRef('census-acs', ['B01003_001E']),
      createStandardDictionaryRef('census-cbp-zbp', ['PAYANN']),
    ],
    scoring_config: {
      config_id: 'market-composite-v1',
      config_version: '1.0.0',
      algorithm: 'deterministic-hhi-lq-v1',
      parameters: { radius_meters: 5000, min_establishments: 3 },
      thresholds: { disagreement_warning: 0.15, disagreement_critical: 0.35 },
    },
    code_revision: {
      package_version: '1.1.0',
      git_commit: '28aa2ca',
      schema_version: GOVERNANCE_SCHEMA_VERSION,
      runtime_mode: 'seed',
    },
    bundle: {
      bundle_id: `bundle-${receiptId ?? 'auto'}`,
      tenant_id: tenantId,
      title: 'Travis County Market Analysis Evidence',
      target_geography: geo,
      created_at: '2026-12-22T12:00:00.000Z',
      provenance,
      records: [
        {
          evidence_id: 'ev-acs-pop',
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
          evidence_id: 'ev-cbp-payroll',
          source_id: 'census-cbp-zbp',
          metric_id: 'annual-payroll',
          variable_name: 'PAYANN',
          label: 'Annual Payroll',
          geography: geo,
          estimate: {
            status: 'suppressed',
            reason: 'disclosure_avoidance',
            detail: 'Title 13 disclosure avoidance (D)',
            unit: 'usd_thousands',
          },
          provenance: {
            ...provenance,
            source: {
              ...provenance.source,
              provider_id: 'census-cbp-zbp',
              feed_id: 'cbp-2022',
            },
            vintage: { status: 'available', value: '2022 Annual CBP' },
            fixture_id: 'census-cbp-zbp-synthetic-v1',
          },
        },
      ],
    },
  };
}

describe('Task 13.2 Immutable Evidence Bundle & Analysis Receipt Store (Schema v8)', () => {
  it('persists chained immutable receipts, enforces tenant isolation, traces claims, and rejects overwrite/SQL mutation', () => {
    const dbPath = createTempDbPath();
    const clock = new FrozenClock(Date.parse('2026-12-22T12:00:00.000Z'));
    const runtime = createGovernanceRuntimeContext({ dbPath, clock });

    try {
      expect(GOVERNANCE_SCHEMA_VERSION).toBe(8);
      expect(runtime.authority().schema_version).toBe(8);

      const store = runtime.evidenceReceiptStore;
      const r1 = store.createReceipt(
        'tenant-alpha',
        makeRequest('tenant-alpha', 'rcpt-alpha-1'),
        'human:lead'
      );
      clock.setTime(clock.now() + 5_000);
      const r2 = store.createReceipt(
        'tenant-alpha',
        makeRequest('tenant-alpha', 'rcpt-alpha-2'),
        'human:lead'
      );
      const b1 = store.createReceipt(
        'tenant-beta',
        makeRequest('tenant-beta', 'rcpt-beta-1'),
        'human:other'
      );

      expect(r1.sequence).toBe(1);
      expect(r2.sequence).toBe(2);
      expect(r2.previous_chain_hash).toBe(r1.chain_hash);
      expect(b1.sequence).toBe(1);
      expect(r1.suppressed_signal_count).toBe(1);
      expect(r1.sources).toHaveLength(2);
      expect(r1.audit_intent_id).toBeTruthy();

      // Reject duplicate receipt_id (never overwrite)
      expect(() =>
        store.createReceipt('tenant-alpha', makeRequest('tenant-alpha', 'rcpt-alpha-1'), 'human')
      ).toThrowError(EvidenceReceiptStoreError);

      // Reject cross-tenant bundle write
      expect(() =>
        store.createReceipt('tenant-alpha', makeRequest('tenant-beta', 'rcpt-cross'), 'human')
      ).toThrow(/does not match authorized tenant/);

      // Enforce strict cross-tenant read/verify/trace isolation
      expect(() => store.getReceipt('tenant-beta', 'rcpt-alpha-1')).toThrow(/not found/);
      expect(() => store.verifyReceipt('tenant-beta', 'rcpt-alpha-1')).toThrow(/not found/);
      expect(store.listReceipts('tenant-beta')).toHaveLength(1);
      expect(store.listReceipts('tenant-alpha')).toHaveLength(2);

      // Verify individual receipt & tenant chain
      const v2 = store.verifyReceipt('tenant-alpha', 'rcpt-alpha-2');
      expect(v2.valid).toBe(true);
      expect(v2.audit_intent_linked).toBe(true);
      expect(v2.claim_trace_valid).toBe(true);

      const chainAlpha = store.verifyTenantChain('tenant-alpha');
      expect(chainAlpha.status).toBe('valid');
      expect(chainAlpha.verified_count).toBe(2);
      expect(chainAlpha.head_chain_hash).toBe(r2.chain_hash);

      // Claim-to-source tracing for both available and suppressed claims
      const popClaim = r1.claims.find((c) => c.evidence_id === 'ev-acs-pop')!;
      const payrollClaim = r1.claims.find((c) => c.evidence_id === 'ev-cbp-payroll')!;
      const tracedPop = store.traceClaim('tenant-alpha', r1.receipt_id, popClaim.claim_id);
      expect(tracedPop.evidence_record.estimate.status).toBe('available');
      expect(tracedPop.dictionary_ref?.dictionary_id).toBe('census-acs-v1');
      expect(tracedPop.audit_intent_id).toBe(r1.audit_intent_id);

      const tracedPayroll = store.traceClaim('tenant-alpha', r1.receipt_id, payrollClaim.claim_id);
      expect(tracedPayroll.claim.estimate_status).toBe('suppressed');
      expect(tracedPayroll.claim.numeric_value).toBeUndefined();
      expect(tracedPayroll.source_vintage.vintage).toEqual({
        status: 'available',
        value: '2022 Annual CBP',
      });

      // SQLite engine triggers block UPDATE and DELETE directly
      const rawDb = new DatabaseSync(dbPath);
      try {
        expect(() =>
          rawDb
            .prepare(
              "UPDATE governance_analysis_receipts SET warnings_json = '[\"tampered\"]' WHERE receipt_id = 'rcpt-alpha-1'"
            )
            .run()
        ).toThrow(/analysis receipts are immutable/);

        expect(() =>
          rawDb
            .prepare("DELETE FROM governance_analysis_receipts WHERE receipt_id = 'rcpt-alpha-1'")
            .run()
        ).toThrow(/analysis receipts are immutable/);
      } finally {
        rawDb.close();
      }

      // Independent M1 audit hash chain stays valid
      const auditIntegrity = inspectAuditIntegrity({ dbPath, clock });
      expect(auditIntegrity.status).toBe('valid');
    } finally {
      runtime.close();
    }
  });

  it('fails closed on post-write SQLite tampering (bundle mutation & broken chain link)', () => {
    const dbPath = createTempDbPath();
    const clock = new FrozenClock(Date.parse('2026-12-22T12:00:00.000Z'));
    const runtime = createGovernanceRuntimeContext({ dbPath, clock });

    try {
      const store = runtime.evidenceReceiptStore;
      store.createReceipt('tenant-alpha', makeRequest('tenant-alpha', 'rcpt-t1'), 'human:lead');
      store.createReceipt('tenant-alpha', makeRequest('tenant-alpha', 'rcpt-t2'), 'human:lead');

      // Simulate adversarial SQLite tampering after dropping immutability trigger
      const tamperDb = new DatabaseSync(dbPath);
      try {
        tamperDb.exec('DROP TRIGGER governance_analysis_receipts_immutable_update;');
        const row = tamperDb
          .prepare(
            "SELECT bundle_json FROM governance_analysis_receipts WHERE receipt_id = 'rcpt-t1'"
          )
          .get() as { bundle_json: string };
        const mutated = row.bundle_json.replace('1290188', '9999999');
        tamperDb
          .prepare(
            "UPDATE governance_analysis_receipts SET bundle_json = ? WHERE receipt_id = 'rcpt-t1'"
          )
          .run(mutated);
      } finally {
        tamperDb.close();
      }

      const verifySingle = store.verifyReceipt('tenant-alpha', 'rcpt-t1');
      expect(verifySingle.valid).toBe(false);
      expect(verifySingle.bundle_sha256_valid).toBe(false);
      expect(verifySingle.failure_codes).toContain('BUNDLE_HASH_MISMATCH');

      const verifyChain = store.verifyTenantChain('tenant-alpha');
      expect(verifyChain.status).toBe('invalid');
      expect(verifyChain.failure_code).toBe('BUNDLE_HASH_MISMATCH');
      expect(verifyChain.failure_sequence).toBe(1);
      expect(verifyChain.failure_receipt_id).toBe('rcpt-t1');

      // getReceipt and traceClaim fail closed on tampered rows
      expect(() => store.getReceipt('tenant-alpha', 'rcpt-t1')).toThrow(/failed integrity/);
    } finally {
      runtime.close();
    }
  });

  it('M-03: standalone receipt store without auditSink still verifies audit_events linkage', () => {
    const dbPath = createTempDbPath();
    const clock = new FrozenClock(Date.parse('2026-12-22T12:00:00.000Z'));
    const runtime = createGovernanceRuntimeContext({ dbPath, clock });
    try {
      const r1 = runtime.evidenceReceiptStore.createReceipt(
        'tenant-alpha',
        makeRequest('tenant-alpha', 'rcpt-audit-check'),
        'human:lead'
      );

      // Delete the linked audit_intent row directly after dropping audit immutability trigger
      const tamperDb = new DatabaseSync(dbPath);
      try {
        tamperDb.exec(
          'PRAGMA foreign_keys = OFF; DROP TRIGGER governance_audit_events_delete_guard;'
        );
        tamperDb.prepare('DELETE FROM audit_events WHERE id = ?').run(r1.audit_intent_id);
      } finally {
        tamperDb.close();
      }

      // Open a standalone SqliteEvidenceReceiptStore WITHOUT auditSink
      const verifyDb = new DatabaseSync(dbPath);
      try {
        const standalone = new (
          runtime.evidenceReceiptStore.constructor as new (
            db: DatabaseSync,
            clk: FrozenClock
          ) => typeof runtime.evidenceReceiptStore
        )(verifyDb, clock);
        const verification = standalone.verifyReceipt('tenant-alpha', 'rcpt-audit-check');
        expect(verification.valid).toBe(false);
        expect(verification.audit_intent_linked).toBe(false);
        expect(verification.failure_codes).toContain('AUDIT_INTENT_UNLINKED');

        const chain = standalone.verifyTenantChain('tenant-alpha');
        expect(chain.status).toBe('invalid');
        expect(chain.failure_code).toBe('AUDIT_INTENT_UNLINKED');
      } finally {
        verifyDb.close();
      }
    } finally {
      runtime.close();
    }
  });
});
