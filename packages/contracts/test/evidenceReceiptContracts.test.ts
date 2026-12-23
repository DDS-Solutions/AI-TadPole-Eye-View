import {
  ANALYSIS_RECEIPT_CHAIN_VERSION,
  ANALYSIS_RECEIPT_FORMAT_VERSION,
  ANALYSIS_RECEIPT_LIMITS,
  ANALYSIS_RECEIPT_SCHEMA_VERSION,
  ClaimTraceLinkSchema,
  ECONOMIC_LEGAL_DISCLAIMER,
  ImmutableAnalysisReceiptSchema,
  parseBoundedJsonPayload,
} from '../src/index.js';
import { describe, expect, it } from 'vitest';

const SAMPLE_PROVENANCE = {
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

const SAMPLE_GEO = {
  level: 'county' as const,
  county_fips: '48453',
  state_fips: '48',
  name: 'Travis County, TX',
};

const SAMPLE_BUNDLE = {
  bundle_id: 'bundle-market-01',
  tenant_id: 'tenant-alpha',
  title: 'Travis County Market Evidence',
  target_geography: SAMPLE_GEO,
  created_at: '2026-12-22T12:00:00.000Z',
  provenance: SAMPLE_PROVENANCE,
  records: [
    {
      evidence_id: 'ev-pop-1',
      source_id: 'census-acs',
      metric_id: 'total-population',
      variable_name: 'B01003_001E',
      label: 'Total Population',
      geography: SAMPLE_GEO,
      estimate: {
        status: 'available' as const,
        value: 1_290_188,
        margin_of_error: 0,
        confidence_level: 0.9,
        sample_size: null,
        unit: 'people',
      },
      provenance: SAMPLE_PROVENANCE,
    },
    {
      evidence_id: 'ev-payroll-2',
      source_id: 'census-cbp-zbp',
      metric_id: 'annual-payroll',
      variable_name: 'PAYANN',
      label: 'Annual Payroll',
      geography: SAMPLE_GEO,
      estimate: {
        status: 'suppressed' as const,
        reason: 'disclosure_avoidance' as const,
        detail: 'Census Title 13 disclosure avoidance (D)',
        unit: 'usd_thousands',
      },
      provenance: SAMPLE_PROVENANCE,
    },
  ],
};

function makeReceiptBase() {
  return {
    format_version: ANALYSIS_RECEIPT_FORMAT_VERSION,
    schema_version: ANALYSIS_RECEIPT_SCHEMA_VERSION,
    chain_version: ANALYSIS_RECEIPT_CHAIN_VERSION,
    receipt_id: 'rcpt-market-001',
    tenant_id: 'tenant-alpha',
    sequence: 1,
    analysis_kind: 'market_analysis' as const,
    created_at: '2026-12-22T12:00:00.000Z',
    created_by: 'human:analyst',
    audit_intent_id: 'intent-abc-123',
    sources: [
      {
        source_id: 'census-acs',
        provider_id: 'census-acs',
        feed_id: 'acs-5yr-2023',
        canonical_url: 'https://api.census.gov/data/2023/acs/acs5',
        mode: 'seed' as const,
        source_mode: 'seed' as const,
        vintage: SAMPLE_PROVENANCE.vintage,
        observation_period: SAMPLE_PROVENANCE.observation_period,
        license_id: 'us-government-public-domain',
        attribution: 'U.S. Census Bureau, ACS 5-Year Estimates',
        fixture_id: 'census-acs-synthetic-v1',
        retrieved_at: '2026-12-22T12:00:00.000Z',
      },
    ],
    variable_dictionaries: [
      {
        dictionary_id: 'census-acs-v1',
        source_id: 'census-acs',
        version: '1.0.0',
        schema_version: 1,
        variable_ids: ['B01003_001E'],
      },
    ],
    scoring_config: {
      config_id: 'market-score-v1',
      config_version: '1.0.0',
      algorithm: 'deterministic-hhi-lq-v1',
      parameters: { warning_threshold: 0.15, critical_threshold: 0.35 },
    },
    code_revision: {
      package_version: '1.1.0',
      git_commit: '28aa2ca',
      schema_version: 8,
      runtime_mode: 'seed' as const,
    },
    bundle: SAMPLE_BUNDLE,
    claims: [
      {
        claim_id: 'claim-1-ev-pop-1',
        claim_text: 'Total Population (B01003_001E): 1290188 people',
        metric_id: 'total-population',
        evidence_id: 'ev-pop-1',
        source_id: 'census-acs',
        variable_name: 'B01003_001E',
        estimate_status: 'available' as const,
        numeric_value: 1_290_188,
        unit: 'people',
        vintage: '2019-2023 ACS 5-Year',
      },
      {
        claim_id: 'claim-2-ev-payroll-2',
        claim_text: 'Annual Payroll (PAYANN): suppressed (disclosure_avoidance)',
        metric_id: 'annual-payroll',
        evidence_id: 'ev-payroll-2',
        source_id: 'census-cbp-zbp',
        variable_name: 'PAYANN',
        estimate_status: 'suppressed' as const,
        unit: 'usd_thousands',
        suppression_or_unavailable_reason: 'disclosure_avoidance: Census Title 13',
        vintage: '2019-2023 ACS 5-Year',
      },
    ],
    disagreement_count: 0,
    suppressed_signal_count: 1,
    unavailable_signal_count: 0,
    warnings: [],
    disclaimer: ECONOMIC_LEGAL_DISCLAIMER,
    bundle_sha256: 'a'.repeat(64),
    payload_sha256: 'b'.repeat(64),
    previous_chain_hash: 'c'.repeat(64),
    chain_hash: 'd'.repeat(64),
  };
}

describe('Task 13.2 Evidence Bundle & Analysis Receipt Contracts', () => {
  it('validates a compliant immutable receipt with available and suppressed claim links', () => {
    const parsed = ImmutableAnalysisReceiptSchema.parse(makeReceiptBase());
    expect(parsed.receipt_id).toBe('rcpt-market-001');
    expect(parsed.claims).toHaveLength(2);
    expect(parsed.claims[1]?.estimate_status).toBe('suppressed');
    expect(parsed.claims[1]?.numeric_value).toBeUndefined();
  });

  it('rejects numeric coercion (including zero) on suppressed or unavailable claims', () => {
    expect(() =>
      ClaimTraceLinkSchema.parse({
        claim_id: 'claim-bad-zero',
        claim_text: 'Coerced zero payroll',
        metric_id: 'annual-payroll',
        evidence_id: 'ev-payroll-2',
        source_id: 'census-cbp-zbp',
        variable_name: 'PAYANN',
        estimate_status: 'suppressed',
        numeric_value: 0,
        suppression_or_unavailable_reason: 'disclosure_avoidance',
        vintage: '2023',
      })
    ).toThrow(/never coerce or carry numeric_value/);

    expect(() =>
      ClaimTraceLinkSchema.parse({
        claim_id: 'claim-bad-unavail',
        claim_text: 'Unavailable without reason',
        metric_id: 'annual-payroll',
        evidence_id: 'ev-payroll-2',
        source_id: 'census-cbp-zbp',
        variable_name: 'PAYANN',
        estimate_status: 'unavailable',
        vintage: null,
      })
    ).toThrow(/must state an explicit reason/);
  });

  it('rejects claims referencing unknown evidence_id, mismatched tenant, or mismatched values', () => {
    const unknownEvidence = makeReceiptBase();
    unknownEvidence.claims[0]!.evidence_id = 'ev-does-not-exist';
    expect(() => ImmutableAnalysisReceiptSchema.parse(unknownEvidence)).toThrow(
      /unknown evidence_id/
    );

    const mismatchedValue = makeReceiptBase();
    mismatchedValue.claims[0]!.numeric_value = 999;
    expect(() => ImmutableAnalysisReceiptSchema.parse(mismatchedValue)).toThrow(
      /does not match underlying evidence estimate value/
    );

    const crossTenant = makeReceiptBase();
    crossTenant.bundle = { ...SAMPLE_BUNDLE, tenant_id: 'tenant-beta' };
    expect(() => ImmutableAnalysisReceiptSchema.parse(crossTenant)).toThrow(
      /bundle\.tenant_id must strictly match/
    );
  });

  it('rejects prototype keys and payloads exceeding the 256 KiB receipt cap', () => {
    expect(() =>
      parseBoundedJsonPayload(
        '{"__proto__":{"polluted":true}}',
        ANALYSIS_RECEIPT_LIMITS.maxPayloadBytes
      )
    ).toThrow(/Forbidden prototype key/);

    const oversized = JSON.stringify({
      pad: 'x'.repeat(ANALYSIS_RECEIPT_LIMITS.maxPayloadBytes + 64),
    });
    expect(() =>
      parseBoundedJsonPayload(oversized, ANALYSIS_RECEIPT_LIMITS.maxPayloadBytes)
    ).toThrow(/exceeds maximum bound/);
  });
});
