import type { EconomicGeography } from '@gev/contracts';
import { describe, expect, it } from 'vitest';
import { analyzeWorkforceContext } from '../src/index.js';

describe('Workforce Non-Coercion & Array PII Guard (C-02, M-02)', () => {
  const targetGeography: EconomicGeography = {
    level: 'cbsa',
    cbsa_code: '12420',
    name: 'Austin-Round Rock-Georgetown, TX',
  };

  const sampleProvenance = {
    schema_version: 1 as const,
    source: {
      provider_id: 'bls-oews',
      feed_id: 'oews-annual',
      name: 'BLS OEWS',
      canonical_url: 'https://www.bls.gov/oes/',
    },
    retrieved_at: '2026-09-24T12:00:00.000Z',
    observation_period: {
      status: 'available' as const,
      start: '2024-05-01T00:00:00.000Z',
      end: '2024-05-31T23:59:59.000Z',
    },
    vintage: { status: 'available' as const, value: 'May 2024' },
    mode: 'seed' as const,
    source_mode: 'seed' as const,
    license: { id: 'us-government-public-domain', name: 'Public Domain' },
    attribution: 'Bureau of Labor Statistics',
    fixture_id: 'bls-oews-synthetic-v1',
    cache: null,
    freshness: { status: 'fresh' as const, age_seconds: 0, fresh_for_seconds: 86400 },
  };

  it('C-02: emits unavailable/suppressed tiers and null numeric HHI/shares when employment is missing or suppressed', () => {
    const emptyResult = analyzeWorkforceContext(
      {
        target_geography: targetGeography,
        soc_code: '15-1252',
        oews_evidence: [],
        lau_evidence: [],
      },
      '2026-09-24T12:00:00.000Z'
    );
    expect(emptyResult.labor_market_concentration.hhi).toBeNull();
    expect(emptyResult.labor_market_concentration.top_share_pct).toBeNull();
    expect(emptyResult.labor_market_concentration.cr4_pct).toBeNull();
    expect(emptyResult.labor_market_concentration.tier).toBe('unavailable');
    expect(emptyResult.wage_differentials.dispersion_classification).toBe('unavailable');
    expect(emptyResult.occupational_specialization.tier).toBe('unavailable');

    const suppressedEmpResult = analyzeWorkforceContext(
      {
        target_geography: targetGeography,
        soc_code: '15-1252',
        oews_evidence: [
          {
            evidence_id: 'ev-oews-suppressed-emp',
            source_id: 'bls-oews',
            metric_id: 'total-employment',
            variable_name: 'TOT_EMP',
            label: 'Suppressed Employment',
            geography: targetGeography,
            estimate: {
              status: 'suppressed',
              reason: 'disclosure_avoidance',
              detail: 'Withheld for confidentiality',
            },
            provenance: sampleProvenance,
          },
        ],
        lau_evidence: [],
      },
      '2026-09-24T12:00:00.000Z'
    );
    expect(suppressedEmpResult.labor_market_concentration.hhi).toBeNull();
    expect(suppressedEmpResult.labor_market_concentration.tier).toBe('suppressed');
    expect(suppressedEmpResult.occupational_specialization.tier).toBe('suppressed');
  });

  it('M-02: rejects worker-level PII nested inside arrays', () => {
    expect(() =>
      analyzeWorkforceContext(
        {
          target_geography: targetGeography,
          soc_code: '15-1252',
          // @ts-expect-error array-nested PII injection
          extra_records: [{ employee_name: 'Bob Hidden' }],
        },
        '2026-09-24T12:00:00.000Z'
      )
    ).toThrow(/worker-level PII/i);
  });
});
