import {
  type BusinessContextMetadata,
  ECONOMIC_LEGAL_DISCLAIMER,
  type ListBusinessContextsInput,
  type ListBusinessContextsOutput,
  ListBusinessContextsOutputSchema,
  type ListEvidenceReceiptsInput,
  type ListEvidenceReceiptsOutput,
  ListEvidenceReceiptsOutputSchema,
  type TraceEvidenceClaimInput,
  type TraceEvidenceClaimOutput,
  TraceEvidenceClaimOutputSchema,
  type VerifyEvidenceReceiptInput,
  type VerifyEvidenceReceiptOutput,
  VerifyEvidenceReceiptOutputSchema,
} from '@gev/contracts';
import type { ToolExecutionContext } from '@gev/core';
import type { OperatorContext } from './context.js';
import {
  createGovernanceReadProvenance,
  enforceEconomicReadGovernance,
  sanitizeEconomicText,
} from './economicToolGovernance.js';

function sanitizeContextMetadata(
  ctx: OperatorContext,
  tenantId: string,
  meta: BusinessContextMetadata,
  warnings: string[]
): BusinessContextMetadata {
  if (!meta.change_reason) {
    return meta;
  }
  const cleanReason = sanitizeEconomicText(meta.change_reason, 'context_change_reason', tenantId, {
    auditSink: ctx.auditSink,
    clock: ctx.clock,
  });
  if (cleanReason !== meta.change_reason) {
    warnings.push(
      `Prompt safety neutralized untrusted content in change_reason for context '${meta.context_id}'`
    );
  }
  return { ...meta, change_reason: cleanReason };
}

/**
 * Read-only Tadpole tool: lists non-sensitive BusinessContext lifecycle metadata
 * for the authenticated tenant. Never decrypts or returns SMB revenue/employee/name PII.
 */
export async function handleListBusinessContexts(
  ctx: OperatorContext,
  input: ListBusinessContextsInput,
  executionContext: ToolExecutionContext = {}
): Promise<ListBusinessContextsOutput> {
  const { tenantId, quota } = enforceEconomicReadGovernance(
    ctx,
    executionContext,
    'list_business_contexts'
  );
  const store = ctx.governanceContext.businessContextStore;
  if (!store) {
    throw new Error('BusinessContext persistence store is unavailable');
  }

  const warnings: string[] = [];
  const all = store.listContexts(tenantId);
  const bounded = input.limit ? all.slice(0, input.limit) : all;
  const contexts = bounded.map((meta) => sanitizeContextMetadata(ctx, tenantId, meta, warnings));

  return ListBusinessContextsOutputSchema.parse({
    tenant_id: tenantId,
    contexts,
    provenance: createGovernanceReadProvenance(
      ctx,
      'business-context-metadata',
      'GEV BusinessContext Metadata Store'
    ),
    quota,
    warnings,
    disclaimer: ECONOMIC_LEGAL_DISCLAIMER,
  });
}

/**
 * Read-only Tadpole tool: lists tenant-scoped immutable evidence receipt summaries.
 */
export async function handleListEvidenceReceipts(
  ctx: OperatorContext,
  input: ListEvidenceReceiptsInput,
  executionContext: ToolExecutionContext = {}
): Promise<ListEvidenceReceiptsOutput> {
  const { tenantId, quota } = enforceEconomicReadGovernance(
    ctx,
    executionContext,
    'list_evidence_receipts'
  );
  const store = ctx.governanceContext.evidenceReceiptStore;
  if (!store) {
    throw new Error('Evidence receipt store is unavailable');
  }

  const receipts = store.listReceipts(tenantId, {
    analysisKind: input.analysis_kind,
    contextId: input.context_id,
    limit: input.limit,
  });

  return ListEvidenceReceiptsOutputSchema.parse({
    tenant_id: tenantId,
    receipts,
    provenance: createGovernanceReadProvenance(
      ctx,
      'evidence-receipt-index',
      'GEV Immutable Evidence Receipt Index'
    ),
    quota,
    warnings: [],
    disclaimer: ECONOMIC_LEGAL_DISCLAIMER,
  });
}

/**
 * Read-only Tadpole tool: cryptographically verifies a receipt and/or tenant receipt chain.
 */
export async function handleVerifyEvidenceReceipt(
  ctx: OperatorContext,
  input: VerifyEvidenceReceiptInput,
  executionContext: ToolExecutionContext = {}
): Promise<VerifyEvidenceReceiptOutput> {
  const { tenantId, quota } = enforceEconomicReadGovernance(
    ctx,
    executionContext,
    'verify_evidence_receipt'
  );
  const store = ctx.governanceContext.evidenceReceiptStore;
  if (!store) {
    throw new Error('Evidence receipt store is unavailable');
  }

  const warnings: string[] = [];
  const receiptVerification = input.receipt_id
    ? store.verifyReceipt(tenantId, input.receipt_id)
    : undefined;
  const chainVerification = input.verify_chain ? store.verifyTenantChain(tenantId) : undefined;

  let receiptSummary: VerifyEvidenceReceiptOutput['receipt_summary'];
  if (input.receipt_id && receiptVerification?.valid) {
    const listed = store.listReceipts(tenantId, { limit: 500 });
    receiptSummary = listed.find((item) => item.receipt_id === input.receipt_id);
  }
  if (receiptVerification && !receiptVerification.valid) {
    warnings.push(
      `Receipt '${receiptVerification.receipt_id}' failed integrity check: ${receiptVerification.failure_codes.join(', ')}`
    );
  }
  if (chainVerification && chainVerification.status !== 'valid') {
    warnings.push(
      `Tenant receipt chain integrity failed at sequence ${chainVerification.failure_sequence ?? 0}: ${chainVerification.failure_code ?? 'UNKNOWN'}`
    );
  }

  return VerifyEvidenceReceiptOutputSchema.parse({
    tenant_id: tenantId,
    ...(receiptVerification ? { receipt_verification: receiptVerification } : {}),
    ...(chainVerification ? { chain_verification: chainVerification } : {}),
    ...(receiptSummary ? { receipt_summary: receiptSummary } : {}),
    provenance: createGovernanceReadProvenance(
      ctx,
      'evidence-receipt-verification',
      'GEV Cryptographic Receipt Verifier'
    ),
    quota,
    warnings,
    disclaimer: ECONOMIC_LEGAL_DISCLAIMER,
  });
}

/**
 * Read-only Tadpole tool: traces a specific claim inside a verified immutable receipt
 * back to its evidence record, source vintage, dictionary ref, and M1 audit intent,
 * neutralizing any untrusted text fields through the ADR 0054 prompt-safety pipeline.
 */
export async function handleTraceEvidenceClaim(
  ctx: OperatorContext,
  input: TraceEvidenceClaimInput,
  executionContext: ToolExecutionContext = {}
): Promise<TraceEvidenceClaimOutput> {
  const { tenantId, quota } = enforceEconomicReadGovernance(
    ctx,
    executionContext,
    'trace_evidence_claim'
  );
  const store = ctx.governanceContext.evidenceReceiptStore;
  if (!store) {
    throw new Error('Evidence receipt store is unavailable');
  }

  const raw = store.traceClaim(tenantId, input.receipt_id, input.claim_id);
  const warnings: string[] = [];
  const sanitizeField = (value: string, label: string): string => {
    const cleaned = sanitizeEconomicText(value, label, tenantId, {
      auditSink: ctx.auditSink,
      clock: ctx.clock,
    });
    if (cleaned !== value) {
      warnings.push(`Prompt safety neutralized suspicious pattern in '${label}'`);
    }
    return cleaned;
  };

  const sanitizedTrace = {
    ...raw,
    claim: {
      ...raw.claim,
      claim_text: sanitizeField(raw.claim.claim_text, 'claim_text'),
      ...(raw.claim.suppression_or_unavailable_reason
        ? {
            suppression_or_unavailable_reason: sanitizeField(
              raw.claim.suppression_or_unavailable_reason,
              'suppression_or_unavailable_reason'
            ),
          }
        : {}),
    },
    evidence_record: {
      ...raw.evidence_record,
      label: sanitizeField(raw.evidence_record.label, 'evidence_label'),
      provenance: {
        ...raw.evidence_record.provenance,
        attribution: sanitizeField(
          raw.evidence_record.provenance.attribution,
          'evidence_attribution'
        ),
      },
      ...(raw.evidence_record.disagreement
        ? {
            disagreement: {
              ...raw.evidence_record.disagreement,
              delta_description: sanitizeField(
                raw.evidence_record.disagreement.delta_description,
                'disagreement_delta_description'
              ),
            },
          }
        : {}),
    },
    source_vintage: {
      ...raw.source_vintage,
      attribution: sanitizeField(raw.source_vintage.attribution, 'source_attribution'),
    },
  };

  return TraceEvidenceClaimOutputSchema.parse({
    tenant_id: tenantId,
    trace: sanitizedTrace,
    provenance: sanitizedTrace.evidence_record.provenance,
    quota,
    warnings,
    disclaimer: ECONOMIC_LEGAL_DISCLAIMER,
  });
}

/** Registers Task 13.3 read-only Tadpole economic tools on the shared GovernedToolExecutor. */
export function registerTadpoleEconomicTools(ctx: OperatorContext): void {
  ctx.toolExecutor
    .register('list_business_contexts', (input, executionContext) =>
      handleListBusinessContexts(ctx, input, executionContext)
    )
    .register('list_evidence_receipts', (input, executionContext) =>
      handleListEvidenceReceipts(ctx, input, executionContext)
    )
    .register('verify_evidence_receipt', (input, executionContext) =>
      handleVerifyEvidenceReceipt(ctx, input, executionContext)
    )
    .register('trace_evidence_claim', (input, executionContext) =>
      handleTraceEvidenceClaim(ctx, input, executionContext)
    );
}
