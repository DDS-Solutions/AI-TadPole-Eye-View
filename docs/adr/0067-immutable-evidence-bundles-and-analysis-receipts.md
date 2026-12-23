# ADR 0067: Immutable Evidence Bundles and Analysis Receipts

- **Status:** Accepted
- **Date:** 2026-12-22
- **Plan Reference:** `PLAN.md` §10 Task 13.2
- **Related ADRs:** ADR 0031, ADR 0035, ADR 0044, ADR 0052, ADR 0058, ADR 0066

## Context

Economic analyses across market, competition, comparison, workforce, and site-risk modules synthesize multi-source signals (`EconomicEvidenceBundle`), variable dictionaries, and deterministic scoring configurations. Before AI-Tadpole-OS agents or SMB operators rely on these signals, Task 13.2 requires durable, immutable analysis receipts that cryptographically anchor every claim to its underlying source IDs, observation vintages, variable dictionary versions, scoring configuration, code revision, and M1 `audit.intent` identifier—while strictly preserving tenant isolation and zero-coercion semantics for suppressed or unavailable estimates.

## Decision

1. **Versioned Receipt & Claim-Trace Contracts (`packages/contracts/src/evidenceReceipt.ts`):**
   - Define `ImmutableAnalysisReceiptSchema` (`gev.analysis.receipt.v1`, chain `gev.analysis.receipt.chain.v1`) capturing `receipt_id`, `tenant_id`, per-tenant monotonic `sequence`, `analysis_kind`, optional `context_id`, required `audit_intent_id`, `sources` (`SourceVintageRecord[]`), `variable_dictionaries` (`VariableDictionaryVersionRef[]`), `scoring_config` (`ScoringConfigSnapshot`), `code_revision` (`CodeRevisionMetadata`), `bundle` (`EconomicEvidenceBundle`), `claims` (`ClaimTraceLink[]`), signal-state counts, `warnings`, `disclaimer`, and SHA-256 digests (`bundle_sha256`, `payload_sha256`, `previous_chain_hash`, `chain_hash`).
   - Enforce zero-coercion at the schema boundary: `ClaimTraceLinkSchema` permits `numeric_value` only when `estimate_status === 'available'`, rejects numeric values (including `0`) on `suppressed`, `unavailable`, or `not_applicable` claims, and requires an explicit reason for suppressed/unavailable signals.
   - Enforce claim-to-evidence referential integrity at the contract boundary: every claim must reference an `evidence_id`, `source_id`, `variable_name`, and `estimate_status` present in `bundle.records`.

2. **Pure Domain Receipt Builder & Claim Tracer (`packages/economic/src/evidenceReceiptBuilder.ts`):**
   - Keep source/vintage extraction, claim derivation, claim-to-source verification, resolution (`resolveClaimToSource`), and M1 audit redaction (`redactReceiptForAudit`) strictly pure with zero I/O or wall-clock access (`SimClock` timestamps only).

3. **Governance SQLite Schema Migration v8 (`packages/governance/src/evidenceReceiptMigration.ts`):**
   - Bump `GOVERNANCE_SCHEMA_VERSION` from `7` to `8`.
   - Create `governance_analysis_receipts` keyed by `PRIMARY KEY (tenant_id, receipt_id)` and `UNIQUE (tenant_id, sequence)`.
   - Enforce database-level append-only immutability via SQLite triggers `governance_analysis_receipts_immutable_update` and `governance_analysis_receipts_immutable_delete` raising `ABORT` on any `UPDATE` or `DELETE`.

4. **Tenant-Scoped SHA-256 Receipt Chain & Store (`packages/governance/src/evidenceReceiptHash.ts`, `packages/governance/src/evidenceReceiptStore.ts`):**
   - Chain each tenant's receipts sequentially from a tenant-bound genesis digest `SHA256("gev.analysis.receipt.chain.v1:genesis:" + tenantId)` so receipts cannot be reordered, altered, or spliced across tenants.
   - Link every receipt to a real M1 `audit.intent` row in `audit_events`; fail closed (`INTEGRITY_ERROR`) if any digest, chain link, claim trace, or M1 audit linkage fails verification.
   - Refuse overwriting existing `receipt_id` values (`ALREADY_EXISTS`) and enforce strict tenant isolation on every read, verification, and claim trace.

5. **Protected HTTP Surface (`apps/server/src/routes/evidenceReceiptRoutes.ts`):**
   - Mount `/api/economic/receipts*` under `createEconomicRouter` behind `opsAuth`, tenant isolation, RBAC, kill-switch (`economic`), global/tenant STASIS (`423`), rate limits (`429`), 256 KiB bounded pre-parse payload checks (`413`), and `Cache-Control: no-store`.
   - Reject `PUT`, `PATCH`, and `DELETE` on `/api/economic/receipts/:receiptId` with `405 Method Not Allowed` (`RECEIPT_IMMUTABLE`).

## Consequences

- Every persisted economic analysis receipt is tamper-evident, tenant-isolated, linked to the hash-chained M1 audit log, and independently verifiable in `< 10ms p95`.
- Suppressed and unavailable statistical estimates can never be silently coerced to zero inside evidence bundles or claim traces.
