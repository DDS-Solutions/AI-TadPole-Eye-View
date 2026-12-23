import { z } from 'zod';
import {
  BusinessContextIdSchema,
  BusinessContextMetadataSchema,
} from './businessContextPersistence.js';
import { ECONOMIC_LEGAL_DISCLAIMER } from './economic.js';
import {
  AnalysisKindSchema,
  AnalysisReceiptIdSchema,
  AnalysisReceiptSummarySchema,
  AnalysisReceiptVerificationResultSchema,
  ClaimTraceResolutionSchema,
  TenantReceiptChainVerificationResultSchema,
} from './evidenceReceipt.js';
import { TenantIdSchema } from './identity.js';
import { DataProvenanceSchema } from './provenance.js';

export const TadpoleEconomicQuotaSnapshotSchema = z
  .object({
    period_date: z.string().regex(/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/),
    used: z.number().int().min(0),
    limit: z.number().int().min(1),
    remaining: z.number().int().min(0),
  })
  .strict();
export type TadpoleEconomicQuotaSnapshot = z.infer<typeof TadpoleEconomicQuotaSnapshotSchema>;

// ============================================================================
// 1. list_business_contexts (metadata-only; zero decrypted SMB PII)
// ============================================================================

export const ListBusinessContextsInputSchema = z
  .object({
    limit: z.number().int().min(1).max(200).optional(),
  })
  .strict();
export type ListBusinessContextsInput = z.infer<typeof ListBusinessContextsInputSchema>;

export const ListBusinessContextsOutputSchema = z
  .object({
    tenant_id: TenantIdSchema,
    contexts: z.array(BusinessContextMetadataSchema),
    provenance: DataProvenanceSchema,
    quota: TadpoleEconomicQuotaSnapshotSchema,
    warnings: z.array(z.string().min(1).max(1000)),
    disclaimer: z.literal(ECONOMIC_LEGAL_DISCLAIMER),
  })
  .strict();
export type ListBusinessContextsOutput = z.infer<typeof ListBusinessContextsOutputSchema>;

// ============================================================================
// 2. list_evidence_receipts (tenant-scoped immutable receipt summaries)
// ============================================================================

export const ListEvidenceReceiptsInputSchema = z
  .object({
    analysis_kind: AnalysisKindSchema.optional(),
    context_id: BusinessContextIdSchema.optional(),
    limit: z.number().int().min(1).max(200).optional(),
  })
  .strict();
export type ListEvidenceReceiptsInput = z.infer<typeof ListEvidenceReceiptsInputSchema>;

export const ListEvidenceReceiptsOutputSchema = z
  .object({
    tenant_id: TenantIdSchema,
    receipts: z.array(AnalysisReceiptSummarySchema),
    provenance: DataProvenanceSchema,
    quota: TadpoleEconomicQuotaSnapshotSchema,
    warnings: z.array(z.string().min(1).max(1000)),
    disclaimer: z.literal(ECONOMIC_LEGAL_DISCLAIMER),
  })
  .strict();
export type ListEvidenceReceiptsOutput = z.infer<typeof ListEvidenceReceiptsOutputSchema>;

// ============================================================================
// 3. verify_evidence_receipt (single receipt & optional full chain check)
// ============================================================================

export const VerifyEvidenceReceiptInputSchema = z
  .object({
    receipt_id: AnalysisReceiptIdSchema.optional(),
    verify_chain: z.boolean().optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (!data.receipt_id && !data.verify_chain) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['receipt_id'],
        message: 'Specify receipt_id or set verify_chain to true',
      });
    }
  });
export type VerifyEvidenceReceiptInput = z.infer<typeof VerifyEvidenceReceiptInputSchema>;

export const VerifyEvidenceReceiptOutputSchema = z
  .object({
    tenant_id: TenantIdSchema,
    receipt_verification: AnalysisReceiptVerificationResultSchema.optional(),
    chain_verification: TenantReceiptChainVerificationResultSchema.optional(),
    receipt_summary: AnalysisReceiptSummarySchema.optional(),
    provenance: DataProvenanceSchema,
    quota: TadpoleEconomicQuotaSnapshotSchema,
    warnings: z.array(z.string().min(1).max(1000)),
    disclaimer: z.literal(ECONOMIC_LEGAL_DISCLAIMER),
  })
  .strict();
export type VerifyEvidenceReceiptOutput = z.infer<typeof VerifyEvidenceReceiptOutputSchema>;

// ============================================================================
// 4. trace_evidence_claim (claim-to-source tracing with prompt neutralization)
// ============================================================================

export const TraceEvidenceClaimInputSchema = z
  .object({
    receipt_id: AnalysisReceiptIdSchema,
    claim_id: AnalysisReceiptIdSchema,
  })
  .strict();
export type TraceEvidenceClaimInput = z.infer<typeof TraceEvidenceClaimInputSchema>;

export const TraceEvidenceClaimOutputSchema = z
  .object({
    tenant_id: TenantIdSchema,
    trace: ClaimTraceResolutionSchema,
    provenance: DataProvenanceSchema,
    quota: TadpoleEconomicQuotaSnapshotSchema,
    warnings: z.array(z.string().min(1).max(1000)),
    disclaimer: z.literal(ECONOMIC_LEGAL_DISCLAIMER),
  })
  .strict();
export type TraceEvidenceClaimOutput = z.infer<typeof TraceEvidenceClaimOutputSchema>;
