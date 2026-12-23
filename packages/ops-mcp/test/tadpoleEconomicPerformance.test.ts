import crypto from 'node:crypto';
import type { AnalysisReceiptCreateRequest } from '@gev/contracts';
import { FrozenClock } from '@gev/core';
import { createStandardDictionaryRef } from '@gev/economic';
import { GOVERNANCE_SCHEMA_VERSION, createGovernanceRuntimeContext } from '@gev/governance';
import { describe, expect, it } from 'vitest';
import { createOperatorContext } from '../src/context.js';
import { executeOperatorTool } from '../src/tools.js';

function makeBenchReceipt(tenantId: string, receiptId: string): AnalysisReceiptCreateRequest {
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
  const geo = { level: 'county' as const, county_fips: '48453', state_fips: '48' };

  return {
    receipt_id: receiptId,
    analysis_kind: 'market_analysis',
    context_id: 'ctx-bench-1',
    variable_dictionaries: [createStandardDictionaryRef('census-acs', ['B01003_001E'])],
    scoring_config: {
      config_id: 'market-v1',
      config_version: '1.0.0',
      algorithm: 'deterministic-hhi-lq-v1',
      parameters: { radius_m: 5000 },
    },
    code_revision: {
      package_version: '1.1.0',
      git_commit: 'c067d78',
      schema_version: GOVERNANCE_SCHEMA_VERSION,
      runtime_mode: 'seed',
    },
    bundle: {
      bundle_id: `bundle-${receiptId}`,
      tenant_id: tenantId,
      title: 'Benchmark Evidence',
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
      ],
    },
  };
}

describe('Task 13.3 Read-Only Tadpole Economic MCP Dispatch Performance', () => {
  it('meets isolated < 10ms p95 governed dispatch threshold across all 4 read-only tools', async () => {
    const clock = new FrozenClock(Date.parse('2026-12-22T12:00:00.000Z'));
    const governanceContext = createGovernanceRuntimeContext({
      dbPath: ':memory:',
      clock,
      credentialEncryptionKey: crypto.randomBytes(32),
    });
    const ctx = createOperatorContext({
      governanceContext,
      economicDailyReadQuota: 10_000,
    });

    try {
      governanceContext.businessContextStore.createContext(
        'tenant-bench',
        {
          context_id: 'ctx-bench-1',
          input: {
            business_name: 'Bench LLC',
            naics_code: '722515',
            industry_title: 'Beverage Bars',
            target_geography: { level: 'county', county_fips: '48453', state_fips: '48' },
          },
        },
        'human:bench'
      );
      const rcpt = governanceContext.evidenceReceiptStore.createReceipt(
        'tenant-bench',
        makeBenchReceipt('tenant-bench', 'rcpt-bench-1'),
        'human:bench'
      );
      const claimId = rcpt.claims[0]!.claim_id;
      const execCtx = { tenant_id: 'tenant-bench', capability_scopes: ['read.telemetry' as const] };

      // Warmup
      for (let i = 0; i < 10; i += 1) {
        await executeOperatorTool(ctx, 'list_business_contexts', {}, execCtx);
        await executeOperatorTool(ctx, 'list_evidence_receipts', {}, execCtx);
        await executeOperatorTool(
          ctx,
          'verify_evidence_receipt',
          { receipt_id: 'rcpt-bench-1' },
          execCtx
        );
        await executeOperatorTool(
          ctx,
          'trace_evidence_claim',
          { receipt_id: 'rcpt-bench-1', claim_id: claimId },
          execCtx
        );
      }

      const samplesMs: number[] = [];
      for (let i = 0; i < 60; i += 1) {
        const t0 = performance.now();
        const r1 = await executeOperatorTool(ctx, 'list_business_contexts', {}, execCtx);
        const r2 = await executeOperatorTool(ctx, 'list_evidence_receipts', {}, execCtx);
        const r3 = await executeOperatorTool(
          ctx,
          'verify_evidence_receipt',
          { receipt_id: 'rcpt-bench-1' },
          execCtx
        );
        const r4 = await executeOperatorTool(
          ctx,
          'trace_evidence_claim',
          { receipt_id: 'rcpt-bench-1', claim_id: claimId },
          execCtx
        );
        samplesMs.push((performance.now() - t0) / 4);
        expect(r1.success && r2.success && r3.success && r4.success).toBe(true);
      }
      samplesMs.sort((a, b) => a - b);
      const p95 = samplesMs[Math.floor(samplesMs.length * 0.95)] ?? 0;
      console.log(
        `[BENCHMARK] Task 13.3 Read-Only Tadpole Economic MCP Dispatch (N=60x4): p95=${p95.toFixed(3)}ms`
      );
      expect(p95).toBeLessThan(10);
    } finally {
      governanceContext.close();
    }
  });
});
