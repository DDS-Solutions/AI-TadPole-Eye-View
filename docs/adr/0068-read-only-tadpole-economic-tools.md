# ADR 0068: Read-Only Tadpole Economic Operator Tools

- **Status:** Accepted
- **Date:** 2026-12-22
- **Plan Reference:** `PLAN.md` §10 Task 13.3
- **Related ADRs:** ADR 0031, ADR 0032, ADR 0038, ADR 0050, ADR 0053, ADR 0054, ADR 0066, ADR 0067

## Context

Tasks 13.1 and 13.2 added encrypted, tenant-isolated `BusinessContext` persistence (Schema v7) and immutable SHA-256-chained evidence bundles and analysis receipts (Schema v8). AI-Tadpole-OS agents now need read-only operator tools to inspect tenant context metadata, list and cryptographically verify analysis receipts, and trace individual claims back to their underlying source variables and vintages—without ever bypassing identity, tenant isolation, capability scope intersection, per-tenant read quotas, budget/STASIS controls, required provenance, or prompt-injection defenses.

## Decision

1. **Four Read-Only Economic Tool Contracts (`packages/contracts/src/tadpoleEconomicToolSchemas.ts`, `toolRegistry.ts`, `toolSurfaces.ts`, `mcpPresentation.ts`):**
   - Register four non-mutating, non-destructive, idempotent tools (`is_mutating: false`, `is_dangerous: false`, `readOnlyHint: true`, required scope `read.telemetry`, enabled on `mcp` surface only):
     - `list_business_contexts`: returns non-sensitive `BusinessContextMetadata` only (never decrypting or exposing SMB revenue, employee counts, or private business names).
     - `list_evidence_receipts`: returns tenant-scoped `AnalysisReceiptSummary` listings filterable by `analysis_kind`, `context_id`, and bounded `limit`.
     - `verify_evidence_receipt`: cryptographically verifies a specific tenant receipt (or full tenant SHA-256 receipt chain) and returns digests, signal-state counts, M1 `audit_intent_id`, and sanitized warnings.
     - `trace_evidence_claim`: traces a `claim_id` inside a verified receipt back to its underlying `EconomicEvidenceRecord`, `SourceVintageRecord`, `VariableDictionaryVersionRef`, `receipt_chain_hash`, and `audit_intent_id` while preserving zero-coercion semantics for suppressed/unavailable estimates.

2. **Uniform Quota, Budget, STASIS, Kill-Switch & Provenance Enforcement (`packages/ops-mcp/src/economicToolGovernance.ts`, `packages/ops-mcp/src/tadpoleEconomicTools.ts`):**
   - Route all four tools through the single `GovernedToolExecutor` pipeline shared by stdio MCP and authenticated HTTP MCP (`2026-07-28`), enforcing OAuth + Tadpole `CapToken` scope intersection, global and per-tenant STASIS fail-closed denial, economic kill-switch checks, non-zero budget availability checks, and per-tenant UTC daily read quotas (`consumeDailyBudget` + `utcDayKey(clock.now())`).
   - Attach validated `DataProvenance` (`DataProvenanceSchema`), current tenant `quota` snapshot, and `ECONOMIC_LEGAL_DISCLAIMER` to every response.

3. **Untrusted-Content & Prompt-Injection Defense (ADR 0054):**
   - Pass all untrusted free-text fields (`change_reason`, `warnings`, `claim_text`, `evidence_record.label`, `suppression_or_unavailable_reason`, `disagreement.delta_description`, `attribution`) through `sanitizeEconomicText` (`evaluatePromptSafety(..., { mode: 'neutralize' })`) before returning tool results to Tadpole/LLM contexts, emitting paired M1 `security.prompt_injection_neutralized` audit records whenever hostile instructions are detected.

## Consequences

- Read-only Tadpole economic queries share one governed execution path across stdio and HTTP MCP with `< 10ms p95` dispatch latency, zero plaintext SMB PII exposure, and full official MCP Inspector/Conformance coverage (17 tools, 0 schema errors).
