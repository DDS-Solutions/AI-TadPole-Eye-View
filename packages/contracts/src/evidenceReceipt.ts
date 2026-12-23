import { z } from 'zod';
import { BusinessContextIdSchema } from './businessContextPersistence.js';
import {
  DisagreementSeveritySchema,
  ECONOMIC_LEGAL_DISCLAIMER,
  EconomicEstimateStatusSchema,
  EconomicEvidenceBundleSchema,
  EconomicEvidenceRecordSchema,
} from './economic.js';
import { TenantIdSchema } from './identity.js';
import {
  DataProvenanceModeSchema,
  DataProvenanceSourceModeSchema,
  DataVintageSchema,
  ObservationPeriodSchema,
} from './provenance.js';

export const ANALYSIS_RECEIPT_SCHEMA_VERSION = 1 as const;
export const ANALYSIS_RECEIPT_FORMAT_VERSION = 'gev.analysis.receipt.v1' as const;
export const ANALYSIS_RECEIPT_CHAIN_VERSION = 'gev.analysis.receipt.chain.v1' as const;

export const ANALYSIS_RECEIPT_LIMITS = {
  maxPayloadBytes: 262_144,
  maxDepth: 16,
  maxClaims: 500,
  maxSources: 64,
  maxDictionaries: 32,
  maxScoringParams: 128,
  maxWarnings: 100,
} as const;

const ReceiptIdentifierSchema = z
  .string()
  .min(3)
  .max(96)
  .regex(
    /^[a-z0-9]+(?:[-_.:][a-z0-9]+)*$/,
    'Receipt identifiers must be lowercase alphanumeric with hyphens, underscores, dots, or colons'
  );

export const AnalysisReceiptIdSchema = ReceiptIdentifierSchema;
export type AnalysisReceiptId = z.infer<typeof AnalysisReceiptIdSchema>;

const Sha256HexSchema = z
  .string()
  .regex(/^[0-9a-f]{64}$/, 'Expected 64-character lowercase SHA-256 hex digest');

const IsoTimestampSchema = z.string().datetime({ offset: true });

export const AnalysisKindSchema = z.enum([
  'business_context_preview',
  'market_analysis',
  'competition_analysis',
  'location_comparison',
  'workforce_analysis',
  'site_risk_screening',
  'multi_source_synthesis',
]);
export type AnalysisKind = z.infer<typeof AnalysisKindSchema>;

export const VariableDictionaryVersionRefSchema = z
  .object({
    dictionary_id: ReceiptIdentifierSchema,
    source_id: ReceiptIdentifierSchema,
    version: z.string().min(1).max(64),
    schema_version: z.number().int().min(1),
    variable_ids: z.array(z.string().min(1).max(128)).min(1).max(200),
  })
  .strict();
export type VariableDictionaryVersionRef = z.infer<typeof VariableDictionaryVersionRefSchema>;

export const SourceVintageRecordSchema = z
  .object({
    source_id: ReceiptIdentifierSchema,
    provider_id: z.string().min(1).max(128),
    feed_id: z.string().min(1).max(128),
    canonical_url: z.string().url().max(500),
    mode: DataProvenanceModeSchema,
    source_mode: DataProvenanceSourceModeSchema,
    vintage: DataVintageSchema,
    observation_period: ObservationPeriodSchema,
    license_id: z.string().min(1).max(128),
    attribution: z.string().min(1).max(500),
    fixture_id: z.string().min(1).max(128).nullable(),
    retrieved_at: IsoTimestampSchema,
  })
  .strict();
export type SourceVintageRecord = z.infer<typeof SourceVintageRecordSchema>;

const ScoringParamValueSchema = z.union([
  z.string().max(256),
  z.number().finite(),
  z.boolean(),
  z.null(),
]);

export const ScoringConfigSnapshotSchema = z
  .object({
    config_id: ReceiptIdentifierSchema,
    config_version: z.string().min(1).max(64),
    algorithm: z.string().min(1).max(128),
    parameters: z
      .record(z.string().min(1).max(128), ScoringParamValueSchema)
      .refine((obj) => Object.keys(obj).length <= ANALYSIS_RECEIPT_LIMITS.maxScoringParams, {
        message: `scoring_config.parameters exceeds maximum of ${ANALYSIS_RECEIPT_LIMITS.maxScoringParams} entries`,
      }),
    thresholds: z.record(z.string().min(1).max(128), z.number().finite()).optional(),
  })
  .strict();
export type ScoringConfigSnapshot = z.infer<typeof ScoringConfigSnapshotSchema>;

export const CodeRevisionMetadataSchema = z
  .object({
    package_version: z.string().min(1).max(64),
    git_commit: z
      .string()
      .regex(
        /^(?:[0-9a-f]{7,40}|dev-local)$/,
        'git_commit must be a 7-40 char lowercase hex SHA or dev-local'
      ),
    schema_version: z.number().int().min(1),
    runtime_mode: z.enum(['seed', 'live', 'download_pack']),
  })
  .strict();
export type CodeRevisionMetadata = z.infer<typeof CodeRevisionMetadataSchema>;

export const ClaimTraceLinkSchema = z
  .object({
    claim_id: ReceiptIdentifierSchema,
    claim_text: z.string().min(1).max(1000),
    metric_id: ReceiptIdentifierSchema,
    evidence_id: ReceiptIdentifierSchema,
    source_id: ReceiptIdentifierSchema,
    variable_name: z.string().min(1).max(128),
    estimate_status: EconomicEstimateStatusSchema,
    numeric_value: z.number().finite().optional(),
    unit: z.string().min(1).max(64).optional(),
    suppression_or_unavailable_reason: z.string().min(1).max(1000).optional(),
    vintage: z.string().min(1).max(200).nullable(),
    disagreement_severity: DisagreementSeveritySchema.optional(),
  })
  .strict()
  .superRefine((claim, ctx) => {
    if (claim.estimate_status === 'available') {
      if (claim.numeric_value === undefined) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['numeric_value'],
          message: 'Available claim must carry a finite numeric_value',
        });
      }
      if (!claim.unit) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['unit'],
          message: 'Available claim must carry a unit',
        });
      }
    } else {
      if (claim.numeric_value !== undefined) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['numeric_value'],
          message: `Non-available claim (${claim.estimate_status}) must never coerce or carry numeric_value`,
        });
      }
      if (!claim.suppression_or_unavailable_reason) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['suppression_or_unavailable_reason'],
          message: `Non-available claim (${claim.estimate_status}) must state an explicit reason`,
        });
      }
    }
  });
export type ClaimTraceLink = z.infer<typeof ClaimTraceLinkSchema>;

export const AnalysisReceiptCreateRequestSchema = z
  .object({
    receipt_id: AnalysisReceiptIdSchema.optional(),
    analysis_kind: AnalysisKindSchema,
    context_id: BusinessContextIdSchema.optional(),
    bundle: EconomicEvidenceBundleSchema,
    claims: z.array(ClaimTraceLinkSchema).min(1).max(ANALYSIS_RECEIPT_LIMITS.maxClaims).optional(),
    variable_dictionaries: z
      .array(VariableDictionaryVersionRefSchema)
      .min(1)
      .max(ANALYSIS_RECEIPT_LIMITS.maxDictionaries),
    scoring_config: ScoringConfigSnapshotSchema,
    code_revision: CodeRevisionMetadataSchema,
    warnings: z
      .array(z.string().min(1).max(1000))
      .max(ANALYSIS_RECEIPT_LIMITS.maxWarnings)
      .optional(),
  })
  .strict();
export type AnalysisReceiptCreateRequest = z.infer<typeof AnalysisReceiptCreateRequestSchema>;

export const ImmutableAnalysisReceiptSchema = z
  .object({
    format_version: z.literal(ANALYSIS_RECEIPT_FORMAT_VERSION),
    schema_version: z.literal(ANALYSIS_RECEIPT_SCHEMA_VERSION),
    chain_version: z.literal(ANALYSIS_RECEIPT_CHAIN_VERSION),
    receipt_id: AnalysisReceiptIdSchema,
    tenant_id: TenantIdSchema,
    sequence: z.number().int().min(1),
    analysis_kind: AnalysisKindSchema,
    context_id: BusinessContextIdSchema.optional(),
    created_at: IsoTimestampSchema,
    created_by: z.string().min(1).max(128),
    audit_intent_id: z.string().min(1).max(128),
    sources: z.array(SourceVintageRecordSchema).min(1).max(ANALYSIS_RECEIPT_LIMITS.maxSources),
    variable_dictionaries: z
      .array(VariableDictionaryVersionRefSchema)
      .min(1)
      .max(ANALYSIS_RECEIPT_LIMITS.maxDictionaries),
    scoring_config: ScoringConfigSnapshotSchema,
    code_revision: CodeRevisionMetadataSchema,
    bundle: EconomicEvidenceBundleSchema,
    claims: z.array(ClaimTraceLinkSchema).min(1).max(ANALYSIS_RECEIPT_LIMITS.maxClaims),
    disagreement_count: z.number().int().min(0),
    suppressed_signal_count: z.number().int().min(0),
    unavailable_signal_count: z.number().int().min(0),
    warnings: z.array(z.string().min(1).max(1000)).max(ANALYSIS_RECEIPT_LIMITS.maxWarnings),
    disclaimer: z.literal(ECONOMIC_LEGAL_DISCLAIMER),
    bundle_sha256: Sha256HexSchema,
    payload_sha256: Sha256HexSchema,
    previous_chain_hash: Sha256HexSchema,
    chain_hash: Sha256HexSchema,
  })
  .strict()
  .superRefine((receipt, ctx) => {
    if (receipt.bundle.tenant_id !== receipt.tenant_id) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['bundle', 'tenant_id'],
        message: 'Receipt bundle.tenant_id must strictly match receipt tenant_id',
      });
    }
    const recordsById = new Map(receipt.bundle.records.map((r) => [r.evidence_id, r]));
    const seenClaims = new Set<string>();
    for (let i = 0; i < receipt.claims.length; i++) {
      const claim = receipt.claims[i];
      if (!claim) continue;
      if (seenClaims.has(claim.claim_id)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['claims', i, 'claim_id'],
          message: `Duplicate claim_id '${claim.claim_id}' in receipt`,
        });
      }
      seenClaims.add(claim.claim_id);

      const record = recordsById.get(claim.evidence_id);
      if (!record) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['claims', i, 'evidence_id'],
          message: `Claim '${claim.claim_id}' references unknown evidence_id '${claim.evidence_id}'`,
        });
        continue;
      }
      if (record.source_id !== claim.source_id) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['claims', i, 'source_id'],
          message: `Claim '${claim.claim_id}' source_id '${claim.source_id}' mismatches record source_id '${record.source_id}'`,
        });
      }
      if (record.variable_name !== claim.variable_name) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['claims', i, 'variable_name'],
          message: `Claim '${claim.claim_id}' variable_name '${claim.variable_name}' mismatches record variable_name '${record.variable_name}'`,
        });
      }
      if (record.estimate.status !== claim.estimate_status) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['claims', i, 'estimate_status'],
          message: `Claim '${claim.claim_id}' estimate_status '${claim.estimate_status}' mismatches record status '${record.estimate.status}'`,
        });
      }
      if (record.estimate.status === 'available' && claim.numeric_value !== record.estimate.value) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['claims', i, 'numeric_value'],
          message: `Claim '${claim.claim_id}' numeric_value does not match underlying evidence estimate value`,
        });
      }
    }
  });
export type ImmutableAnalysisReceipt = z.infer<typeof ImmutableAnalysisReceiptSchema>;

export const AnalysisReceiptSummarySchema = z
  .object({
    receipt_id: AnalysisReceiptIdSchema,
    tenant_id: TenantIdSchema,
    sequence: z.number().int().min(1),
    analysis_kind: AnalysisKindSchema,
    context_id: BusinessContextIdSchema.optional(),
    audit_intent_id: z.string().min(1).max(128),
    source_ids: z.array(ReceiptIdentifierSchema).min(1),
    claim_count: z.number().int().min(1),
    disagreement_count: z.number().int().min(0),
    suppressed_signal_count: z.number().int().min(0),
    unavailable_signal_count: z.number().int().min(0),
    bundle_sha256: Sha256HexSchema,
    payload_sha256: Sha256HexSchema,
    chain_hash: Sha256HexSchema,
    created_at: IsoTimestampSchema,
    created_by: z.string().min(1).max(128),
  })
  .strict();
export type AnalysisReceiptSummary = z.infer<typeof AnalysisReceiptSummarySchema>;

export const ReceiptVerificationFailureCodeSchema = z.enum([
  'BUNDLE_HASH_MISMATCH',
  'PAYLOAD_HASH_MISMATCH',
  'CHAIN_HASH_MISMATCH',
  'PREVIOUS_LINK_MISMATCH',
  'SEQUENCE_GAP',
  'CLAIM_TRACE_INVALID',
  'AUDIT_INTENT_UNLINKED',
  'SCHEMA_INVALID',
]);
export type ReceiptVerificationFailureCode = z.infer<typeof ReceiptVerificationFailureCodeSchema>;

export const AnalysisReceiptVerificationResultSchema = z
  .object({
    valid: z.boolean(),
    receipt_id: AnalysisReceiptIdSchema,
    tenant_id: TenantIdSchema,
    sequence: z.number().int().min(1),
    verified_at: IsoTimestampSchema,
    bundle_sha256_valid: z.boolean(),
    payload_sha256_valid: z.boolean(),
    chain_hash_valid: z.boolean(),
    previous_link_valid: z.boolean(),
    claim_trace_valid: z.boolean(),
    audit_intent_linked: z.boolean(),
    failure_codes: z.array(ReceiptVerificationFailureCodeSchema),
  })
  .strict();
export type AnalysisReceiptVerificationResult = z.infer<
  typeof AnalysisReceiptVerificationResultSchema
>;

export const TenantReceiptChainVerificationResultSchema = z
  .object({
    status: z.enum(['valid', 'invalid']),
    tenant_id: TenantIdSchema,
    chain_version: z.literal(ANALYSIS_RECEIPT_CHAIN_VERSION),
    verified_count: z.number().int().min(0),
    head_sequence: z.number().int().min(0),
    head_chain_hash: Sha256HexSchema,
    verified_at: IsoTimestampSchema,
    failure_code: ReceiptVerificationFailureCodeSchema.optional(),
    failure_sequence: z.number().int().min(1).optional(),
    failure_receipt_id: AnalysisReceiptIdSchema.optional(),
  })
  .strict();
export type TenantReceiptChainVerificationResult = z.infer<
  typeof TenantReceiptChainVerificationResultSchema
>;

export const ClaimTraceResolutionSchema = z
  .object({
    receipt_id: AnalysisReceiptIdSchema,
    tenant_id: TenantIdSchema,
    claim_id: ReceiptIdentifierSchema,
    claim: ClaimTraceLinkSchema,
    evidence_record: EconomicEvidenceRecordSchema,
    source_vintage: SourceVintageRecordSchema,
    dictionary_ref: VariableDictionaryVersionRefSchema.nullable(),
    receipt_chain_hash: Sha256HexSchema,
    audit_intent_id: z.string().min(1).max(128),
  })
  .strict();
export type ClaimTraceResolution = z.infer<typeof ClaimTraceResolutionSchema>;
