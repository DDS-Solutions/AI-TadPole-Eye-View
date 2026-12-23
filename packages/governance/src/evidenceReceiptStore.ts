import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import {
  ANALYSIS_RECEIPT_CHAIN_VERSION,
  ANALYSIS_RECEIPT_FORMAT_VERSION,
  ANALYSIS_RECEIPT_LIMITS,
  ANALYSIS_RECEIPT_SCHEMA_VERSION,
  type AnalysisReceiptCreateRequest,
  AnalysisReceiptCreateRequestSchema,
  AnalysisReceiptIdSchema,
  type AnalysisReceiptSummary,
  type AnalysisReceiptVerificationResult,
  type ClaimTraceResolution,
  ECONOMIC_LEGAL_DISCLAIMER,
  GevEvents,
  type ImmutableAnalysisReceipt,
  ImmutableAnalysisReceiptSchema,
  TenantIdSchema,
  type TenantReceiptChainVerificationResult,
  assertSafeStructuredValue,
} from '@gev/contracts';
import type { SimClock } from '@gev/core';
import {
  countReceiptSignalStates,
  deriveClaimTraceLinks,
  extractSourceVintagesFromBundle,
  redactReceiptForAudit,
  resolveClaimToSource,
  validateClaimToSourceTrace,
} from '@gev/economic';
import type { SqliteAuditSink } from './auditSink.js';
import { normalizeAuditActor } from './businessContextCrypto.js';
import {
  computeBundleSha256,
  computeReceiptChainHash,
  computeReceiptGenesisHash,
  computeReceiptPayloadSha256,
  verifyReceiptIntegrity,
} from './evidenceReceiptHash.js';
import {
  type EvidenceReceiptErrorCode,
  EvidenceReceiptStoreError,
  type ListReceiptsOptions,
  type ReceiptStorageRow,
  hasAuditIntentRow,
  hydrateReceiptRow,
  listReceiptSummaryRows,
  verifyTenantReceiptChainRows,
} from './evidenceReceiptQueries.js';
import { withImmediateTransaction } from './governanceDb.js';

export { EvidenceReceiptStoreError };
export type { EvidenceReceiptErrorCode, ListReceiptsOptions };

export interface CreateReceiptOptions {
  auditIntentId?: string;
  taskRef?: string;
}

export interface SqliteEvidenceReceiptStoreOptions {
  auditSink?: SqliteAuditSink;
}

export class SqliteEvidenceReceiptStore {
  private readonly auditSink?: SqliteAuditSink;

  constructor(
    private readonly db: DatabaseSync,
    private readonly clock: SimClock,
    options: SqliteEvidenceReceiptStoreOptions = {}
  ) {
    this.auditSink = options.auditSink;
  }

  private assertValidTenantId(tenantId: string): string {
    const parsed = TenantIdSchema.safeParse(tenantId);
    if (!parsed.success) {
      throw new EvidenceReceiptStoreError('INVALID_INPUT', `Invalid tenant_id '${tenantId}'`);
    }
    return parsed.data;
  }

  private assertValidReceiptId(receiptId: string): string {
    const parsed = AnalysisReceiptIdSchema.safeParse(receiptId);
    if (!parsed.success) {
      throw new EvidenceReceiptStoreError('INVALID_INPUT', `Invalid receipt_id '${receiptId}'`);
    }
    return parsed.data;
  }

  private getExpectedPreviousChainHash(tenantId: string, sequence: number): string {
    if (sequence === 1) {
      return computeReceiptGenesisHash(tenantId);
    }
    const prev = this.db
      .prepare(
        'SELECT chain_hash FROM governance_analysis_receipts WHERE tenant_id = ? AND sequence = ?'
      )
      .get(tenantId, sequence - 1) as { chain_hash?: string } | undefined;
    if (!prev?.chain_hash) {
      throw new EvidenceReceiptStoreError(
        'INTEGRITY_ERROR',
        `Missing preceding receipt sequence ${sequence - 1} for tenant '${tenantId}'`
      );
    }
    return prev.chain_hash;
  }

  public createReceipt(
    tenantId: string,
    rawRequest: AnalysisReceiptCreateRequest,
    createdBy: string,
    options: CreateReceiptOptions = {}
  ): ImmutableAnalysisReceipt {
    const validTenantId = this.assertValidTenantId(tenantId);
    try {
      assertSafeStructuredValue(rawRequest, ANALYSIS_RECEIPT_LIMITS.maxDepth);
    } catch (err) {
      throw new EvidenceReceiptStoreError(
        'INVALID_INPUT',
        err instanceof Error ? err.message : 'Unsafe receipt payload'
      );
    }

    const parsed = AnalysisReceiptCreateRequestSchema.safeParse(rawRequest);
    if (!parsed.success) {
      throw new EvidenceReceiptStoreError(
        'INVALID_INPUT',
        parsed.error.issues[0]?.message ?? 'Invalid AnalysisReceiptCreateRequest'
      );
    }
    const req = parsed.data;

    if (req.bundle.tenant_id !== validTenantId) {
      throw new EvidenceReceiptStoreError(
        'TENANT_MISMATCH',
        `Bundle tenant_id '${req.bundle.tenant_id}' does not match authorized tenant '${validTenantId}'`
      );
    }

    const receiptId = req.receipt_id ?? `rcpt-${crypto.randomUUID()}`;
    const sources = extractSourceVintagesFromBundle(req.bundle);
    const claims = deriveClaimTraceLinks(req.bundle, req.claims);
    const traceValidation = validateClaimToSourceTrace(
      req.bundle,
      claims,
      req.variable_dictionaries
    );
    if (!traceValidation.valid) {
      throw new EvidenceReceiptStoreError(
        'INVALID_INPUT',
        traceValidation.errors[0] ?? 'Claim-to-source trace validation failed'
      );
    }

    const counts = countReceiptSignalStates(req.bundle);
    const warnings = req.warnings ? [...req.warnings] : [];
    const startedAtMs = this.clock.now();
    const nowIso = new Date(startedAtMs).toISOString();
    const actor = normalizeAuditActor(createdBy);

    let auditIntentId = options.auditIntentId;
    let managedAudit = false;
    if (auditIntentId) {
      if (!hasAuditIntentRow(this.db, auditIntentId)) {
        throw new EvidenceReceiptStoreError(
          'INVALID_AUDIT_INTENT',
          `Referenced M1 audit_intent_id '${auditIntentId}' does not exist in audit_events`
        );
      }
    } else {
      auditIntentId = crypto.randomUUID();
      if (this.auditSink) {
        managedAudit = true;
        this.auditSink.intent({
          kind: GevEvents.AuditIntent,
          id: auditIntentId,
          ts: nowIso,
          actor,
          action: 'economic.receipt.create',
          target: `tenant:${validTenantId}/receipt:${receiptId}`,
          params: {
            analysis_kind: req.analysis_kind,
            ...(req.context_id ? { context_id: req.context_id } : {}),
            source_ids: Array.from(new Set(sources.map((s) => s.source_id))).sort(),
            claim_count: claims.length,
          },
          task_ref: options.taskRef ?? 'task-13.2',
        });
      }
    }

    try {
      const receipt = withImmediateTransaction(this.db, () => {
        const duplicate = this.db
          .prepare(
            'SELECT 1 AS exists_flag FROM governance_analysis_receipts WHERE tenant_id = ? AND receipt_id = ?'
          )
          .get(validTenantId, receiptId) as { exists_flag?: number } | undefined;
        if (duplicate?.exists_flag === 1) {
          throw new EvidenceReceiptStoreError(
            'ALREADY_EXISTS',
            `Immutable analysis receipt '${receiptId}' already exists for tenant '${validTenantId}'`
          );
        }

        const head = this.db
          .prepare(
            'SELECT sequence, chain_hash FROM governance_analysis_receipts WHERE tenant_id = ? ORDER BY sequence DESC LIMIT 1'
          )
          .get(validTenantId) as { sequence: number; chain_hash: string } | undefined;

        const sequence = head ? head.sequence + 1 : 1;
        const previousChainHash = head ? head.chain_hash : computeReceiptGenesisHash(validTenantId);
        const bundleSha256 = computeBundleSha256(req.bundle);
        const payloadSha256 = computeReceiptPayloadSha256({
          receipt_id: receiptId,
          tenant_id: validTenantId,
          sequence,
          analysis_kind: req.analysis_kind,
          context_id: req.context_id,
          created_at: nowIso,
          created_by: createdBy,
          audit_intent_id: auditIntentId,
          sources,
          variable_dictionaries: req.variable_dictionaries,
          scoring_config: req.scoring_config,
          code_revision: req.code_revision,
          bundle_sha256: bundleSha256,
          claims,
          disagreement_count: counts.disagreement_count,
          suppressed_signal_count: counts.suppressed_signal_count,
          unavailable_signal_count: counts.unavailable_signal_count,
          warnings,
        });
        const chainHash = computeReceiptChainHash(
          validTenantId,
          sequence,
          previousChainHash,
          payloadSha256
        );

        const validated = ImmutableAnalysisReceiptSchema.parse({
          format_version: ANALYSIS_RECEIPT_FORMAT_VERSION,
          schema_version: ANALYSIS_RECEIPT_SCHEMA_VERSION,
          chain_version: ANALYSIS_RECEIPT_CHAIN_VERSION,
          receipt_id: receiptId,
          tenant_id: validTenantId,
          sequence,
          analysis_kind: req.analysis_kind,
          ...(req.context_id ? { context_id: req.context_id } : {}),
          created_at: nowIso,
          created_by: createdBy,
          audit_intent_id: auditIntentId,
          sources,
          variable_dictionaries: req.variable_dictionaries,
          scoring_config: req.scoring_config,
          code_revision: req.code_revision,
          bundle: req.bundle,
          claims,
          disagreement_count: counts.disagreement_count,
          suppressed_signal_count: counts.suppressed_signal_count,
          unavailable_signal_count: counts.unavailable_signal_count,
          warnings,
          disclaimer: ECONOMIC_LEGAL_DISCLAIMER,
          bundle_sha256: bundleSha256,
          payload_sha256: payloadSha256,
          previous_chain_hash: previousChainHash,
          chain_hash: chainHash,
        });

        this.db
          .prepare(
            `INSERT INTO governance_analysis_receipts (
              tenant_id, receipt_id, sequence, analysis_kind, context_id, audit_intent_id,
              sources_json, variable_dictionaries_json, scoring_config_json, code_revision_json,
              bundle_json, claims_json, warnings_json,
              disagreement_count, suppressed_signal_count, unavailable_signal_count,
              bundle_sha256, payload_sha256, previous_chain_hash, chain_hash,
              created_at, created_by
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .run(
            validated.tenant_id,
            validated.receipt_id,
            validated.sequence,
            validated.analysis_kind,
            validated.context_id ?? null,
            validated.audit_intent_id,
            JSON.stringify(validated.sources),
            JSON.stringify(validated.variable_dictionaries),
            JSON.stringify(validated.scoring_config),
            JSON.stringify(validated.code_revision),
            JSON.stringify(validated.bundle),
            JSON.stringify(validated.claims),
            JSON.stringify(validated.warnings),
            validated.disagreement_count,
            validated.suppressed_signal_count,
            validated.unavailable_signal_count,
            validated.bundle_sha256,
            validated.payload_sha256,
            validated.previous_chain_hash,
            validated.chain_hash,
            validated.created_at,
            validated.created_by
          );

        return validated;
      });

      if (managedAudit && this.auditSink) {
        this.auditSink.outcome({
          kind: GevEvents.AuditOutcome,
          intent_id: auditIntentId,
          ts: this.clock.iso(),
          status: 'ok',
          result: redactReceiptForAudit(receipt),
          duration_ms: Math.max(0, this.clock.now() - startedAtMs),
        });
      }
      return receipt;
    } catch (err) {
      if (managedAudit && this.auditSink) {
        this.auditSink.outcome({
          kind: GevEvents.AuditOutcome,
          intent_id: auditIntentId,
          ts: this.clock.iso(),
          status: 'error',
          error: err instanceof Error ? err.message : String(err),
          duration_ms: Math.max(0, this.clock.now() - startedAtMs),
        });
      }
      throw err;
    }
  }

  public getReceipt(tenantId: string, receiptId: string): ImmutableAnalysisReceipt {
    const validTenantId = this.assertValidTenantId(tenantId);
    const validReceiptId = this.assertValidReceiptId(receiptId);

    const row = this.db
      .prepare('SELECT * FROM governance_analysis_receipts WHERE tenant_id = ? AND receipt_id = ?')
      .get(validTenantId, validReceiptId) as ReceiptStorageRow | undefined;

    if (!row) {
      throw new EvidenceReceiptStoreError(
        'NOT_FOUND',
        `Analysis receipt '${validReceiptId}' not found for tenant '${validTenantId}'`
      );
    }

    const hydrated = hydrateReceiptRow(row);
    const expectedPrev = this.getExpectedPreviousChainHash(validTenantId, hydrated.sequence);
    const auditLinked = this.auditSink
      ? hasAuditIntentRow(this.db, hydrated.audit_intent_id)
      : true;
    const verification = verifyReceiptIntegrity({
      receipt: hydrated,
      expectedPreviousChainHash: expectedPrev,
      auditIntentLinked: auditLinked,
      verifiedAt: this.clock.iso(),
    });

    if (!verification.valid) {
      throw new EvidenceReceiptStoreError(
        'INTEGRITY_ERROR',
        `Analysis receipt '${validReceiptId}' failed integrity verification (${verification.failure_codes.join(', ')})`
      );
    }

    return ImmutableAnalysisReceiptSchema.parse(hydrated);
  }

  public listReceipts(
    tenantId: string,
    options: ListReceiptsOptions = {}
  ): AnalysisReceiptSummary[] {
    return listReceiptSummaryRows(this.db, this.assertValidTenantId(tenantId), options);
  }

  public verifyReceipt(tenantId: string, receiptId: string): AnalysisReceiptVerificationResult {
    const validTenantId = this.assertValidTenantId(tenantId);
    const validReceiptId = this.assertValidReceiptId(receiptId);

    const row = this.db
      .prepare('SELECT * FROM governance_analysis_receipts WHERE tenant_id = ? AND receipt_id = ?')
      .get(validTenantId, validReceiptId) as ReceiptStorageRow | undefined;

    if (!row) {
      throw new EvidenceReceiptStoreError(
        'NOT_FOUND',
        `Analysis receipt '${validReceiptId}' not found for tenant '${validTenantId}'`
      );
    }

    const hydrated = hydrateReceiptRow(row);
    let expectedPrev = computeReceiptGenesisHash(validTenantId);
    if (hydrated.sequence > 1) {
      const prev = this.db
        .prepare(
          'SELECT chain_hash FROM governance_analysis_receipts WHERE tenant_id = ? AND sequence = ?'
        )
        .get(validTenantId, hydrated.sequence - 1) as { chain_hash?: string } | undefined;
      expectedPrev = prev?.chain_hash ?? '0'.repeat(64);
    }

    const auditLinked = this.auditSink
      ? hasAuditIntentRow(this.db, hydrated.audit_intent_id)
      : true;
    return verifyReceiptIntegrity({
      receipt: hydrated,
      expectedPreviousChainHash: expectedPrev,
      auditIntentLinked: auditLinked,
      verifiedAt: this.clock.iso(),
    });
  }

  public verifyTenantChain(tenantId: string): TenantReceiptChainVerificationResult {
    return verifyTenantReceiptChainRows(
      this.db,
      this.assertValidTenantId(tenantId),
      this.clock.iso(),
      Boolean(this.auditSink)
    );
  }

  public traceClaim(tenantId: string, receiptId: string, claimId: string): ClaimTraceResolution {
    const receipt = this.getReceipt(tenantId, receiptId);
    const resolution = resolveClaimToSource(receipt, claimId);
    if (!resolution) {
      throw new EvidenceReceiptStoreError(
        'NOT_FOUND',
        `Claim '${claimId}' not found in analysis receipt '${receiptId}'`
      );
    }
    return resolution;
  }
}
