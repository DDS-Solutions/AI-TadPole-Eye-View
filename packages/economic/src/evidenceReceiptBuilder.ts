import {
  type ClaimTraceLink,
  ClaimTraceLinkSchema,
  type ClaimTraceResolution,
  ClaimTraceResolutionSchema,
  type EconomicEvidenceBundle,
  type EconomicEvidenceRecord,
  type ImmutableAnalysisReceipt,
  type SourceVintageRecord,
  SourceVintageRecordSchema,
  type VariableDictionaryVersionRef,
  VariableDictionaryVersionRefSchema,
} from '@gev/contracts';

const DICTIONARY_METADATA_BY_SOURCE: Record<
  string,
  { dictionary_id: string; version: string; schema_version: number }
> = {
  'census-acs': { dictionary_id: 'census-acs-v1', version: '1.0.0', schema_version: 1 },
  'census-cbp-zbp': { dictionary_id: 'census-cbp-zbp-v1', version: '1.0.0', schema_version: 1 },
  'bls-oews': { dictionary_id: 'bls-oews-v1', version: '1.0.0', schema_version: 1 },
  'bls-lau': { dictionary_id: 'bls-lau-v1', version: '1.0.0', schema_version: 1 },
  'fema-nri-nfhl': { dictionary_id: 'fema-nri-nfhl-v1', version: '1.0.0', schema_version: 1 },
  'usgs-3dep': { dictionary_id: 'usgs-3dep-v1', version: '1.0.0', schema_version: 1 },
  'epa-aqs': { dictionary_id: 'epa-aqs-v1', version: '1.0.0', schema_version: 1 },
  'dot-bts-access': { dictionary_id: 'dot-bts-access-v1', version: '1.0.0', schema_version: 1 },
  'osm-commercial': { dictionary_id: 'osm-commercial-v1', version: '1.0.0', schema_version: 1 },
};

/**
 * Deterministically builds a versioned variable dictionary reference for a known
 * economic source ID and list of referenced variable names. Pure, zero I/O.
 */
export function createStandardDictionaryRef(
  sourceId: string,
  variableIds: readonly string[]
): VariableDictionaryVersionRef {
  const uniqueVars = Array.from(new Set(variableIds)).sort();
  if (uniqueVars.length === 0) {
    throw new RangeError(`Dictionary reference for '${sourceId}' requires at least one variable`);
  }
  const meta = DICTIONARY_METADATA_BY_SOURCE[sourceId] ?? {
    dictionary_id: `${sourceId}-v1`,
    version: '1.0.0',
    schema_version: 1,
  };
  return VariableDictionaryVersionRefSchema.parse({
    dictionary_id: meta.dictionary_id,
    source_id: sourceId,
    version: meta.version,
    schema_version: meta.schema_version,
    variable_ids: uniqueVars,
  });
}

/**
 * Deterministically extracts sorted, deduplicated SourceVintageRecord entries from
 * every EconomicEvidenceRecord in the bundle so no source or vintage can be dropped.
 */
export function extractSourceVintagesFromBundle(
  bundle: EconomicEvidenceBundle
): SourceVintageRecord[] {
  const deduped = new Map<string, SourceVintageRecord>();

  for (const record of bundle.records) {
    const prov = record.provenance;
    const vintageKey =
      prov.vintage.status === 'available'
        ? `available:${prov.vintage.value}`
        : `unavailable:${prov.vintage.reason}`;
    const obsKey =
      prov.observation_period.status === 'available'
        ? `available:${prov.observation_period.start}..${prov.observation_period.end}`
        : `unavailable:${prov.observation_period.reason}`;
    const key = [
      record.source_id,
      prov.source.provider_id,
      prov.source.feed_id,
      prov.mode,
      prov.source_mode,
      vintageKey,
      obsKey,
      prov.fixture_id ?? '',
    ].join('|');

    if (!deduped.has(key)) {
      deduped.set(
        key,
        SourceVintageRecordSchema.parse({
          source_id: record.source_id,
          provider_id: prov.source.provider_id,
          feed_id: prov.source.feed_id,
          canonical_url: prov.source.canonical_url,
          mode: prov.mode,
          source_mode: prov.source_mode,
          vintage: prov.vintage,
          observation_period: prov.observation_period,
          license_id: prov.license.id,
          attribution: prov.attribution,
          fixture_id: prov.fixture_id,
          retrieved_at: prov.retrieved_at,
        })
      );
    }
  }

  return Array.from(deduped.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, value]) => value);
}

function buildClaimForRecord(record: EconomicEvidenceRecord, index: number): ClaimTraceLink {
  const vintage =
    record.provenance.vintage.status === 'available' ? record.provenance.vintage.value : null;
  const claimId = `claim-${index + 1}-${record.evidence_id}`.slice(0, 96);

  if (record.estimate.status === 'available') {
    return ClaimTraceLinkSchema.parse({
      claim_id: claimId,
      claim_text: `${record.label} (${record.variable_name}): ${record.estimate.value} ${record.estimate.unit}`,
      metric_id: record.metric_id,
      evidence_id: record.evidence_id,
      source_id: record.source_id,
      variable_name: record.variable_name,
      estimate_status: 'available',
      numeric_value: record.estimate.value,
      unit: record.estimate.unit,
      vintage,
      ...(record.disagreement ? { disagreement_severity: record.disagreement.severity } : {}),
    });
  }

  if (record.estimate.status === 'suppressed') {
    return ClaimTraceLinkSchema.parse({
      claim_id: claimId,
      claim_text: `${record.label} (${record.variable_name}): suppressed (${record.estimate.reason})`,
      metric_id: record.metric_id,
      evidence_id: record.evidence_id,
      source_id: record.source_id,
      variable_name: record.variable_name,
      estimate_status: 'suppressed',
      ...(record.estimate.unit ? { unit: record.estimate.unit } : {}),
      suppression_or_unavailable_reason: `${record.estimate.reason}: ${record.estimate.detail}`,
      vintage,
      ...(record.disagreement ? { disagreement_severity: record.disagreement.severity } : {}),
    });
  }

  const reason = record.estimate.reason;
  return ClaimTraceLinkSchema.parse({
    claim_id: claimId,
    claim_text: `${record.label} (${record.variable_name}): ${record.estimate.status} (${reason})`,
    metric_id: record.metric_id,
    evidence_id: record.evidence_id,
    source_id: record.source_id,
    variable_name: record.variable_name,
    estimate_status: record.estimate.status,
    suppression_or_unavailable_reason: reason,
    vintage,
    ...(record.disagreement ? { disagreement_severity: record.disagreement.severity } : {}),
  });
}

/**
 * Derives deterministic ClaimTraceLink records from an EconomicEvidenceBundle when
 * custom claims are not supplied, or validates caller-supplied claims against bundle records.
 * Strictly preserves suppressed/unavailable states with zero numeric coercion.
 */
export function deriveClaimTraceLinks(
  bundle: EconomicEvidenceBundle,
  customClaims?: readonly ClaimTraceLink[]
): ClaimTraceLink[] {
  if (!customClaims) {
    return bundle.records.map((record, index) => buildClaimForRecord(record, index));
  }
  return customClaims.map((claim) => ClaimTraceLinkSchema.parse(claim));
}

export interface ClaimTraceValidationResult {
  valid: boolean;
  errors: string[];
}

/**
 * Pure verification of claim-to-source traceability and non-coercion invariants.
 */
export function validateClaimToSourceTrace(
  bundle: EconomicEvidenceBundle,
  claims: readonly ClaimTraceLink[],
  dictionaries: readonly VariableDictionaryVersionRef[]
): ClaimTraceValidationResult {
  const errors: string[] = [];
  if (claims.length === 0) {
    errors.push('Receipt must contain at least one claim trace link');
    return { valid: false, errors };
  }
  if (dictionaries.length === 0) {
    errors.push('Receipt must record at least one variable dictionary version');
  }

  const recordsById = new Map(bundle.records.map((r) => [r.evidence_id, r]));
  const seenClaimIds = new Set<string>();

  for (const claim of claims) {
    if (seenClaimIds.has(claim.claim_id)) {
      errors.push(`Duplicate claim_id '${claim.claim_id}'`);
    }
    seenClaimIds.add(claim.claim_id);

    const record = recordsById.get(claim.evidence_id);
    if (!record) {
      errors.push(
        `Claim '${claim.claim_id}' references missing evidence_id '${claim.evidence_id}'`
      );
      continue;
    }
    if (record.source_id !== claim.source_id) {
      errors.push(
        `Claim '${claim.claim_id}' source_id '${claim.source_id}' mismatches evidence '${record.source_id}'`
      );
    }
    if (record.variable_name !== claim.variable_name) {
      errors.push(
        `Claim '${claim.claim_id}' variable_name '${claim.variable_name}' mismatches evidence '${record.variable_name}'`
      );
    }
    if (record.estimate.status !== claim.estimate_status) {
      errors.push(
        `Claim '${claim.claim_id}' status '${claim.estimate_status}' mismatches evidence '${record.estimate.status}'`
      );
    }
    if (record.estimate.status === 'available') {
      if (claim.numeric_value !== record.estimate.value) {
        errors.push(`Claim '${claim.claim_id}' numeric_value mismatches available evidence value`);
      }
    } else if (claim.numeric_value !== undefined) {
      errors.push(
        `Claim '${claim.claim_id}' illegally carries numeric_value for ${record.estimate.status} estimate`
      );
    }
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Counts disagreements, suppressed signals, and unavailable signals inside an evidence bundle.
 */
export function countReceiptSignalStates(bundle: EconomicEvidenceBundle): {
  disagreement_count: number;
  suppressed_signal_count: number;
  unavailable_signal_count: number;
} {
  let disagreementCount = 0;
  let suppressedCount = 0;
  let unavailableCount = 0;

  for (const record of bundle.records) {
    if (record.disagreement) {
      disagreementCount += 1;
    }
    if (record.estimate.status === 'suppressed') {
      suppressedCount += 1;
    } else if (record.estimate.status === 'unavailable') {
      unavailableCount += 1;
    }
  }

  return {
    disagreement_count: disagreementCount,
    suppressed_signal_count: suppressedCount,
    unavailable_signal_count: unavailableCount,
  };
}

/**
 * Resolves a claim_id inside a verified ImmutableAnalysisReceipt back to its exact
 * underlying EconomicEvidenceRecord, SourceVintageRecord, and VariableDictionaryVersionRef.
 */
export function resolveClaimToSource(
  receipt: ImmutableAnalysisReceipt,
  claimId: string
): ClaimTraceResolution | null {
  const claim = receipt.claims.find((c) => c.claim_id === claimId);
  if (!claim) {
    return null;
  }
  const evidenceRecord = receipt.bundle.records.find((r) => r.evidence_id === claim.evidence_id);
  if (!evidenceRecord) {
    return null;
  }
  const sourceVintage =
    receipt.sources.find(
      (s) =>
        s.source_id === evidenceRecord.source_id &&
        s.provider_id === evidenceRecord.provenance.source.provider_id &&
        s.feed_id === evidenceRecord.provenance.source.feed_id
    ) ?? receipt.sources.find((s) => s.source_id === evidenceRecord.source_id);

  if (!sourceVintage) {
    return null;
  }

  const dictionaryRef =
    receipt.variable_dictionaries.find(
      (d) => d.source_id === claim.source_id && d.variable_ids.includes(claim.variable_name)
    ) ??
    receipt.variable_dictionaries.find((d) => d.source_id === claim.source_id) ??
    null;

  return ClaimTraceResolutionSchema.parse({
    receipt_id: receipt.receipt_id,
    tenant_id: receipt.tenant_id,
    claim_id: claim.claim_id,
    claim,
    evidence_record: evidenceRecord,
    source_vintage: sourceVintage,
    dictionary_ref: dictionaryRef,
    receipt_chain_hash: receipt.chain_hash,
    audit_intent_id: receipt.audit_intent_id,
  });
}

/**
 * Produces a redacted M1 audit summary of an analysis receipt with zero sensitive
 * business parameters or raw private text.
 */
export function redactReceiptForAudit(
  receipt: Pick<
    ImmutableAnalysisReceipt,
    | 'receipt_id'
    | 'tenant_id'
    | 'sequence'
    | 'analysis_kind'
    | 'context_id'
    | 'sources'
    | 'claims'
    | 'disagreement_count'
    | 'suppressed_signal_count'
    | 'unavailable_signal_count'
    | 'bundle_sha256'
    | 'payload_sha256'
    | 'chain_hash'
  >
): Record<string, unknown> {
  return {
    receipt_id: receipt.receipt_id,
    tenant_id: receipt.tenant_id,
    sequence: receipt.sequence,
    analysis_kind: receipt.analysis_kind,
    ...(receipt.context_id ? { context_id: receipt.context_id } : {}),
    source_ids: Array.from(new Set(receipt.sources.map((s) => s.source_id))).sort(),
    claim_count: receipt.claims.length,
    disagreement_count: receipt.disagreement_count,
    suppressed_signal_count: receipt.suppressed_signal_count,
    unavailable_signal_count: receipt.unavailable_signal_count,
    bundle_sha256: receipt.bundle_sha256,
    payload_sha256: receipt.payload_sha256,
    chain_hash: receipt.chain_hash,
  };
}
