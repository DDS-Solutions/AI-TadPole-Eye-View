import type { ApprovalGate, GovernanceAuthority } from '@gev/contracts';
import { type SimClock, SystemClock } from '@gev/core';
import { TadpoleAgentEnvelope, TadpoleCapabilityIssuer } from './agentEnvelope.js';
import { PromptApprovalGate, UnavailableApprovalGate } from './approvalGate.js';
import type { AuditRetentionPolicy, TrustedAuditRetentionKey } from './auditRetention.js';
import { SqliteAuditSink } from './auditSink.js';
import { CapBudgetGovernor } from './budgetGovernor.js';
import { SqliteBudgetLedger } from './budgetLedger.js';
import {
  GOVERNANCE_SCHEMA_VERSION,
  openGovernanceDatabase,
  resolveGovernanceDbPath,
} from './governanceDb.js';
import {
  SignedApprovalGate,
  type SignedApprovalProvider,
  SqliteApprovalNonceStore,
  type TrustedApprovalKey,
} from './signedApproval.js';

import { SqliteBusinessContextStore } from './businessContextStore.js';
import { SqliteEvidenceReceiptStore } from './evidenceReceiptStore.js';
import { TadpoleConnectionLifecycle } from './tadpoleSessionLifecycle.js';
import { SqliteTenantLayerAccessStore } from './tenantLayerAccessStore.js';

export interface GovernanceRuntimeContext {
  clock: SimClock;
  auditSink: SqliteAuditSink;
  budgetGovernor: CapBudgetGovernor;
  budgetLedger: SqliteBudgetLedger;
  approvalGate: ApprovalGate;
  capabilityIssuer: TadpoleCapabilityIssuer;
  agentEnvelope: TadpoleAgentEnvelope;
  connectionLifecycle: TadpoleConnectionLifecycle;
  tenantLayerAccessStore: SqliteTenantLayerAccessStore;
  businessContextStore: SqliteBusinessContextStore;
  evidenceReceiptStore: SqliteEvidenceReceiptStore;
  startReaper(intervalMs?: number): { stop(): void };
  authority(): GovernanceAuthority;
  close(): void;
}

export interface GovernanceRuntimeContextOptions {
  clock?: SimClock;
  dbPath?: string;
  capUsd?: number;
  spentUsd?: number;
  warnThresholdPct?: number;
  auditSink?: SqliteAuditSink;
  budgetGovernor?: CapBudgetGovernor;
  budgetLedger?: SqliteBudgetLedger;
  approvalGate?: ApprovalGate;
  signedApproval?: {
    provider: SignedApprovalProvider;
    trustedKeys: readonly TrustedApprovalKey[];
    maxLifetimeMs?: number;
    clockSkewMs?: number;
  };
  auditIntegrity?: {
    trustedRetentionKeys?: readonly TrustedAuditRetentionKey[];
    retentionPolicy?: AuditRetentionPolicy;
  };
  tenantLayerAccessStore?: SqliteTenantLayerAccessStore;
  businessContextStore?: SqliteBusinessContextStore;
  evidenceReceiptStore?: SqliteEvidenceReceiptStore;
  credentialEncryptionKey?: Buffer;
}

export function createGovernanceRuntimeContext(
  options: GovernanceRuntimeContextOptions = {}
): GovernanceRuntimeContext {
  if (options.approvalGate && options.signedApproval) {
    throw new Error('Configure either approvalGate or signedApproval, not both');
  }
  const customLocalPorts = [options.auditSink, options.budgetGovernor, options.budgetLedger];
  if (customLocalPorts.some(Boolean) && !customLocalPorts.every(Boolean)) {
    throw new Error(
      'Custom local governance composition requires auditSink, budgetGovernor, and budgetLedger together'
    );
  }
  const clock = options.clock ?? new SystemClock();
  const dbPath = resolveGovernanceDbPath(options.dbPath);
  const opened = customLocalPorts.every(Boolean)
    ? undefined
    : openGovernanceDatabase({ dbPath, clock });
  const ownsAuditSink = options.auditSink === undefined;
  const ownsBudgetGovernor = options.budgetGovernor === undefined;
  const ownsBudgetLedger = options.budgetLedger === undefined;
  const auditSink =
    options.auditSink ??
    new SqliteAuditSink({
      clock,
      db: opened?.db,
      dbPath,
      trustedRetentionKeys: options.auditIntegrity?.trustedRetentionKeys,
      retentionPolicy: options.auditIntegrity?.retentionPolicy,
    });
  let budgetGovernor: CapBudgetGovernor;
  let budgetLedger!: SqliteBudgetLedger;
  try {
    budgetGovernor =
      options.budgetGovernor ??
      new CapBudgetGovernor({
        clock,
        dbPath,
        db: opened?.db,
        resolvedDbPath: opened?.dbPath,
        capUsd: options.capUsd,
        spentUsd: options.spentUsd,
        warnThresholdPct: options.warnThresholdPct,
      });
    budgetLedger =
      options.budgetLedger ??
      new SqliteBudgetLedger({
        clock,
        dbPath,
        db: opened?.db,
        trustedRetentionKeys: options.auditIntegrity?.trustedRetentionKeys,
        publishCommittedAudit: (entry) => auditSink.publishCommitted(entry),
      });
    budgetLedger.recoverExpired();
  } catch (error) {
    if (ownsBudgetLedger) {
      budgetLedger?.close();
    }
    if (ownsAuditSink) {
      auditSink.close();
    }
    opened?.db.close();
    throw error;
  }
  const ownsApprovalGate = options.approvalGate === undefined;
  let approvalGate: ApprovalGate;
  try {
    approvalGate =
      options.approvalGate ??
      (options.signedApproval
        ? createSignedApprovalGate(options.signedApproval, clock, dbPath, opened?.db)
        : process.env.NODE_ENV === 'production'
          ? new UnavailableApprovalGate(clock)
          : new PromptApprovalGate({ clock }));
  } catch (error) {
    if (ownsBudgetGovernor) {
      budgetGovernor.close();
    }
    if (ownsAuditSink) {
      auditSink.close();
    }
    throw error;
  }

  const database =
    opened?.db ??
    (options.auditSink as unknown as { db?: import('node:sqlite').DatabaseSync })?.db ??
    (options.budgetGovernor as unknown as { db?: import('node:sqlite').DatabaseSync })?.db;
  const tenantLayerAccessStore =
    options.tenantLayerAccessStore ??
    (database
      ? new SqliteTenantLayerAccessStore(database, clock, {
          encryptionKey: options.credentialEncryptionKey,
        })
      : (undefined as unknown as SqliteTenantLayerAccessStore));

  const businessContextStore =
    options.businessContextStore ??
    (database
      ? new SqliteBusinessContextStore(database, clock, {
          encryptionKey: options.credentialEncryptionKey,
          auditSink,
        })
      : (undefined as unknown as SqliteBusinessContextStore));

  const evidenceReceiptStore =
    options.evidenceReceiptStore ??
    (database
      ? new SqliteEvidenceReceiptStore(database, clock, {
          auditSink,
        })
      : (undefined as unknown as SqliteEvidenceReceiptStore));

  let closed = false;
  const activeReapers = new Set<NodeJS.Timeout>();

  const capabilityIssuer = new TadpoleCapabilityIssuer({ clock, auditSink });
  const agentEnvelope = new TadpoleAgentEnvelope(clock);
  const connectionLifecycle = new TadpoleConnectionLifecycle({
    clock,
    auditSink,
    budgetGovernor,
    capabilityIssuer,
    agentEnvelope,
  });

  // Immediately suspend active Tadpole sessions when STASIS trips, and propagate
  // ledger-triggered STASIS transitions (e.g. reserve/markInDoubt) to subscribers.
  let lastNotifiedStasis = budgetGovernor.state().stasis_active;
  const unsubStasis = budgetGovernor.subscribeStasis((event) => {
    lastNotifiedStasis = event.stasis_active;
    if (event.kind === 'stasis.entered') {
      connectionLifecycle.enterStasis(event.message ?? event.trip_code ?? 'STASIS_ACTIVE');
    }
  });
  const unsubAudit = auditSink.subscribe((entry) => {
    if (closed || entry.kind !== 'audit.outcome' || entry.status === 'ok') {
      return;
    }
    try {
      const govState = budgetGovernor.state();
      if (govState.stasis_active && !lastNotifiedStasis) {
        lastNotifiedStasis = true;
        budgetGovernor.notifyStasis({
          kind: 'stasis.entered',
          ts: clock.iso(),
          stasis_active: true,
          trip_code: (govState.last_trip?.code ??
            'BUDGET_BREACH') as import('@gev/contracts').TripCode,
          message: entry.error ?? 'Budget/ledger operation tripped STASIS',
          revision: budgetGovernor.stateRevision(),
        });
      }
    } catch {
      // Ignore if context is closing.
    }
  });

  return {
    clock,
    auditSink,
    budgetGovernor,
    budgetLedger,
    approvalGate,
    capabilityIssuer,
    agentEnvelope,
    connectionLifecycle,
    tenantLayerAccessStore,
    businessContextStore,
    evidenceReceiptStore,
    startReaper: (intervalMs = 30_000) => {
      const timer = setInterval(() => {
        if (closed) return;
        try {
          budgetLedger.recoverExpired();
        } catch {
          // Ignore transient errors if database is locked/busy
        }
      }, intervalMs);
      activeReapers.add(timer);
      return {
        stop: () => {
          clearInterval(timer);
          activeReapers.delete(timer);
        },
      };
    },
    authority: () => ({
      kind: budgetGovernor.isSharedAuthority() ? 'shared_sqlite' : 'process_local',
      authoritative: budgetGovernor.isSharedAuthority(),
      schema_version: GOVERNANCE_SCHEMA_VERSION,
      state_revision: budgetGovernor.stateRevision(),
    }),
    close: () => {
      if (closed) {
        return;
      }
      closed = true;
      unsubStasis();
      unsubAudit();
      for (const timer of activeReapers) {
        clearInterval(timer);
      }
      activeReapers.clear();
      if (ownsApprovalGate && approvalGate instanceof SignedApprovalGate) {
        approvalGate.close();
      }
      auditSink.close();
      budgetGovernor.close();
      budgetLedger.close();
      opened?.db.close();
    },
  };
}

function createSignedApprovalGate(
  options: NonNullable<GovernanceRuntimeContextOptions['signedApproval']>,
  clock: SimClock,
  dbPath: string,
  db?: import('node:sqlite').DatabaseSync
): SignedApprovalGate {
  const nonceStore = new SqliteApprovalNonceStore({ clock, dbPath, db });
  try {
    return new SignedApprovalGate({
      clock,
      provider: options.provider,
      trustedKeys: options.trustedKeys,
      nonceStore,
      maxLifetimeMs: options.maxLifetimeMs,
      clockSkewMs: options.clockSkewMs,
    });
  } catch (error) {
    nonceStore.close();
    throw error;
  }
}
