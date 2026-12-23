import {
  ANALYSIS_RECEIPT_CHAIN_VERSION,
  ANALYSIS_RECEIPT_FORMAT_VERSION,
  ANALYSIS_RECEIPT_SCHEMA_VERSION,
  ECONOMIC_LEGAL_DISCLAIMER,
  type EconomicEvidenceBundle,
  type EconomicEvidenceRecord,
  type ImmutableAnalysisReceipt,
} from '@gev/contracts';
import {
  countReceiptSignalStates,
  createStandardDictionaryRef,
  deriveClaimTraceLinks,
  extractSourceVintagesFromBundle,
  redactReceiptForAudit,
  resolveClaimToSource,
  validateClaimToSourceTrace,
} from '../src/index.js';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

const BASE_PROVENANCE = {
  schema_version: 1 as const,
  source: {
    provider_id: 'census-cbp-zbp',
    feed_id: 'cbp-2022',
    name: 'U.S. Census Bureau CBP',
    canonical_url: 'https://api.census.gov/data/2022/cbp',
  },
  retrieved_at: '2026-12-22T12:00:00.000Z',
  observation_period: {
    status: 'available' as const,
    start: '2022-01-01T00:00:00.000Z',
    end: '2022-12-31T23:59:59.000Z',
  },
  vintage: { status: 'available' as const, value: '2022 Annual CBP' },
  mode: 'seed' as const,
  source_mode: 'seed' as const,
  license: { id: 'us-government-public-domain', name: 'US Government Public Domain' },
  attribution: 'U.S. Census Bureau CBP',
  fixture_id: 'census-cbp-zbp-synthetic-v1',
  cache: null,
  freshness: { status: 'fresh' as const, age_seconds: 0, fresh_for_seconds: 86400 },
};

const GEO = {
  level: 'county' as const,
  county_fips: '48453',
  state_fips: '48',
  name: 'Travis County, TX',
};

describe('Task 13.2 Pure Evidence Receipt Builder & Claim Tracer', () => {
  it('PROPERTY TEST: derives non-coerced claims and deterministic source vintages across mixed statuses', () => {
    const statusArb = fc.constantFrom<
      'available' | 'suppressed' | 'unavailable' | 'not_applicable'
    >('available', 'suppressed', 'unavailable', 'not_applicable');

    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            status: statusArb,
            value: fc.double({ min: -1e6, max: 1e6, noNaN: true, noDefaultInfinity: true }),
            sourceId: fc.constantFrom('census-acs', 'census-cbp-zbp', 'bls-oews'),
          }),
          { minLength: 1, maxLength: 12 }
        ),
        (items) => {
          const records: EconomicEvidenceRecord[] = items.map((item, idx) => ({
            evidence_id: `ev-prop-${idx}`,
            source_id: item.sourceId,
            metric_id: `metric-${idx}`,
            variable_name: `VAR_${idx}`,
            label: `Metric ${idx}`,
            geography: GEO,
            estimate:
              item.status === 'available'
                ? {
                    status: 'available',
                    value: item.value,
                    margin_of_error: null,
                    confidence_level: null,
                    sample_size: null,
                    unit: 'count',
                  }
                : item.status === 'suppressed'
                  ? {
                      status: 'suppressed',
                      reason: 'disclosure_avoidance',
                      detail: 'Title 13 disclosure avoidance',
                    }
                  : item.status === 'unavailable'
                    ? { status: 'unavailable', reason: 'Survey cycle not published' }
                    : { status: 'not_applicable', reason: 'Not defined for geography' },
            provenance: {
              ...BASE_PROVENANCE,
              source: {
                ...BASE_PROVENANCE.source,
                provider_id: item.sourceId,
              },
            },
          }));

          const bundle: EconomicEvidenceBundle = {
            bundle_id: 'bundle-prop-test',
            tenant_id: 'tenant-prop',
            title: 'Property Bundle',
            target_geography: GEO,
            records,
            created_at: '2026-12-22T12:00:00.000Z',
            provenance: BASE_PROVENANCE,
          };

          const sources = extractSourceVintagesFromBundle(bundle);
          const claims = deriveClaimTraceLinks(bundle);
          const dictRefs = Array.from(new Set(items.map((i) => i.sourceId))).map((src) =>
            createStandardDictionaryRef(
              src,
              records.filter((r) => r.source_id === src).map((r) => r.variable_name)
            )
          );

          expect(sources.length).toBeGreaterThanOrEqual(1);
          expect(claims).toHaveLength(records.length);

          for (let i = 0; i < records.length; i++) {
            const rec = records[i]!;
            const claim = claims[i]!;
            expect(claim.estimate_status).toBe(rec.estimate.status);
            if (rec.estimate.status === 'available') {
              expect(claim.numeric_value).toBe(rec.estimate.value);
            } else {
              expect(claim.numeric_value).toBeUndefined();
              expect(claim.suppression_or_unavailable_reason).toBeTruthy();
            }
          }

          const traceValidation = validateClaimToSourceTrace(bundle, claims, dictRefs);
          expect(traceValidation.valid).toBe(true);
        }
      ),
      { numRuns: 50 }
    );
  });

  it('resolves claims to underlying evidence records, source vintages, and dictionary refs, and redacts audit output', () => {
    const bundle: EconomicEvidenceBundle = {
      bundle_id: 'bundle-trace-1',
      tenant_id: 'tenant-acme',
      title: 'Super Secret Expansion Plan for Acme Bakery',
      target_geography: GEO,
      created_at: '2026-12-22T12:00:00.000Z',
      provenance: BASE_PROVENANCE,
      records: [
        {
          evidence_id: 'ev-est-1',
          source_id: 'census-cbp-zbp',
          metric_id: 'establishment-count',
          variable_name: 'ESTAB',
          label: 'Establishments',
          geography: GEO,
          estimate: {
            status: 'available',
            value: 412,
            margin_of_error: null,
            confidence_level: null,
            sample_size: null,
            unit: 'establishments',
          },
          provenance: BASE_PROVENANCE,
        },
      ],
    };

    const sources = extractSourceVintagesFromBundle(bundle);
    const claims = deriveClaimTraceLinks(bundle);
    const dicts = [createStandardDictionaryRef('census-cbp-zbp', ['ESTAB'])];
    const counts = countReceiptSignalStates(bundle);

    const receipt: ImmutableAnalysisReceipt = {
      format_version: ANALYSIS_RECEIPT_FORMAT_VERSION,
      schema_version: ANALYSIS_RECEIPT_SCHEMA_VERSION,
      chain_version: ANALYSIS_RECEIPT_CHAIN_VERSION,
      receipt_id: 'rcpt-trace-1',
      tenant_id: 'tenant-acme',
      sequence: 1,
      analysis_kind: 'market_analysis',
      created_at: '2026-12-22T12:00:00.000Z',
      created_by: 'human:analyst',
      audit_intent_id: 'intent-trace-1',
      sources,
      variable_dictionaries: dicts,
      scoring_config: {
        config_id: 'market-v1',
        config_version: '1.0.0',
        algorithm: 'hhi-lq',
        parameters: { radius_m: 5000 },
      },
      code_revision: {
        package_version: '1.1.0',
        git_commit: '28aa2ca',
        schema_version: 8,
        runtime_mode: 'seed',
      },
      bundle,
      claims,
      ...counts,
      warnings: [],
      disclaimer: ECONOMIC_LEGAL_DISCLAIMER,
      bundle_sha256: '1'.repeat(64),
      payload_sha256: '2'.repeat(64),
      previous_chain_hash: '3'.repeat(64),
      chain_hash: '4'.repeat(64),
    };

    const resolved = resolveClaimToSource(receipt, claims[0]!.claim_id);
    expect(resolved).not.toBeNull();
    expect(resolved?.evidence_record.evidence_id).toBe('ev-est-1');
    expect(resolved?.source_vintage.vintage).toEqual(BASE_PROVENANCE.vintage);
    expect(resolved?.dictionary_ref?.dictionary_id).toBe('census-cbp-zbp-v1');
    expect(resolved?.audit_intent_id).toBe('intent-trace-1');
    expect(resolveClaimToSource(receipt, 'claim-missing')).toBeNull();

    const redacted = redactReceiptForAudit(receipt);
    const serialized = JSON.stringify(redacted);
    expect(serialized).not.toContain('Super Secret Expansion Plan');
    expect(serialized).not.toContain('Acme Bakery');
    expect(redacted.source_ids).toEqual(['census-cbp-zbp']);
  });
});
