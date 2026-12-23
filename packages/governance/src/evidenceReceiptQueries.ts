import type { DatabaseSync } from 'node:sqlite';
import {
  ANALYSIS_RECEIPT_CHAIN_VERSION,
  ANALYSIS_RECEIPT_FORMAT_VERSION,
  ANALYSIS_RECEIPT_SCHEMA_VERSION,
  type AnalysisKind,
  type AnalysisReceiptSummary,
  AnalysisReceiptSummarySchema,
  ECONOMIC_LEGAL_DISCLAIMER,
  GevEvents,
  type ImmutableAnalysisReceipt,
  type TenantReceiptChainVerificationResult,
  TenantReceiptChainVerificationResultSchema,
} from '@gev/contracts';
import { computeReceiptGenesisHash, verifyReceiptIntegrity } from './evidenceReceiptHash.js';

export type EvidenceReceiptErrorCode =
  | 'NOT_FOUND'
  | 'ALREADY_EXISTS'
  | 'TENANT_MISMATCH'
  | 'INVALID_INPUT'
  | 'INVALID_AUDIT_INTENT'
  | 'INTEGRITY_ERROR';

export class EvidenceReceiptStoreError extends Error {
  constructor(
    public readonly code: EvidenceReceiptErrorCode,
    message: string
  ) {
    super(message);
    this.name = 'EvidenceReceiptStoreError';
  }
}

export interface ReceiptStorageRow {
  tenant_id: string;
  receipt_id: string;
  sequence: number;
  analysis_kind: string;
  context_id: string | null;
  audit_intent_id: string;
  sources_json: string;
  variable_dictionaries_json: string;
  scoring_config_json: string;
  code_revision_json: string;
  bundle_json: string;
  claims_json: string;
  warnings_json: string;
  disagreement_count: number;
  suppressed_signal_count: number;
  unavailable_signal_count: number;
  bundle_sha256: string;
  payload_sha256: string;
  previous_chain_hash: string;
  chain_hash: string;
  created_at: string;
  created_by: string;
}

export interface ListReceiptsOptions {
  analysisKind?: AnalysisKind;
  contextId?: string;
  limit?: number;
}

export function hydrateReceiptRow(row: ReceiptStorageRow): ImmutableAnalysisReceipt {
  try {
    return {
      format_version: ANALYSIS_RECEIPT_FORMAT_VERSION,
      schema_version: ANALYSIS_RECEIPT_SCHEMA_VERSION,
      chain_version: ANALYSIS_RECEIPT_CHAIN_VERSION,
      receipt_id: row.receipt_id,
      tenant_id: row.tenant_id,
      sequence: row.sequence,
      analysis_kind: row.analysis_kind as AnalysisKind,
      ...(row.context_id ? { context_id: row.context_id } : {}),
      created_at: row.created_at,
      created_by: row.created_by,
      audit_intent_id: row.audit_intent_id,
      sources: JSON.parse(row.sources_json),
      variable_dictionaries: JSON.parse(row.variable_dictionaries_json),
      scoring_config: JSON.parse(row.scoring_config_json),
      code_revision: JSON.parse(row.code_revision_json),
      bundle: JSON.parse(row.bundle_json),
      claims: JSON.parse(row.claims_json),
      disagreement_count: row.disagreement_count,
      suppressed_signal_count: row.suppressed_signal_count,
      unavailable_signal_count: row.unavailable_signal_count,
      warnings: JSON.parse(row.warnings_json),
      disclaimer: ECONOMIC_LEGAL_DISCLAIMER,
      bundle_sha256: row.bundle_sha256,
      payload_sha256: row.payload_sha256,
      previous_chain_hash: row.previous_chain_hash,
      chain_hash: row.chain_hash,
    };
  } catch (err) {
    throw new EvidenceReceiptStoreError(
      'INTEGRITY_ERROR',
      `Failed to deserialize analysis receipt '${row.receipt_id}': ${err instanceof Error ? err.message : String(err)}`
    );
  }
}

export function hasAuditIntentRow(db: DatabaseSync, intentId: string): boolean {
  const row = db
    .prepare('SELECT 1 AS present FROM audit_events WHERE id = ? AND kind = ? LIMIT 1')
    .get(intentId, GevEvents.AuditIntent) as { present?: number } | undefined;
  return row?.present === 1;
}

export function listReceiptSummaryRows(
  db: DatabaseSync,
  tenantId: string,
  options: ListReceiptsOptions = {}
): AnalysisReceiptSummary[] {
  const limit = Math.max(1, Math.min(options.limit ?? 100, 500));
  const conditions = ['tenant_id = ?'];
  const params: Array<string | number> = [tenantId];

  if (options.analysisKind) {
    conditions.push('analysis_kind = ?');
    params.push(options.analysisKind);
  }
  if (options.contextId) {
    conditions.push('context_id = ?');
    params.push(options.contextId);
  }
  params.push(limit);

  const rows = db
    .prepare(
      `SELECT tenant_id, receipt_id, sequence, analysis_kind, context_id, audit_intent_id,
              sources_json, claims_json, disagreement_count, suppressed_signal_count,
              unavailable_signal_count, bundle_sha256, payload_sha256, chain_hash,
              created_at, created_by
       FROM governance_analysis_receipts
       WHERE ${conditions.join(' AND ')}
       ORDER BY sequence DESC
       LIMIT ?`
    )
    .all(...params) as unknown as Array<
    Pick<
      ReceiptStorageRow,
      | 'tenant_id'
      | 'receipt_id'
      | 'sequence'
      | 'analysis_kind'
      | 'context_id'
      | 'audit_intent_id'
      | 'sources_json'
      | 'claims_json'
      | 'disagreement_count'
      | 'suppressed_signal_count'
      | 'unavailable_signal_count'
      | 'bundle_sha256'
      | 'payload_sha256'
      | 'chain_hash'
      | 'created_at'
      | 'created_by'
    >
  >;

  return rows.map((row) => {
    const sources = JSON.parse(row.sources_json) as Array<{ source_id: string }>;
    const claims = JSON.parse(row.claims_json) as unknown[];
    return AnalysisReceiptSummarySchema.parse({
      receipt_id: row.receipt_id,
      tenant_id: row.tenant_id,
      sequence: row.sequence,
      analysis_kind: row.analysis_kind,
      ...(row.context_id ? { context_id: row.context_id } : {}),
      audit_intent_id: row.audit_intent_id,
      source_ids: Array.from(new Set(sources.map((s) => s.source_id))).sort(),
      claim_count: claims.length,
      disagreement_count: row.disagreement_count,
      suppressed_signal_count: row.suppressed_signal_count,
      unavailable_signal_count: row.unavailable_signal_count,
      bundle_sha256: row.bundle_sha256,
      payload_sha256: row.payload_sha256,
      chain_hash: row.chain_hash,
      created_at: row.created_at,
      created_by: row.created_by,
    });
  });
}

export function verifyTenantReceiptChainRows(
  db: DatabaseSync,
  tenantId: string,
  verifiedAt: string,
  requireAuditIntentLink: boolean
): TenantReceiptChainVerificationResult {
  const rows = db
    .prepare('SELECT * FROM governance_analysis_receipts WHERE tenant_id = ? ORDER BY sequence ASC')
    .all(tenantId) as unknown as ReceiptStorageRow[];

  let expectedPrevHash = computeReceiptGenesisHash(tenantId);
  let expectedSequence = 1;
  let verifiedCount = 0;

  for (const row of rows) {
    if (row.sequence !== expectedSequence) {
      return TenantReceiptChainVerificationResultSchema.parse({
        status: 'invalid',
        tenant_id: tenantId,
        chain_version: ANALYSIS_RECEIPT_CHAIN_VERSION,
        verified_count: verifiedCount,
        head_sequence: expectedSequence - 1,
        head_chain_hash: expectedPrevHash,
        verified_at: verifiedAt,
        failure_code: 'SEQUENCE_GAP',
        failure_sequence: expectedSequence,
        failure_receipt_id: row.receipt_id,
      });
    }

    const hydrated = hydrateReceiptRow(row);
    const auditLinked = requireAuditIntentLink
      ? hasAuditIntentRow(db, hydrated.audit_intent_id)
      : true;
    const result = verifyReceiptIntegrity({
      receipt: hydrated,
      expectedPreviousChainHash: expectedPrevHash,
      auditIntentLinked: auditLinked,
      verifiedAt,
    });

    if (!result.valid) {
      return TenantReceiptChainVerificationResultSchema.parse({
        status: 'invalid',
        tenant_id: tenantId,
        chain_version: ANALYSIS_RECEIPT_CHAIN_VERSION,
        verified_count: verifiedCount,
        head_sequence: expectedSequence - 1,
        head_chain_hash: expectedPrevHash,
        verified_at: verifiedAt,
        failure_code: result.failure_codes[0] ?? 'PAYLOAD_HASH_MISMATCH',
        failure_sequence: row.sequence,
        failure_receipt_id: row.receipt_id,
      });
    }

    expectedPrevHash = hydrated.chain_hash;
    expectedSequence += 1;
    verifiedCount += 1;
  }

  return TenantReceiptChainVerificationResultSchema.parse({
    status: 'valid',
    tenant_id: tenantId,
    chain_version: ANALYSIS_RECEIPT_CHAIN_VERSION,
    verified_count: verifiedCount,
    head_sequence: verifiedCount,
    head_chain_hash: expectedPrevHash,
    verified_at: verifiedAt,
  });
}
