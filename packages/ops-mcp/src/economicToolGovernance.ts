import { randomUUID } from 'node:crypto';
import {
  type BusinessContextPreview,
  type DataProvenance,
  DataProvenanceSchema,
  type EconomicEstimate,
  type EconomicEvidenceRecord,
  GevEvents,
  PromptProtectionError,
  type TadpoleEconomicQuotaSnapshot,
  TenantIdSchema,
} from '@gev/contracts';
import type { ToolExecutionContext } from '@gev/core';
import { consumeDailyBudget, utcDayKey } from '@gev/governance';
import type { OperatorContext } from './context.js';
import { evaluatePromptSafety, prepareGovernedPromptContext } from './promptSafety.js';

/** Resolves authoritative tenant identity for economic MCP handlers. */
export function resolveEconomicTenantId(executionContext: ToolExecutionContext = {}): string {
  return (
    executionContext.tenant_id ??
    (executionContext.identity ? executionContext.identity.tenant_id : 'tenant-local')
  );
}

/**
 * Enforces global STASIS, per-tenant STASIS, and the economic kill-switch
 * uniformly across all economic MCP tool handlers.
 */
export function assertEconomicToolAllowed(
  ctx: OperatorContext,
  executionContext: ToolExecutionContext,
  toolLabel: string
): string {
  if (ctx.budgetGovernor.state().stasis_active) {
    throw new Error(`STASIS: ${toolLabel} is suspended while global STASIS is active`);
  }
  const tenantId = resolveEconomicTenantId(executionContext);
  const tenantBudget = ctx.budgetLedger.getTenantBudget(tenantId);
  if (tenantBudget.stasis_active === 1) {
    throw new Error(`STASIS: ${toolLabel} is suspended for tenant '${tenantId}'`);
  }
  if (ctx.flags.get('economic.enabled') === false) {
    throw new Error('Economic analysis engine is disabled by kill-switch policy');
  }
  return tenantId;
}

export interface EconomicReadGovernanceDecision {
  tenantId: string;
  quota: TadpoleEconomicQuotaSnapshot;
}

/**
 * Enforces identity/tenant validation, global & per-tenant STASIS, economic kill-switch,
 * non-exhausted budget governance, and per-tenant UTC daily read quotas via SimClock.
 */
export function enforceEconomicReadGovernance(
  ctx: OperatorContext,
  executionContext: ToolExecutionContext,
  toolLabel: string
): EconomicReadGovernanceDecision {
  const tenantId = assertEconomicToolAllowed(ctx, executionContext, toolLabel);
  if (!TenantIdSchema.safeParse(tenantId).success) {
    throw new Error(`Invalid tenant identity '${tenantId}' for ${toolLabel}`);
  }

  const globalState = ctx.budgetGovernor.state();
  if (globalState.spent_usd >= globalState.cap_usd) {
    throw new Error(`BUDGET_EXHAUSTED: global budget cap reached before ${toolLabel}`);
  }
  const tenantBudget = ctx.budgetLedger.getTenantBudget(tenantId);
  if (tenantBudget.spent_microusd >= tenantBudget.cap_microusd) {
    throw new Error(
      `BUDGET_EXHAUSTED: tenant '${tenantId}' budget cap reached before ${toolLabel}`
    );
  }

  const periodDate = utcDayKey(ctx.clock.now());
  const limit = ctx.economicDailyReadQuota;
  const previous = ctx.economicReadQuotas.get(tenantId);
  const consumed = consumeDailyBudget(previous, periodDate, limit, 1);
  if (!consumed.allowed) {
    throw new Error(
      `QUOTA_EXCEEDED: tenant '${tenantId}' daily economic read quota (${limit}) exhausted for ${periodDate}`
    );
  }
  ctx.economicReadQuotas.set(tenantId, consumed.state);

  return {
    tenantId,
    quota: {
      period_date: periodDate,
      used: consumed.state.count,
      limit,
      remaining: consumed.remaining ?? 0,
    },
  };
}

/**
 * Builds mandatory validated DataProvenance for governance-backed economic read tools.
 */
export function createGovernanceReadProvenance(
  ctx: Pick<OperatorContext, 'clock'>,
  feedId: string,
  name: string,
  mode: 'seed' | 'live' = 'seed'
): DataProvenance {
  const iso = ctx.clock.iso();
  return DataProvenanceSchema.parse({
    schema_version: 1,
    source: {
      provider_id: 'economic-analysis-engine',
      feed_id: feedId,
      name,
      canonical_url: `https://gev.dds-solutions.internal/economic/${feedId}`,
    },
    retrieved_at: iso,
    observation_period: { status: 'available', start: iso, end: iso },
    vintage: { status: 'available', value: `governance-schema-v8-${utcDayKey(ctx.clock.now())}` },
    mode,
    source_mode: mode,
    license: {
      id: 'internal-decision-support',
      name: 'Internal Decision Support Only',
    },
    attribution: 'DDS-Solutions Governed Economic Intelligence Store',
    fixture_id: mode === 'seed' ? 'governance-sqlite-seed-v1' : null,
    cache: null,
    freshness: { status: 'fresh', age_seconds: 0, fresh_for_seconds: 300 },
  });
}

/**
 * Neutralizes potential prompt-injection text inside untrusted caller/provider fields
 * and emits an audit trail entry when threats are detected.
 */
export function sanitizeEconomicText(
  text: string,
  fieldLabel: string,
  tenantId: string,
  ctx?: Pick<OperatorContext, 'auditSink' | 'clock'>
): string {
  const result = evaluatePromptSafety(text, { mode: 'neutralize' });
  if (result.threats_detected.length > 0 && ctx) {
    const intentId = randomUUID();
    const categories = Array.from(new Set(result.threats_detected.map((t) => t.category)));
    ctx.auditSink.intent({
      kind: GevEvents.AuditIntent,
      id: intentId,
      ts: new Date(ctx.clock.now()).toISOString(),
      actor: 'system',
      action: 'security.prompt_injection_neutralized',
      target: `tenant:${tenantId}:${fieldLabel}`,
      task_ref: `prompt-safety-${fieldLabel}`,
      params: {
        tenantId,
        threatCount: result.threats_detected.length,
        categories,
      },
    });
    ctx.auditSink.outcome({
      kind: GevEvents.AuditOutcome,
      intent_id: intentId,
      ts: new Date(ctx.clock.now()).toISOString(),
      status: 'ok',
      result: { threatCount: result.threats_detected.length, categories },
    });
  }
  return result.sanitized_text;
}

/**
 * Neutralizes all untrusted free-text fields on an EconomicEvidenceRecord
 * (label, geography name, estimate notes/detail/reason, provenance source/attribution,
 * and disagreement description) prior to MCP/LLM exposure.
 */
export function sanitizeEvidenceRecord(
  record: EconomicEvidenceRecord,
  tenantId: string,
  ctx?: Pick<OperatorContext, 'auditSink' | 'clock'>,
  warnings?: string[]
): EconomicEvidenceRecord {
  const clean = (value: string, label: string): string => {
    const sanitized = sanitizeEconomicText(value, label, tenantId, ctx);
    if (sanitized !== value && warnings) {
      warnings.push(`Prompt safety neutralized suspicious pattern in '${label}'`);
    }
    return sanitized;
  };

  let sanitizedEstimate: EconomicEstimate = record.estimate;
  if (record.estimate.status === 'available' && record.estimate.notes) {
    sanitizedEstimate = {
      ...record.estimate,
      notes: clean(record.estimate.notes, 'evidence_estimate_notes'),
    };
  } else if (record.estimate.status === 'suppressed' && record.estimate.detail) {
    sanitizedEstimate = {
      ...record.estimate,
      detail: clean(record.estimate.detail, 'evidence_estimate_detail'),
    };
  } else if (
    (record.estimate.status === 'unavailable' || record.estimate.status === 'not_applicable') &&
    record.estimate.reason
  ) {
    sanitizedEstimate = {
      ...record.estimate,
      reason: clean(record.estimate.reason, 'evidence_estimate_reason'),
    };
  }

  return {
    ...record,
    label: clean(record.label, 'evidence_label'),
    geography: {
      ...record.geography,
      ...(record.geography.name
        ? { name: clean(record.geography.name, 'evidence_geography_name') }
        : {}),
    },
    estimate: sanitizedEstimate,
    provenance: {
      ...record.provenance,
      source: {
        ...record.provenance.source,
        name: clean(record.provenance.source.name, 'evidence_source_name'),
      },
      attribution: clean(record.provenance.attribution, 'evidence_attribution'),
    },
    ...(record.disagreement
      ? {
          disagreement: {
            ...record.disagreement,
            delta_description: clean(
              record.disagreement.delta_description,
              'disagreement_delta_description'
            ),
          },
        }
      : {}),
  };
}

/**
 * Validates and neutralizes untrusted fields on a synthesized BusinessContextPreview
 * through the governed prompt-protection pipeline prior to MCP/LLM exposure.
 */
export async function hardenBusinessPreviewWithPromptGuard(
  ctx: Pick<OperatorContext, 'auditSink' | 'clock'>,
  tenantId: string,
  preview: BusinessContextPreview,
  options?: { rejectOnThreat?: boolean }
): Promise<BusinessContextPreview> {
  const promptContext = await prepareGovernedPromptContext({
    contextId: preview.preview_id,
    tenantId,
    preview,
    auditSink: ctx.auditSink,
    clock: ctx.clock,
    options: { mode: options?.rejectOnThreat ? 'reject' : 'neutralize' },
  });

  const allThreats = promptContext.data_blocks.flatMap((b) => b.threats);
  const warnings = [...preview.warnings];
  if (allThreats.length > 0) {
    const categories = Array.from(new Set(allThreats.map((t) => t.category)));
    warnings.push(
      `Prompt safety neutralized ${allThreats.length} suspicious pattern(s): ${categories.join(', ')}`
    );
  }

  return {
    ...preview,
    input: {
      ...preview.input,
      business_name: sanitizeEconomicText(preview.input.business_name, 'business_name', tenantId),
      industry_title: sanitizeEconomicText(
        preview.input.industry_title,
        'industry_title',
        tenantId
      ),
      target_geography: {
        ...preview.input.target_geography,
        ...(preview.input.target_geography.name
          ? {
              name: sanitizeEconomicText(
                preview.input.target_geography.name,
                'geography_name',
                tenantId
              ),
            }
          : {}),
      },
    },
    evidence: preview.evidence.map((record) =>
      sanitizeEvidenceRecord(record, tenantId, undefined, warnings)
    ),
    warnings,
  };
}

export { PromptProtectionError };
