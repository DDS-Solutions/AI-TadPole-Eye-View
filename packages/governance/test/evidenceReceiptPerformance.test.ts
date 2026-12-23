import type { AnalysisReceiptCreateRequest } from '@gev/contracts';
import { FrozenClock } from '@gev/core';
import { createStandardDictionaryRef } from '@gev/economic';
import { GOVERNANCE_SCHEMA_VERSION, createGovernanceRuntimeContext } from '../src/index.js';
import { describe, expect, it } from 'vitest';

function makeBenchRequest(id: string): AnalysisReceiptCreateRequest {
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
    receipt_id: id,
    analysis_kind: 'market_analysis',
    context_id: 'ctx-bench',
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
      bundle_id: `bundle-${id}`,
      tenant_id: 'tenant-bench',
      title: 'Benchmark Evidence Bundle',
      target_geography: geo,
      created_at: '2026-12-22T12:00:00.000Z',
      provenance,
      records: [
        {
          evidence_id: 'ev-pop',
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
          evidence_id: 'ev-suppressed',
          source_id: 'census-acs',
          metric_id: 'suppressed-metric',
          variable_name: 'B19013_001E',
          label: 'Suppressed Metric',
          geography: geo,
          estimate: {
            status: 'suppressed',
            reason: 'disclosure_avoidance',
            detail: 'Title 13 suppression',
          },
          provenance,
        },
      ],
    },
  };
}

describe('Task 13.2 Immutable Receipt Generation & Verification Performance', () => {
  it('meets performance threshold: receipt generation and verification < 10ms p95', () => {
    const clock = new FrozenClock(Date.parse('2026-12-22T12:00:00.000Z'));
    const runtime = createGovernanceRuntimeContext({ dbPath: ':memory:', clock });

    try {
      const store = runtime.evidenceReceiptStore;
      // Warmup JIT & SQLite prepared statements
      for (let i = 0; i < 10; i += 1) {
        const id = `warmup-rcpt-${i}`;
        const created = store.createReceipt('tenant-bench', makeBenchRequest(id), 'human');
        store.verifyReceipt('tenant-bench', id);
        store.traceClaim('tenant-bench', id, created.claims[0]!.claim_id);
      }

      const generateMs: number[] = [];
      const verifyMs: number[] = [];
      for (let i = 0; i < 60; i += 1) {
        const id = `bench-rcpt-${i}`;
        const t0 = performance.now();
        const created = store.createReceipt('tenant-bench', makeBenchRequest(id), 'human');
        generateMs.push(performance.now() - t0);

        const t1 = performance.now();
        const verified = store.verifyReceipt('tenant-bench', id);
        store.traceClaim('tenant-bench', id, created.claims[0]!.claim_id);
        verifyMs.push(performance.now() - t1);
        expect(verified.valid).toBe(true);
      }

      generateMs.sort((a, b) => a - b);
      verifyMs.sort((a, b) => a - b);
      const generateP95 = generateMs[Math.floor(generateMs.length * 0.95)] ?? 0;
      const verifyP95 = verifyMs[Math.floor(verifyMs.length * 0.95)] ?? 0;

      console.log(
        `[BENCHMARK] Task 13.2 Evidence Receipts (N=60): generate p95=${generateP95.toFixed(3)}ms, verify+trace p95=${verifyP95.toFixed(3)}ms`
      );
      expect(generateP95).toBeLessThan(10);
      expect(verifyP95).toBeLessThan(10);
    } finally {
      runtime.close();
    }
  });
});
