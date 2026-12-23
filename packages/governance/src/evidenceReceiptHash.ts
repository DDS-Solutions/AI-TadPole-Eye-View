import crypto from 'node:crypto';
import {
  ANALYSIS_RECEIPT_CHAIN_VERSION,
  ANALYSIS_RECEIPT_FORMAT_VERSION,
  ANALYSIS_RECEIPT_SCHEMA_VERSION,
  type AnalysisReceiptVerificationResult,
  AnalysisReceiptVerificationResultSchema,
  ECONOMIC_LEGAL_DISCLAIMER,
  type EconomicEvidenceBundle,
  type ImmutableAnalysisReceipt,
  ImmutableAnalysisReceiptSchema,
  type ReceiptVerificationFailureCode,
} from '@gev/contracts';
import { validateClaimToSourceTrace } from '@gev/economic';
import { type CanonicalJson, canonicalizeJson } from './canonicalJson.js';

export function computeReceiptGenesisHash(tenantId: string): string {
  return crypto
    .createHash('sha256')
    .update(`${ANALYSIS_RECEIPT_CHAIN_VERSION}:genesis:${tenantId}`, 'utf8')
    .digest('hex');
}

export function computeBundleSha256(bundle: EconomicEvidenceBundle): string {
  const canonical = canonicalizeJson(bundle as unknown as CanonicalJson);
  return crypto.createHash('sha256').update(canonical, 'utf8').digest('hex');
}

export interface ReceiptPayloadHashInput {
  receipt_id: string;
  tenant_id: string;
  sequence: number;
  analysis_kind: ImmutableAnalysisReceipt['analysis_kind'];
  context_id?: string;
  created_at: string;
  created_by: string;
  audit_intent_id: string;
  sources: ImmutableAnalysisReceipt['sources'];
  variable_dictionaries: ImmutableAnalysisReceipt['variable_dictionaries'];
  scoring_config: ImmutableAnalysisReceipt['scoring_config'];
  code_revision: ImmutableAnalysisReceipt['code_revision'];
  bundle_sha256: string;
  claims: ImmutableAnalysisReceipt['claims'];
  disagreement_count: number;
  suppressed_signal_count: number;
  unavailable_signal_count: number;
  warnings: ImmutableAnalysisReceipt['warnings'];
}

export function computeReceiptPayloadSha256(input: ReceiptPayloadHashInput): string {
  const canonical = canonicalizeJson({
    format_version: ANALYSIS_RECEIPT_FORMAT_VERSION,
    schema_version: ANALYSIS_RECEIPT_SCHEMA_VERSION,
    receipt_id: input.receipt_id,
    tenant_id: input.tenant_id,
    sequence: input.sequence,
    analysis_kind: input.analysis_kind,
    context_id: input.context_id ?? null,
    created_at: input.created_at,
    created_by: input.created_by,
    audit_intent_id: input.audit_intent_id,
    sources: input.sources,
    variable_dictionaries: input.variable_dictionaries,
    scoring_config: input.scoring_config,
    code_revision: input.code_revision,
    bundle_sha256: input.bundle_sha256,
    claims: input.claims,
    disagreement_count: input.disagreement_count,
    suppressed_signal_count: input.suppressed_signal_count,
    unavailable_signal_count: input.unavailable_signal_count,
    warnings: input.warnings,
    disclaimer: ECONOMIC_LEGAL_DISCLAIMER,
  } as unknown as CanonicalJson);
  return crypto.createHash('sha256').update(canonical, 'utf8').digest('hex');
}

export function computeReceiptChainHash(
  tenantId: string,
  sequence: number,
  previousChainHash: string,
  payloadSha256: string
): string {
  const canonical = canonicalizeJson({
    chain_version: ANALYSIS_RECEIPT_CHAIN_VERSION,
    tenant_id: tenantId,
    sequence,
    previous_chain_hash: previousChainHash,
    payload_sha256: payloadSha256,
  });
  return crypto.createHash('sha256').update(canonical, 'utf8').digest('hex');
}

export function verifyReceiptIntegrity(params: {
  receipt: ImmutableAnalysisReceipt;
  expectedPreviousChainHash: string;
  auditIntentLinked: boolean;
  verifiedAt: string;
}): AnalysisReceiptVerificationResult {
  const { receipt, expectedPreviousChainHash, auditIntentLinked, verifiedAt } = params;
  const failures: ReceiptVerificationFailureCode[] = [];

  const recomputedBundleHash = computeBundleSha256(receipt.bundle);
  const bundleValid = recomputedBundleHash === receipt.bundle_sha256;
  if (!bundleValid) {
    failures.push('BUNDLE_HASH_MISMATCH');
  }

  const recomputedPayloadHash = computeReceiptPayloadSha256({
    receipt_id: receipt.receipt_id,
    tenant_id: receipt.tenant_id,
    sequence: receipt.sequence,
    analysis_kind: receipt.analysis_kind,
    context_id: receipt.context_id,
    created_at: receipt.created_at,
    created_by: receipt.created_by,
    audit_intent_id: receipt.audit_intent_id,
    sources: receipt.sources,
    variable_dictionaries: receipt.variable_dictionaries,
    scoring_config: receipt.scoring_config,
    code_revision: receipt.code_revision,
    bundle_sha256: receipt.bundle_sha256,
    claims: receipt.claims,
    disagreement_count: receipt.disagreement_count,
    suppressed_signal_count: receipt.suppressed_signal_count,
    unavailable_signal_count: receipt.unavailable_signal_count,
    warnings: receipt.warnings,
  });
  const payloadValid = recomputedPayloadHash === receipt.payload_sha256;
  if (!payloadValid) {
    failures.push('PAYLOAD_HASH_MISMATCH');
  }

  const previousLinkValid = receipt.previous_chain_hash === expectedPreviousChainHash;
  if (!previousLinkValid) {
    failures.push('PREVIOUS_LINK_MISMATCH');
  }

  const recomputedChainHash = computeReceiptChainHash(
    receipt.tenant_id,
    receipt.sequence,
    receipt.previous_chain_hash,
    receipt.payload_sha256
  );
  const chainHashValid = recomputedChainHash === receipt.chain_hash;
  if (!chainHashValid) {
    failures.push('CHAIN_HASH_MISMATCH');
  }

  const traceCheck = validateClaimToSourceTrace(
    receipt.bundle,
    receipt.claims,
    receipt.variable_dictionaries
  );
  if (!traceCheck.valid) {
    failures.push('CLAIM_TRACE_INVALID');
  }

  if (!auditIntentLinked) {
    failures.push('AUDIT_INTENT_UNLINKED');
  }

  const schemaResult = ImmutableAnalysisReceiptSchema.safeParse(receipt);
  if (!schemaResult.success) {
    failures.push('SCHEMA_INVALID');
  }

  return AnalysisReceiptVerificationResultSchema.parse({
    valid: failures.length === 0,
    receipt_id: receipt.receipt_id,
    tenant_id: receipt.tenant_id,
    sequence: receipt.sequence,
    verified_at: verifiedAt,
    bundle_sha256_valid: bundleValid,
    payload_sha256_valid: payloadValid,
    chain_hash_valid: chainHashValid,
    previous_link_valid: previousLinkValid,
    claim_trace_valid: traceCheck.valid,
    audit_intent_linked: auditIntentLinked,
    failure_codes: failures,
  });
}
