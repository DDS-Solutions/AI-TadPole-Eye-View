import crypto from 'node:crypto';
import {
  ANALYSIS_RECEIPT_LIMITS,
  AnalysisKindSchema,
  AnalysisReceiptCreateRequestSchema,
  GevEvents,
  type IdentityRole,
  TenantIdSchema,
  parseBoundedJsonPayload,
} from '@gev/contracts';
import type { SimClock } from '@gev/core';
import { redactReceiptForAudit } from '@gev/economic';
import {
  type CapBudgetGovernor,
  EvidenceReceiptStoreError,
  type SqliteAuditSink,
  type SqliteBudgetLedger,
  type SqliteEvidenceReceiptStore,
} from '@gev/governance';
import { type Context, Hono } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import type { InMemoryRateLimiter, OpsAuthAdapter } from '../middleware/opsAuth.js';

export interface EvidenceReceiptRouterOptions {
  clock: SimClock;
  auth: OpsAuthAdapter;
  auditSink: SqliteAuditSink;
  budgetGovernor: CapBudgetGovernor;
  budgetLedger?: SqliteBudgetLedger;
  evidenceReceiptStore?: SqliteEvidenceReceiptStore;
  rateLimiter: InMemoryRateLimiter;
  isProviderEnabled?: (providerName: string) => boolean;
  requestsPerMinute?: number;
}

const DEFAULT_RATE_LIMIT = 60;

interface AuthorizedCaller {
  tenantId: string;
  actorId: string;
  actor: 'ai' | 'human' | 'system';
  role: IdentityRole;
}

function setPrivateHeaders(context: Context): void {
  context.header('Cache-Control', 'no-store');
  context.header('Vary', 'Authorization, X-GEV-Tenant');
}

function mapReceiptError(context: Context, err: unknown): Response {
  setPrivateHeaders(context);
  if (err instanceof EvidenceReceiptStoreError) {
    const statusMap: Record<EvidenceReceiptStoreError['code'], ContentfulStatusCode> = {
      NOT_FOUND: 404,
      ALREADY_EXISTS: 409,
      TENANT_MISMATCH: 403,
      INVALID_INPUT: 400,
      INVALID_AUDIT_INTENT: 400,
      INTEGRITY_ERROR: 409,
    };
    return context.json({ error: err.message, code: err.code }, statusMap[err.code]);
  }
  return context.json(
    { error: 'Evidence receipt operation failed', code: 'RECEIPT_STORE_ERROR' },
    500
  );
}

async function readBoundedReceiptBody(
  context: Context,
  maxBytes: number = ANALYSIS_RECEIPT_LIMITS.maxPayloadBytes
): Promise<{ ok: true; data: unknown } | { ok: false; response: Response }> {
  const rawText = await context.req.text();
  const bytes = Buffer.byteLength(rawText, 'utf8');
  if (bytes > maxBytes) {
    setPrivateHeaders(context);
    return {
      ok: false,
      response: context.json(
        {
          error: `Payload size (${bytes} bytes) exceeds ${maxBytes} byte limit`,
          code: 'PAYLOAD_TOO_LARGE',
        },
        413
      ),
    };
  }
  try {
    return { ok: true, data: parseBoundedJsonPayload(rawText, maxBytes) };
  } catch (err) {
    setPrivateHeaders(context);
    return {
      ok: false,
      response: context.json(
        {
          error: err instanceof Error ? err.message : 'Invalid JSON payload',
          code: 'INVALID_INPUT',
        },
        400
      ),
    };
  }
}

export function createEvidenceReceiptRouter(options: EvidenceReceiptRouterOptions): Hono {
  const router = new Hono();
  const rateLimit = options.requestsPerMinute ?? DEFAULT_RATE_LIMIT;

  async function authorize(
    context: Context,
    allowedRoles: readonly IdentityRole[]
  ): Promise<{ ok: true; caller: AuthorizedCaller } | { ok: false; response: Response }> {
    setPrivateHeaders(context);
    if (!options.evidenceReceiptStore) {
      return {
        ok: false,
        response: context.json(
          { error: 'Evidence receipt store unavailable', code: 'STORE_UNAVAILABLE' },
          503
        ),
      };
    }

    const authHeader = context.req.header('Authorization');
    const requestedTenant = context.req.header('X-GEV-Tenant');
    const decision = await options.auth.authenticate(authHeader, requestedTenant, {
      allowedRoles: [...allowedRoles],
      allowLocalSeed: true,
    });
    if (!decision.allowed) {
      return {
        ok: false,
        response: context.json({ error: decision.error, code: decision.code }, decision.status),
      };
    }

    let tenantId = 'tenant-local';
    let actorId = 'system';
    let actor: 'ai' | 'human' | 'system' = 'system';
    let role: IdentityRole = 'tenant_admin';
    if (decision.kind === 'authenticated') {
      tenantId = decision.identity.tenant_id;
      actorId = decision.identity.principal;
      actor = decision.actor;
      role = decision.identity.role;
    } else if (options.auth.config.requireAuth) {
      return {
        ok: false,
        response: context.json(
          { error: 'Unauthorized: Authenticated tenant required', code: 'UNAUTHENTICATED_ACCESS' },
          401
        ),
      };
    }

    if (!TenantIdSchema.safeParse(tenantId).success) {
      return {
        ok: false,
        response: context.json(
          { error: 'Unauthorized: Invalid tenant identifier', code: 'INVALID_BEARER_TOKEN' },
          401
        ),
      };
    }

    if (options.isProviderEnabled && !options.isProviderEnabled('economic')) {
      return {
        ok: false,
        response: context.json(
          {
            error: "Provider 'economic' is disabled by kill-switch policy",
            code: 'KILL_SWITCH_ACTIVE',
          },
          503
        ),
      };
    }

    if (options.budgetGovernor.state().stasis_active) {
      return {
        ok: false,
        response: context.json(
          { error: 'STASIS: evidence receipt operations are suspended', code: 'STASIS_ACTIVE' },
          423
        ),
      };
    }

    if (options.budgetLedger) {
      const tenantBudget = options.budgetLedger.getTenantBudget(tenantId);
      if (tenantBudget.stasis_active === 1) {
        return {
          ok: false,
          response: context.json(
            {
              error: `STASIS: evidence receipt operations suspended for tenant '${tenantId}'`,
              code: 'TENANT_STASIS_ACTIVE',
            },
            423
          ),
        };
      }
    }

    const rateDecision = options.rateLimiter.consume('economic-receipts', tenantId, rateLimit);
    if (!rateDecision.allowed) {
      context.header('Retry-After', String(rateDecision.retryAfterSeconds));
      context.header('X-GEV-Tenant-Rate-Limited', 'true');
      return {
        ok: false,
        response: context.json(
          { error: 'Rate limit exceeded for evidence receipts', code: 'RATE_LIMITED' },
          429
        ),
      };
    }

    return { ok: true, caller: { tenantId, actorId, actor, role } };
  }

  // POST /api/economic/receipts — persist an immutable, chain-linked analysis receipt
  router.post('/receipts', async (context) => {
    const authResult = await authorize(context, ['operator', 'tenant_admin', 'platform_admin']);
    if (!authResult.ok) return authResult.response;

    const bodyResult = await readBoundedReceiptBody(context);
    if (!bodyResult.ok) return bodyResult.response;

    const parsed = AnalysisReceiptCreateRequestSchema.safeParse(bodyResult.data);
    if (!parsed.success) {
      return context.json(
        {
          error: 'Invalid analysis receipt payload',
          code: 'INVALID_INPUT',
          details: parsed.error.issues,
        },
        400
      );
    }

    const startedAtMs = options.clock.now();
    const intentId = crypto.randomUUID();
    const taskRef = context.req.header('X-Task-Ref') || 'economic-receipt-http';
    options.auditSink.intent({
      kind: GevEvents.AuditIntent,
      id: intentId,
      ts: new Date(startedAtMs).toISOString(),
      actor: authResult.caller.actor,
      action: 'economic.receipt.create',
      target: `tenant:${authResult.caller.tenantId}/receipt:${parsed.data.receipt_id ?? 'auto'}`,
      params: {
        analysis_kind: parsed.data.analysis_kind,
        ...(parsed.data.context_id ? { context_id: parsed.data.context_id } : {}),
        record_count: parsed.data.bundle.records.length,
      },
      task_ref: taskRef,
    });

    try {
      const receipt = options.evidenceReceiptStore?.createReceipt(
        authResult.caller.tenantId,
        parsed.data,
        authResult.caller.actorId,
        { auditIntentId: intentId, taskRef }
      );
      if (!receipt) {
        throw new Error('Evidence receipt store unavailable');
      }
      options.auditSink.outcome({
        kind: GevEvents.AuditOutcome,
        intent_id: intentId,
        ts: options.clock.iso(),
        status: 'ok',
        result: redactReceiptForAudit(receipt),
        duration_ms: Math.max(0, options.clock.now() - startedAtMs),
      });
      return context.json(receipt, 201);
    } catch (err) {
      options.auditSink.outcome({
        kind: GevEvents.AuditOutcome,
        intent_id: intentId,
        ts: options.clock.iso(),
        status: 'error',
        error: err instanceof Error ? err.message : String(err),
        duration_ms: Math.max(0, options.clock.now() - startedAtMs),
      });
      return mapReceiptError(context, err);
    }
  });

  // GET /api/economic/receipts — list tenant-scoped receipt summaries
  router.get('/receipts', async (context) => {
    const authResult = await authorize(context, [
      'operator',
      'tenant_admin',
      'platform_admin',
      'ai_copilot',
    ]);
    if (!authResult.ok) return authResult.response;

    const rawKind = context.req.query('analysis_kind');
    let analysisKind: ReturnType<typeof AnalysisKindSchema.parse> | undefined;
    if (rawKind !== undefined) {
      const parsedKind = AnalysisKindSchema.safeParse(rawKind);
      if (!parsedKind.success) {
        return context.json(
          { error: `Invalid analysis_kind query parameter '${rawKind}'`, code: 'INVALID_INPUT' },
          400
        );
      }
      analysisKind = parsedKind.data;
    }

    const contextId = context.req.query('context_id');
    const rawLimit = context.req.query('limit');
    const limit = rawLimit ? Number.parseInt(rawLimit, 10) : undefined;
    if (rawLimit !== undefined && (!Number.isInteger(limit) || (limit ?? 0) < 1)) {
      return context.json(
        { error: 'limit query parameter must be a positive integer', code: 'INVALID_INPUT' },
        400
      );
    }

    try {
      const receipts =
        options.evidenceReceiptStore?.listReceipts(authResult.caller.tenantId, {
          analysisKind,
          contextId,
          limit,
        }) ?? [];
      return context.json({ tenant_id: authResult.caller.tenantId, receipts }, 200);
    } catch (err) {
      return mapReceiptError(context, err);
    }
  });

  // GET /api/economic/receipts/chain/verify — verify full tenant receipt SHA-256 chain
  router.get('/receipts/chain/verify', async (context) => {
    const authResult = await authorize(context, [
      'operator',
      'tenant_admin',
      'platform_admin',
      'ai_copilot',
    ]);
    if (!authResult.ok) return authResult.response;

    try {
      const result = options.evidenceReceiptStore?.verifyTenantChain(authResult.caller.tenantId);
      if (!result) {
        return context.json(
          { error: 'Evidence receipt store unavailable', code: 'STORE_UNAVAILABLE' },
          503
        );
      }
      return context.json(result, result.status === 'valid' ? 200 : 409);
    } catch (err) {
      return mapReceiptError(context, err);
    }
  });

  // GET /api/economic/receipts/:receiptId — fetch verified immutable receipt
  router.get('/receipts/:receiptId', async (context) => {
    const authResult = await authorize(context, [
      'operator',
      'tenant_admin',
      'platform_admin',
      'ai_copilot',
    ]);
    if (!authResult.ok) return authResult.response;

    try {
      const receipt = options.evidenceReceiptStore?.getReceipt(
        authResult.caller.tenantId,
        context.req.param('receiptId')
      );
      return context.json(receipt, 200);
    } catch (err) {
      return mapReceiptError(context, err);
    }
  });

  // GET /api/economic/receipts/:receiptId/verify — cryptographic & provenance verification
  router.get('/receipts/:receiptId/verify', async (context) => {
    const authResult = await authorize(context, [
      'operator',
      'tenant_admin',
      'platform_admin',
      'ai_copilot',
    ]);
    if (!authResult.ok) return authResult.response;

    try {
      const verification = options.evidenceReceiptStore?.verifyReceipt(
        authResult.caller.tenantId,
        context.req.param('receiptId')
      );
      if (!verification) {
        return context.json(
          { error: 'Evidence receipt store unavailable', code: 'STORE_UNAVAILABLE' },
          503
        );
      }
      return context.json(verification, verification.valid ? 200 : 409);
    } catch (err) {
      return mapReceiptError(context, err);
    }
  });

  // GET /api/economic/receipts/:receiptId/claims/:claimId — claim-to-source tracing
  router.get('/receipts/:receiptId/claims/:claimId', async (context) => {
    const authResult = await authorize(context, [
      'operator',
      'tenant_admin',
      'platform_admin',
      'ai_copilot',
    ]);
    if (!authResult.ok) return authResult.response;

    try {
      const resolution = options.evidenceReceiptStore?.traceClaim(
        authResult.caller.tenantId,
        context.req.param('receiptId'),
        context.req.param('claimId')
      );
      return context.json(resolution, 200);
    } catch (err) {
      return mapReceiptError(context, err);
    }
  });

  // Explicitly refuse mutation/deletion of immutable receipts at the HTTP layer
  const rejectMutation = async (context: Context) => {
    const authResult = await authorize(context, ['operator', 'tenant_admin', 'platform_admin']);
    if (!authResult.ok) return authResult.response;
    context.header('Allow', 'GET');
    return context.json(
      {
        error: 'Analysis receipts are immutable and cannot be modified or deleted',
        code: 'RECEIPT_IMMUTABLE',
      },
      405
    );
  };
  router.put('/receipts/:receiptId', rejectMutation);
  router.patch('/receipts/:receiptId', rejectMutation);
  router.delete('/receipts/:receiptId', rejectMutation);

  return router;
}
