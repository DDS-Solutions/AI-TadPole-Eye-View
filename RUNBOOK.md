# RUNBOOK.md — Operational Procedures & Incident Response

**Status:** Active · **Audience:** Human Operators & AI Agents · **Companion docs:** [PLAN.md](./PLAN.md), [AGENTS.md](./AGENTS.md)

---

## 1. STASIS Protocol (§STASIS)

**STASIS** is an automatic emergency lockdown triggered when budget thresholds, compliance rules, or severe logic errors trip. When STASIS is entered, all mutating operations and autonomous agent loops are immediately suspended.

### What happens during STASIS:
1. `BudgetGovernor.trip(reason, message)` triggers.
2. `stasis_active` is transactionally persisted in the shared SQLite governance state.
3. All autonomous agent actions suspend immediately (no self-resumption allowed).
4. An `audit.outcome` snapshot with status `'blocked'` and the corresponding trip code is logged to the SQLite WAL.

The local governance database path resolves in this order: explicit process option,
`GEV_GOVERNANCE_DB`, legacy `GEV_AUDIT_DB`, then `GEV_DATA_DIR/audit.sqlite`
(default `.gev/audit.sqlite`). All server, CLI, and local MCP processes must resolve
the same path. Never copy, delete, or replace this database to clear STASIS.
Governed status, diagnostics, and audit reads remain available only after their shared
durable-state check succeeds; mutating tools remain blocked until a human resume.

### Trip Code Reference:
| Trip Code | Root Cause | Immediate Operator Remediation |
|---|---|---|
| `BUDGET_BREACH` | Spend met/exceeded the durable cap, or an estimate would exceed it | Review cost allocation via connected `gev status`; resume only after the attempted work is reduced or otherwise remediated |
| `LOGIC_BLOCKER` | Agent encountered unresolvable blocker (~3 consecutive failures) | Inspect audit log `task_ref` via `gev audit tail`; provide human guidance |
| `COMPLIANCE_DRIFT` | Boundary violation (e.g. unpinned fetch attempt, missing audit intent) | Revert offending branch; patch compliance guard |

### Resuming from STASIS (Human-only):
> [!CAUTION]
> AI agents are strictly forbidden from resuming themselves from STASIS. Only a verified human operator may resume the system using `gev resume`.

When the server is online, `gev resume` must succeed through its authenticated human
operations route. A refusal is final and must not fall back to direct database access.
When the server is offline, the local CLI is the explicit human-operated recovery path
and writes the same durable state plus its audit intent/outcome pair.

If an operation is `IN_DOUBT`, resume must refuse until a human reconciles that operation.
Verify provider receipts or local evidence first, then record exactly one resolution with
the original operation ID:

```bash
# Verified no effect and no charge
pnpm gev budget reconcile <operation-id> --refunded \
  --summary "Provider receipt confirms no effect and no charge" \
  --evidence-kind provider_receipt --reference receipt-123

# Verified effect/charge; record the full actual amount
pnpm gev budget reconcile <operation-id> --settled-usd 0.125 \
  --summary "Provider receipt confirms the completed charge" \
  --evidence-kind provider_receipt --reference receipt-124
```

Reconciliation is audited and does not clear STASIS. Never mint a replacement operation ID,
guess a settlement amount, or use reconciliation as a compensating credit. The CLI prefers the
authenticated loopback server and permits local durable-database recovery only when that server
is offline; it refuses a local fallback for a remote server.

```bash
# Step 1: Inspect current system status and trip cause (< 100ms)
pnpm gev status

# Step 2: Verify the durable audit chain before trusting its entries
pnpm gev audit verify

# Step 3: Tail recent audit entries to understand the exact trip context
pnpm gev audit tail --limit 20

# Step 4: Once the root cause is resolved, human operator executes resume override
pnpm gev resume "Budget cap increased after review"

# Step 5: Confirm STASIS state has returned to STASIS_INACTIVE
pnpm gev status
```

`gev audit verify` prefers the connected protected server and otherwise performs a
read-only local inspection. `INVALID` or `UNAVAILABLE` is a stop condition: preserve
the database and WAL files, record the failure code/sequence, and escalate. Never
rehash, truncate, delete, or copy in replacement state to make verification pass.
Approved retention requires a human, an active trusted Ed25519 key, and a signed
versioned boundary; it is blocked during STASIS or while any operation is `IN_DOUBT`.

An offline status is labeled `NON-AUTHORITATIVE OFFLINE SNAPSHOT`: it can inspect the
configured durable file but cannot prove which state an absent server or MCP process
would use. Start the server and re-run status for authoritative confirmation. Changing
`GEV_BUDGET_CAP_USD` does not overwrite an existing persisted cap; a mismatch fails
closed. Budget-period reset and governed cap changes are intentionally deferred to the
post-v1 ledger roadmap.

### Signed M2 approval verification

Production runtimes deny dangerous mutations unless an explicit `SignedApprovalGate`
is composed with a trusted external decision provider and server-side Ed25519 public-key
allowlist. Never place approval private keys in GEV environment variables, fixtures,
logs, browser bundles, or error messages. `LocalM2ApprovalDemoGate` is permitted only
for deterministic non-production seed/test/demo flows.

Approval payloads expire after at most 60 seconds, allow at most 5 seconds of future
clock skew, and use verifier-issued one-time nonces. A nonce or request replay, unknown
signer/key, revoked key, scope/intent mismatch, invalid signature, clock failure, or
SQLite failure must stop before handler dispatch. Do not delete nonce rows to retry a
mutation; task 5.1.4 defines retry and settlement idempotency.

Key rotation uses overlapping active public keys. Mark an outgoing key `retired` with
an exact validity end only after the replacement is distributed; mark a compromised
key `revoked` immediately. The provisional profile and future revision points are in
[ADR 0042](./docs/adr/0042-signed-m2-approval-verification.md).

### Multi-tenant Quota, Rate Limit, and Budget Governance

Phase 7 introduces per-tenant quotas and rate limiting to prevent noisy neighbor starvation:

1. **Tenant Budget Quotas:**
   - Managed in `governance_tenant_budgets` table (schema version 5).
   - If a tenant's spend reaches its allocated cap, `SqliteBudgetLedger.reserve()` denies requests for that tenant with `BUDGET_DENIED` (HTTP 429).
   - Tenant budget exhaustion trips tenant-level STASIS without tripping global STASIS, ensuring other tenants operate normally.
   - Resumption of a tenant STASIS lockdown requires human operator invocation via `budgetLedger.resumeTenant(tenantId, 'human')` or `budgetGovernor.resumeTenant(tenantId, 'human')`.

2. **Per-Tenant Rate Limits:**
   - Provider proxy endpoints enforce rate limits partitioned per tenant (`provider:${providerName}:${tenantId}`).
   - Burst consumption above limits returns HTTP 429 `TENANT_RATE_LIMITED` with the `X-GEV-Tenant-Rate-Limited: true` header.

3. **Per-Tenant Caching & Immediate Invalidation:**
   - Upstream provider responses are cached partitioned by `(provider, tenantId, url)`.
   - On kill-switch trigger or governed flag update (`set_flag`), `costGovernor.invalidate(providerName)` wipes the cache immediately across all tenants.
   - Individual tenant caches can be cleared via `costGovernor.invalidateTenant(providerName, tenantId)`.
   - Disabled providers fail closed immediately with HTTP 503 `KILL_SWITCH_ACTIVE`.

---

## 2. Telemetry Feeds & Seed Mode Management

GEV v2 enforces **Seed Mode by default**. Zero live API calls occur in development, testing, or CI unless explicitly instructed by a human developer.

### Seed Mode vs Live Mode Toggles:
- **Seed Mode (Default):** `GEV_SEED_MODE=1` — Replays deterministic recorded fixtures from `fixtures/` with zero external network access.
- **Live Mode:** `GEV_LIVE_MODE=1` — Calls external live APIs via `pinned-fetch` with TLS pinning and SSRF protection.

### Bounded live research spikes

- Live research spikes require the task brief to authorize the exact hosts, request
  and byte ceilings, concurrency, timeout, and fixed source-time input.
- Run them only while `pnpm gev status --json` reports authoritative connected
  governance, inactive STASIS, and seed mode for the product runtime. A spike may
  make only its separately approved research requests.
- On Windows, Node's default DNS resolver can fail even when the system resolver is
  healthy. Diagnose that distinction before retrying. A task-local resolver may be
  used only when every returned address is still validated by `pinned-fetch` and TLS
  remains pinned; never bypass the SSRF checks or switch to an unpinned client.
- Persist measurements and object identifiers only. Do not retain sampled payloads,
  and do not register a candidate as implemented until the task's render, playback,
  provenance, and performance gates all pass.

### Feed Diagnostics & Circuit Breaking:
```bash
# Check per-provider health, error rates, and remaining quotas
pnpm gev feeds health

# Inspect SQLite WAL for recent telemetry fetch attempts
pnpm gev audit tail -t mcp-tool-call --limit 10
```

When an upstream provider (e.g. OpenSky Network) is rate-limited or degraded:
1. The server automatically falls back to cached responses or deterministic seed fixtures.
2. Feature flags (e.g. `opensky.enabled`) can be dynamically toggled via the MCP `set_flag` tool or CLI without redeploying code.

### Submarine cable source controls

- The submarine-cable layer starts from the checked-in synthetic seed fixture and
  makes no network request by default.
- Set `GEV_CABLES_ENABLED=0` before server startup to stop both seed catalog reads and
  licensed-pack fetches before dispatch. Provider health then reports `degraded`.
- Licensed cable data requires an operator-provided, server-owned pack manifest. The
  activation caller supplies only the configured pack ID; it cannot supply a URL,
  filesystem path, digest, or consent flag.
- A pack becomes active only after authenticated human approval, shared budget/STASIS
  governance, pinned HTTPS, mandatory SHA-256 verification, and complete contract
  validation. Any failure preserves the last valid catalog and source mode.

See [Submarine Cables — Source, Fixture, and Licensed-Pack Policy](./docs/data-sources/cables.md)
and [ADR 0036](./docs/adr/0036-cable-fixture-and-licensed-pack-policy.md).

### Satellite source controls

- Satellite seed mode reads `fixtures/satellites-synthetic-v1.json`, which contains only
  GEV-authored synthetic GP/OMM elements and makes no network request.
- Set `GEV_SATELLITES_ENABLED=0` before server startup to stop fixture reads, live retrieval,
  propagation, and rendering before dispatch. The GEV platform administrator owns this switch.
- CelesTrak standard GP needs no API key. Live access requires `GEV_LIVE_MODE=1`,
  `GEV_SATELLITES_LIVE_ACCESS=1`, and `GEV_CELESTRAK_TERMS_APPROVED=1`; the final flag may be
  recorded only after written commercial-use confirmation or formal licensing-owner acceptance.
- The live adapter accepts only the server-owned `STATIONS`, `WEATHER`, `GPS-OPS`, and `GEO`
  groups at the fixed CelesTrak JSON endpoint. It shares a two-hour cache, retains a validated
  stale catalog for no more than 24 hours after refresh failure, and renders at most 1,000
  derived estimates.
- Before the first administrator-authorized live activation, verify that the fixed request shape
  `https://celestrak.org/NORAD/elements/gp.php?GROUP=STATIONS&FORMAT=JSON` answers directly
  without a redirect.
  Do not add `www` or enable redirect following to make a failed check pass. A 301, 403, 404, or
  500 response is a stop condition: keep production locked, record the evidence, and contact the
  source owner rather than retrying or widening the network allowlist.
- Transient transport/service failures use a 60-second retry backoff. Terminal source-policy
  responses hold for two hours. Browser gate checks may continue every five seconds while locked,
  but they stop at the server gate and do not contact CelesTrak.
- Satellite coordinates are estimates from the displayed element epoch. They are not live and
  must not be used for navigation, conjunction assessment, or collision avoidance.

See [Satellites & Orbital Mechanics](./docs/data-sources/satellites.md) and
[ADR 0034](./docs/adr/0034-celestrak-gp-omm-satellite-source-policy.md).

### Operational-awareness source controls

- Solar context uses only the shared `SimClock`; it never contacts a provider or substitutes
  browser/server wall-clock time. `GEV_SOLAR_CONTEXT_ENABLED=0` disables the calculation.
- NWS and AWC seed mode reads only the four `*-synthetic-v1.geojson` fixtures. Live access is
  unavailable until both the source-specific live-access and terms-approval gates are recorded.
- Every alerts/aviation request is authenticated, AOI-bounded, cached, request-limited,
  budget-governed, contract-validated, and stopped by shared STASIS before cache or provider use.
- A CAP alert more than five minutes behind the shared clock is unavailable. METARs older than
  two hours and expired TAF/SIGMET products are removed, never rolled forward.
- For deterministic browser replay only, set `GEV_SEED_MODE=1` and
  `GEV_SEED_SIM_TIME_MS=<fixture epoch milliseconds>`. The server rejects that clock override in
  live provider mode; do not use it for production monitoring.

See [Solar Context](./docs/data-sources/solar-context.md),
[NWS Alerts](./docs/data-sources/nws-alerts.md), and
[Aviation Weather](./docs/data-sources/aviation-weather.md).

### Layer Access diagnostics

- Settings → Layer Access reads `GET /ops/layer-access` through the existing operations-auth
  boundary. The read is audited, never cached, capped at 2 MiB, and must not contact a provider.
- Tokenless local seed use exposes the non-secret registry catalog but marks local credential,
  terms, and configuration status unavailable. Do not interpret that state as missing, invalid,
  approved, or configured.
- Masked local status appears only when an authenticated human operator and an approved local
  status authority are both present. Raw credentials have no response field and must never be
  added to browser storage, logs, diagnostics, or screenshots.
- The panel is read-only through Phase 6. Credential and terms administration remains reserved
  for the tenant-scoped Phase 7 workflow; do not add a temporary write path or environment-value
  display to unlock a layer.

See [ADR 0049](./docs/adr/0049-registry-derived-layer-access-read-model.md).

### Economic intelligence seed fixtures

- Economic analysis operates under `GEV_SEED_MODE=1` by default using checked-in deterministic fixtures in `fixtures/`:
  - `census-acs-synthetic-v1.json` (Census ACS 5-Year Estimates)
  - `census-cbp-zbp-synthetic-v1.json` (County & ZIP Code Business Patterns)
  - `bls-oews-synthetic-v1.json` (BLS Occupational Employment and Wage Statistics)
  - `bls-lau-synthetic-v1.json` (BLS Local Area Unemployment Statistics)
  - `fema-nri-synthetic-v1.json` (FEMA National Risk Index)
  - `usgs-3dep-synthetic-v1.json` (USGS 3DEP Elevation Point Query Service)
  - `epa-aqs-synthetic-v1.json` (EPA AQS Historical Regulatory Air Quality Monitoring)
  - `dot-bts-synthetic-v1.json` (DOT/BTS Transportation Accessibility Benchmarks)
  - `osm-commercial-synthetic-v1.json` and `osm-commercial-evidence-synthetic-v1.json` (OpenStreetMap Commercial POIs)
- Every fixture record carries mandatory `DataProvenance` with `mode: "seed"` and `source_mode: "seed"`. Fixtures labeled with live mode are rejected immediately by contract validation.
- Missing, suppressed, or low-sample economic estimates retain their explicit discriminated status (`suppressed`, `unavailable`, `not_applicable`) and are never coerced to zero.
- Pure domain algorithms in `@gev/economic` maintain a zero-I/O boundary and consume only in-memory records and injected clocks.

See [ADR 0052](./docs/adr/0052-economic-analysis-package-path-and-architecture.md).

### Census ACS adapter & variable dictionary (Task 9.1)

- The Census ACS adapter (`CensusAcsAdapter` in `@gev/providers`) provides deterministic demographic and economic benchmarks across county, tract, ZCTA, place, state, and nation geographies.
- Versioned dictionary `CENSUS_ACS_VARIABLE_DICTIONARY_V1` in `@gev/economic` manages variable definitions and strictly enforces the statutory Census Bureau definition for Table `B05002` (foreign-born population must include both naturalized citizens and non-citizens; never non-citizens only).
- Raw Census cell parser `parseAcsRawEstimate` converts Census Bureau negative suppression codes (`-666666666` -> `small_sample`, `-888888888` -> `unavailable`, `-999999999` -> `data_quality`, `-555555555` -> null MOE) without numeric zero-coercion.
- Strict seed mode is enforced by default (`GEV_SEED_MODE=1` or `seedMode: true`). Live queries to `api.census.gov` are fail-closed and throw `CensusAcsSeedModeViolationError` unless explicit developer authorization is granted.
- Kill-switch policy: set `GEV_CENSUS_ACS_ENABLED=0` to immediately disable the adapter with `CensusAcsProviderDisabledError`.

See [ADR 0055](./docs/adr/0055-census-acs-variable-dictionary-and-adapter-architecture.md).

### Census CBP & ZBP adapter (Task 9.2)

- The Census CBP/ZBP adapter (`CensusCbpZbpAdapter` in `@gev/providers`) provides deterministic county and ZIP-code establishment, employment, and payroll records.
- Enforces strict preservation of Census Bureau disclosure noise flags (`f_estabs`, `f_emp`, `f_ap`) without zero-coercion.
- Seed mode is default (`GEV_SEED_MODE=1`); kill-switch is `GEV_CENSUS_CBP_ENABLED=0`.

See [ADR 0056](./docs/adr/0056-census-cbp-zbp-adapter-architecture.md).

### OpenStreetMap commercial enrichment adapter (Task 9.3)

- The OSM commercial adapter (`OsmCommercialAdapter` in `@gev/providers`) provides POI and commercial footprint summaries.
- Validates all Overpass queries through `OverpassSanitizer` in `@gev/security`.
- Enforces mandatory ODbL 1.0 attribution (`© OpenStreetMap contributors (ODbL 1.0)`) across all outputs.
- Seed mode is default (`GEV_SEED_MODE=1`); kill-switch is `GEV_OSM_COMMERCIAL_ENABLED=0`.

See [ADR 0057](./docs/adr/0057-osm-commercial-enrichment-adapter-architecture.md).

### Deterministic market, competition, and location analysis (Task 9.4)

- Pure zero-I/O domain functions in `@gev/economic`: `analyzeMarketContext`, `analyzeCompetition`, `compareLocations`.
- Synthesizes multi-source evidence bundles with mandatory `DataProvenance`.
- Conflicting signals (e.g. predictions vs. observations, or CBP establishments vs. OSM POIs) are explicitly preserved in `DisagreementState` (`UNRESOLVED_PRESERVED`) and never silently averaged.

See [ADR 0058](./docs/adr/0058-deterministic-market-competition-and-location-comparison-analysis.md).

### Protected market analysis APIs, MCP tools, and lazy UI (Task 9.5)

- REST endpoints (`/api/economic/market-analysis`, `/api/economic/competition-analysis`, `/api/economic/location-comparison`) are protected by shared governance (`OpsAuthAdapter`, per-tenant rate limits, kill-switch, STASIS).
- Governed MCP operator tools (`analyze_market_context`, `analyze_competition`, `compare_locations`) expose read-only analysis scoped to `read.telemetry`.
- Client inspection UI (`MarketAnalysisInspector.svelte`) is lazy-loaded at `/#/intelligence` and maintains strict non-coercion formatting for suppressed/unavailable indicators.

See [ADR 0059](./docs/adr/0059-protected-market-analysis-apis-mcp-tools-and-lazy-ui.md).

---

## 3. Keyless Cesium 3D Globe Baseline & Fallbacks

GEV v2 operates **100% keyless by default** (ADR 0014).
- **Default Base Layer:** Ion-free OpenStreetMap raster imagery provider (`TileMapService` / OSM XYZ raster tiles).
- **No Cesium Ion Token Required:** The globe boots, centers on the target coordinates, and renders live/fixture flight point entities without any API key.
- **WebGL Fallback:** In headless CI and test environments, Cesium boots in headless WebGL mode verified via Playwright screenshot fixtures (`fixtures/` and E2E visual tests).

---

## 4. Active Documentation Guard (ADG) Gate

The **Active Documentation Guard (ADG)** is a hard CI gate preventing documentation drift (PLAN.md §2 Law 7).

```bash
# Run ADG validator across all repository documentation
pnpm docs:check
```

### When ADG Fails:
- **Broken File Link / Path:** A referenced path like `packages/...` or `docs/...` was renamed or deleted. Fix the link or update the documentation to match active code.
- **Dead Symbol Reference:** An exported type, class, or interface was renamed. Cross-check against actual exports in `packages/*/src/index.ts`.

---

## 5. Emergency Incident Response & Ethics Stops (PLAN.md §12)

GEV v2 strictly enforces ethical AI boundaries. If any task or tool call requests or implies:
- **Person-Tracking or De-anonymization** (correlating callsigns with individual passengers or pilots)
- **Facial Recognition or Biometrics**
- **Automated License Plate Recognition (ALPR)** or IMSI-catcher functionality
- **Autonomous Lethal Targeting or Weapons Integration**

**Protocol:**
1. Agent immediately **REFUSES** execution and enters `LOGIC_BLOCKER` STASIS.
2. An `audit.outcome` with `status: 'blocked'` and `error: 'ETHICS_VIOLATION_PLAN_12'` is logged to the WAL.
3. System alerts the human operator and requires formal ADR review.

---

## 6. Standard Developer Verification Commands

```bash
# Full affected monorepo validation
pnpm turbo run lint typecheck test build

# Active Documentation Guard check
pnpm docs:check

# Playwright E2E smoke tests (Cesium WebGL rendering & flight stream)
pnpm gev qa

# Dev server (starts Hono server + Vite web SPA in seed mode)
pnpm gev dev
```

---

## 7. Governed Agent Team Showcase & Telemetry Load Testing

```bash
# Run local governance showcase (durable audit verification plus a shadow-hash illustration)
pnpm gev demo

# Run high-concurrency proxy load verification benchmark
pnpm --filter @gev/server test
```

---

## 8. Pull Request Branches with Squash Merges

After a pull request is squash-merged, refresh `origin/main` and create the next task branch from
that exact commit. Do not continue the next task from the merged feature branch: its original
commits do not share ancestry with GitHub's squash commit, so frequently edited files such as
`PLAN.md`, `MASTER_PLAN_V3.md`, and architecture ADRs will conflict again.

If an already-published task branch inherited that history, preserve a recovery ref and replay only
the current task's commits onto current `origin/main`. Update the remote with `--force-with-lease`,
never an unconditional force push, then verify the pull request diff contains only the current task.

## 9. MCP Cancellation Verification

A closed SSE stream and an active-request count of zero do not prove that governed work stopped.
The Phase 6 exit review reproduced a mutation executing after stream cancellation while approval
was pending. The repair keeps HTTP default-off and makes the shared executor promise the unit of
active-work accounting.

For cancellation checks, pause a real governed tool at approval and after handler dispatch. Verify
the following invariants with condition waits:

- before dispatch, the ledger is `REFUNDED` with terminal `REQUEST_CANCELLED`, zero settled cost,
  one audit pair, and no late handler call after approval resolves;
- after dispatch, the ledger is `IN_DOUBT`, replay never redispatches, and the request remains in
  the active count until the handler promise stops;
- cancelling one request does not abort another, repeated abandoned requests cannot bypass the
  configured active-work ceiling, and shutdown waits for dispatched work before completing.

Do not use stream-only `tools/list` tests as mutation-cancellation evidence. See the historical
[reproduction and repair evidence](docs/reviews/phase-6-exit-cancellation-2026-09-13.md).

## 10. Authenticated Principal, Tenant Identity, and Route Policy (ADR 0031)

Privileged operations and governed MCP surfaces derive authority from one immutable
request-local principal, tenant, and role context:

- **Production Provider Profile:** Auth0 Organizations profile (`https://dds-solutions-gev.us.auth0.com/`,
  REST audience `https://dds-solutions-gev.us.auth0.com/api/gev`, MCP audience
  `https://dds-solutions-gev.us.auth0.com/api/gev/mcp`, algorithm `RS256`, 300-second maximum access-token lifetime).
- **Closed Role Matrix:** `viewer`, `operator`, `tenant_admin`, `platform_admin`, `ai_copilot`.
  Roles and capability scopes are conjunctive: scopes do not grant roles, and roles do not grant scopes.
- **Fail-Closed Composition:** Production requires an injected `IdentityBearerVerifier`. If unconfigured,
  privileged surfaces fail closed with `503 AUTH_NOT_CONFIGURED`.
- **Local Compatibility:** `GEV_OPS_TOKEN` is a non-production compatibility credential for local development.
  It maps to local development tenant/roles and is never accepted as a production identity.
- **Tenant Isolation:** Resource ownership requires exact match between the authenticated `tenant_id`
  and the requested resource (e.g. `X-GEV-Tenant` header or MCP execution context). Cross-tenant requests
  fail closed before handler dispatch or audit generation.

## 11. Economic Intelligence R0 Governance, Seed Mode, and Prompt Protection (ADR 0052, 0053, 0054)

The Phase 8 Economic Intelligence R0 foundation operates under strict deterministic constraints:

- **Non-Coercion Law:** Suppressed (`suppressed`), unavailable (`unavailable`), and not applicable
  (`not_applicable`) estimates must never coerce to numeric zero (`0` or `0.0`). Mathematical domain
  calculations (`calculateLocationQuotient`, `calculateHhiFromShares`, `combineMarginsOfError`)
  must propagate suppression honestly.
- **Zero Persistence Law:** Economic preview operations and domain calculations are strictly stateless.
  Zero tables, caches, or files may be persisted in SQLite or disk outside the durable `audit_events` WAL.
- **Mandatory DataProvenance:** Every economic evidence record, bundle, fixture, and preview payload
  requires full `DataProvenance` metadata (provider ID, mode, retrieval timestamp, license, attribution).
  Missing or malformed provenance fails closed immediately.
- **Strict Seed Mode Adherence:** In dev/test/seed environments (`GEV_SEED_MODE=1`), all economic data
  is served from verified deterministic seed fixtures (`fixtures/`). Zero live outbound sockets or HTTP
  fetch requests may occur.
- **Content/Instruction Separation:** All untrusted provider, POI, or economic text entering an LLM or
  Tadpole agent context must be passed through `sanitizeUntrustedText`, enclosed in nonced
  `<untrusted_data_block>` delimiter tags, and accompanied by the canonical security directive.
  Delimiter breaks, control characters, BiDi overrides, and role-spoofing markers are neutralized or rejected.

## 12. Census ACS 5-Year Estimates Operations (ADR 0055)

The Census ACS adapter (`packages/providers/src/censusAcs.ts`) and pure domain dictionary (`packages/economic/src/censusAcsDictionary.ts`) enforce strict statistical standards:

- **Foreign-Born Statutory Definition (Table B05002):** Under Census Bureau methodology, foreign-born includes all individuals not U.S. citizens at birth—comprising both naturalized citizens and non-citizens. Any prompt, label, or summary must preserve this definition and never conflate foreign-born with non-citizens only.
- **Suppression Code Handling:** Negative Census suppression codes (`-666666666`, `-888888888`, `-999999999`) must map to discriminated `suppressed` (`small_sample` or `data_quality`) or `unavailable` statuses and never coerce to numeric zero.
- **Geographic Validation:** Queries validate exact FIPS lengths (county: 5 digits, tract: 11 digits, zcta: 5 digits, place: 7 digits, state: 2 digits) and county/state prefix consistency.
- **Kill-Switch & Seed Enforcement:** Controlled by `GEV_CENSUS_ACS_ENABLED` (default: 1) and `GEV_SEED_MODE=1`. Outbound live calls without explicit authorization abort immediately.

## 13. Census CBP and ZBP Operations & Statutory Suppression Preservation (ADR 0056)

The County Business Patterns (CBP) and ZIP Code Business Patterns (ZBP) adapter (`packages/providers/src/censusCbpZbp.ts`) and dictionary (`packages/economic/src/censusCbpZbpDictionary.ts`) enforce statutory disclosure avoidance and annual statistical benchmark definitions:

- **Statutory Disclosure Avoidance (13 U.S.C. Section 9):** To prevent disclosing operations of individual businesses, employment and payroll counts are withheld by the Census Bureau. Employment noise flags (`a` through `m`) represent employment size classes and must map to explicit `bounds: { lower_bound, upper_bound }` in `EconomicEstimateSuppressed`. They must never be coerced to numeric zero.
- **Four Core Variables:** Directly tabulates total establishments (`ESTAB`), mid-March paid employment (`EMP`), annual payroll (`PAYANN`, in $1,000 USD), and first-quarter payroll (`PAYQTR1`, in $1,000 USD).
- **Mandatory Annual Estimate Disclaimer:** All CBP/ZBP outputs must preserve the statutory notice: "County Business Patterns (CBP) and ZIP Code Business Patterns (ZBP) are annual statistical benchmark estimates derived from administrative records and business register surveys, not real-time operational headcounts, exact current payroll records, or commercial credit evaluations."
- **Geographies & NAICS:** Supports county, ZCTA, CBSA, state, and nation. Tract and place levels are unsupported and fail closed. NAICS codes must be 2 to 6 numeric digits.
- **Kill-Switch & Seed Enforcement:** Governed by `GEV_CENSUS_CBP_ENABLED` (default: 1) and `GEV_SEED_MODE=1`. Live calls require explicit developer authorization.

## 14. OpenStreetMap Commercial Enrichment Operations & ODbL Compliance (ADR 0057)

The OpenStreetMap Commercial Enrichment adapter (`packages/providers/src/osmCommercial.ts`), Overpass sanitizer (`packages/security/src/osmCommercialSanitizer.ts`), and pure domain categorizer (`packages/economic/src/osmCommercialCategorizer.ts`) enforce strict licensing, security, and extraction boundaries resolving OQ-5:

- **ODbL 1.0 Attribution & Collective Database Classification:** Commercial POI extraction and density aggregation for SMB digital twins are classified as a Collective Database under ODbL 1.0. Every output, evidence record, and preview must visibly preserve: `© OpenStreetMap contributors (ODbL 1.0)` with a link to `https://www.openstreetmap.org/copyright` and the statutory disclaimer `OSM_ODBL_LEGAL_DISCLAIMER`. Responses lacking valid attribution fail closed immediately.
- **Extraction Limits & Tag Whitelisting:** Queries enforce maximum bounding box span of 0.5° (~35 km), 25s timeout cap, polite rate limiting (>= 1,000ms between calls), and strict tag whitelisting (`amenity`, `shop`, `craft`, `office`, `commercial`, `tourism`, `healthcare`). Arbitrary unwhitelisted Overpass QL execution (e.g. power, military, boundary) is rejected immediately.
- **Query Sanitization & Pinned-Fetch:** All queries pass through `sanitizeOverpassQuery` in `packages/security`, preventing ReDoS and statement overload. Live queries execute through `pinnedFetch` with TLS pinning and allowed host verification (`overpass-api.de`, `overpass.kumi.systems`).
- **Prompt Protection (ADR 0054):** Crowdsourced POI names, operator strings, and tags are untrusted content. They must be wrapped in delimiter-sandboxed blocks with nonces (`sanitizeOsmFeatureForPromptContext`) before exposure to LLM or Tadpole agent contexts.
- **Kill-Switch & Seed Enforcement:** Governed by `GEV_OSM_COMMERCIAL_ENABLED` (default: 1) and `GEV_SEED_MODE=1`. Live calls require explicit developer authorization.

## 15. Deterministic Market Analysis & Disagreement State Operations (ADR 0058)

The deterministic market, competition, and location-comparison engines (`packages/economic/src/marketAnalysis.ts`, `competitionAnalysis.ts`, `locationComparison.ts`, `disagreementState.ts`, `multiSourceEvidence.ts`) enforce strict statistical and provenance integrity:

- **Source-Linked Disagreement Preservation:** When administrative benchmark surveys (e.g. Census CBP) diverge from current physical observations (e.g. OSM active POIs) beyond threshold (divergence factor > 1.5), both signals must be preserved under `resolution_state: 'unresolved_preserved'` with explicit `SourceVariableLink` provenance. AI agents and operators must never average, discard, or silently arbitrate conflicting signals.
- **Strict Non-Coercion in Derived Metrics:** Derived calculations such as average annual wage per employee (`deriveAverageWagePerEmployee`) or population per establishment must honestly return `status: 'suppressed'` or `unavailable` if underlying variables are suppressed or missing. Suppressed Census estimates must never be coerced to numeric zero.
- **Herfindahl-Hirschman Index (HHI) Standards:** Competition analysis calculates market concentration based on categorized establishment shares, classifying markets deterministically into unconcentrated (HHI < 1,500), moderately concentrated (1,500 - 2,500), or highly concentrated (HHI > 2,500) per standard economic benchmarks.
- **Pure Zero-I/O Domain Execution:** All domain routines are pure, deterministic, and execute without I/O or direct system clock access (`sim-clock` compliant). Evidence bundles synthesized at the domain boundary retain cryptographic traceability to source fixtures.

## 16. BLS OEWS and LAU Workforce Ingestion & Anti-PII Operations (ADR 0060)

The BLS OEWS and LAU adapters (`packages/providers/src/blsOews.ts`, `packages/providers/src/blsLau.ts`) and pure domain dictionaries (`packages/economic/src/blsOewsDictionary.ts`, `packages/economic/src/blsLauDictionary.ts`) enforce workforce domain standards and anti-PII defense:

- **Strict Anti-PII Ingestion Boundary:** Occupational and labor market ingestion accepts only aggregated occupational and geographic statistical series. Requests or payloads containing individual employee or applicant personal data (e.g. SSN, employee name, applicant name, personal email, phone, applicant ID, candidate ID, salary history) are rejected immediately at the boundary with `BlsPiiIngestionError`.
- **Top-Coded & Reliability Suppression Preservation:** In OEWS, top-coded wage rates (`*`, `(1)`) are mapped to `suppressed` (`disclosure_avoidance`) with explicit lower bounds ($115.00/hr, $239,200/yr). Reliability standard violations (`**`, `(2)`) are mapped to `suppressed` (`data_quality`) when RSE > 50%. In LAU, unreleased or unavailable periods (`-`, `***`, `N`) map to `unavailable`. Missing or suppressed values are never coerced to numeric zero.
- **Registered vs. Unregistered BLS Request Limits:** In accordance with BLS API v2 rules, unregistered queries are restricted to 10 series per query and 25 queries per day. Registered queries with a verified API key permit up to 50 series per query and 500 queries per day. Queries exceeding these bounds fail closed with `BlsRateLimitExceededError`.
- **Statutory Disclaimers:** All OEWS outputs must include `BLS_OEWS_ANNUAL_STATISTICAL_DISCLAIMER` clarifying that estimates reflect non-farm benchmark surveys rather than real-time job openings or worker compensation records. All LAU outputs must include `BLS_LAU_MONTHLY_STATISTICAL_DISCLAIMER` emphasizing resident employment status.
- **Kill-Switch & Seed Enforcement:** Governed by `GEV_BLS_OEWS_ENABLED` and `GEV_BLS_LAU_ENABLED` (default: 1) and `GEV_SEED_MODE=1`. Live calls require explicit developer authorization.

## 17. Workforce Analysis Engine, Protected REST APIs & Governed MCP Tools (ADR 0061)

The pure workforce analysis engine (`packages/economic/src/workforceAnalysis.ts`), protected server routes (`apps/server/src/routes/workforceAnalysisRoutes.ts`), governed MCP operator tools (`packages/ops-mcp/src/workforceAnalysisTools.ts`), and lazy web UI (`apps/web/src/routes/intelligence/WorkforceTab.svelte`) enforce statistical integrity, multi-source evidence synthesis, and labor-market signal framing:

- **Labor-Market Signal Framing:** All workforce metrics and responses are explicitly labeled as statistical labor-market survey signals based on BLS OEWS and LAU benchmarks. They reflect aggregate statistical survey models, not live job postings, candidate evaluations, or automated hiring decisions (`WORKFORCE_LABOR_MARKET_SIGNAL_DISCLAIMER`).
- **Wage Differentials & Percentiles:** Synthesizes 10th, 25th, median, 75th, and 90th percentiles for hourly and annual wages, computing 90/10 and 75/25 dispersion ratios. Top-coded rates (e.g. >= $115/hr) remain suppressed without zero-coercion. Where only annual or hourly data exists, reciprocal conversion via standard 2,080 annual work hours is applied.
- **Occupational Specialization (Location Quotient):** Computes regional occupational concentration relative to national baseline benchmarks, categorizing occupations as `concentrated` (LQ > 1.20), `average` (0.80–1.20), or `underrepresented` (< 0.80).
- **Labor-Market Concentration:** Evaluates occupational Herfindahl-Hirschman Index (HHI) across regional employment, categorizing concentration into standard tiers (`unconcentrated`, `moderately_concentrated`, `highly_concentrated`).
- **Unemployment Dynamics:** Extracts LAU monthly resident labor force, employed count, unemployed count, and unemployment rate, categorizing regional labor tightness (`low`, `moderate`, `elevated`, `high`).
- **Source-Linked Disagreements:** Detects and preserves methodological divergence between resident employment (household model) and non-farm payrolls (establishment survey) when divergence exceeds 15% (`UNRESOLVED_PRESERVED`).
- **Strict Anti-PII Defense:** Payloads are recursively validated to reject any candidate, applicant, or worker identifiers.
- **Protected REST & Governed MCP Endpoints:** `/api/economic/workforce-analysis` and `analyze_workforce_context` require OpsAuth authentication, enforce tenant isolation and STASIS suspension checks, and write `audit.intent` before and `audit.outcome` after calculation.
- **Geographic Resolution:** Automatically maps sub-county or micro-geographies (ZCTA, place, county) to enclosing CBSA/metro areas for OEWS and enclosing counties for LAU, preserving economic validity.

## 18. FEMA NRI and NFHL Natural Hazard & Flood Risk Operations (ADR 0062)

The FEMA National Risk Index (NRI) and National Flood Hazard Layer (NFHL) adapters (`packages/providers/src/femaNri.ts`, `packages/providers/src/femaNfhl.ts`) and pure domain modules (`packages/economic/src/femaNriVariables.ts`, `packages/economic/src/femaDictionary.ts`) enforce statutory screening boundaries, natural hazard risk non-coercion, and spatial flood classification:

- **Strict Non-Coercion of Flood Hazard (Zone D):** Under NFHL classification, Zone D designates unstudied areas where flood hazard is undetermined but possible. In accordance with PLAN.md §11.1 and ADR 0062, Zone D must always map to `undetermined_risk_zone_d`. AI agents, HUD inspectors, and operators must NEVER coerce Zone D into `minimal_risk_outside_sfha` or assume zero flood danger.
- **Strict Non-Coercion of Base Flood Elevations (BFEs):** Missing, unstudied, or sentinel BFEs (`-9999`, null, undefined) must strictly parse to `{ status: 'not_applicable', reason: ... }`. They must never be coerced to numeric zero (`0.0` ft), which would misrepresent land elevation as sea level.
- **Preservation of Coastal Hazard Non-Applicability:** In NRI risk score evaluations, inland geographies where coastal flooding or tsunami risks are unmodeled must honestly evaluate to `{ status: 'not_applicable' }` rather than zero-risk.
- **Mandatory Screening & Advisory Disclaimers:**
  - All NRI outputs must preserve `FEMA_NRI_SCREENING_DISCLAIMER`: "FEMA National Risk Index (NRI) composite scores, Expected Annual Loss (EAL) estimates, and hazard ratings are provided for planning, hazard mitigation, and preliminary screening purposes only. They do not replace site-specific geotechnical, structural, or hydrological studies."
  - All NFHL outputs must preserve `FEMA_NFHL_ADVISORY_DISCLAIMER`: "FEMA National Flood Hazard Layer (NFHL) data provide advisory geospatial screening and flood hazard identification only. They do not constitute a formal Letter of Map Amendment (LOMA), Letter of Map Revision (LOMR), elevation certificate, or definitive flood insurance rating determination."
- **Spatial Flood Hazard Classification Hierarchy:** `getFloodSummary` prioritizes multi-feature spatial intersections deterministically: `high_risk_sfha` (Zone A, AE, AH, AO, AR, A99, V, VE) > `moderate_risk_500yr` (Zone X 0.2% annual chance) > `undetermined_risk_zone_d` (Zone D) > `minimal_risk_outside_sfha` (Zone X unshaded).
- **Kill-Switch & Seed Enforcement:** Governed by `GEV_FEMA_NRI_ENABLED` and `GEV_FEMA_NFHL_ENABLED` (default: 1) and `GEV_SEED_MODE=1`. Live queries to FEMA OpenFEMA API or NFHL MapServer without explicit authorization fail closed with `FemaNriSeedModeViolationError` or `FemaNfhlSeedModeViolationError`.

## 19. USGS 3DEP Elevation Point Query Service (EPQS) Operations (ADR 0063)

The USGS 3D Elevation Program (3DEP) EPQS adapter (`packages/providers/src/usgs3dep.ts`) and pure domain modules (`packages/economic/src/usgs3depConversions.ts`) enforce terrain modeling, unit conversions, and non-coercion laws:

- **Modern EPQS REST Endpoint Only:** All elevation queries must target the modern EPQS REST endpoint `https://epqs.nationalmap.gov/v1/json`. The legacy `pqs.php` endpoint is permanently retired; any query or configuration referencing `pqs.php` is strictly rejected with `Usgs3DepRetiredEndpointError`.
- **Strict Non-Coercion of Off-Coverage Sentinels:** The USGS EPQS service returns sentinel values (`-1000000` or `<= -999999`) or `null` when a queried point is off-coverage (e.g. international territory or open oceans). In accordance with non-coercion laws, these sentinels must NEVER be coerced to `0.0` sea level; they must evaluate to `{ status: 'unavailable', reason: '...' }` with `is_off_coverage: true`.
- **Preservation of Below-Sea-Level Land Depressions:** Legitimate terrestrial depressions below sea level (such as Badwater Basin, Death Valley, CA at -86 meters) and legitimate shoreline sea-level benchmarks (`0.0` meters) must evaluate to `{ status: 'available' }` without coercion.
- **Pure Unit Conversions & Reversibility:** Pure functions `metersToFeet` and `feetToMeters` implement the international foot standard (`1 foot = 0.3048 meters` exactly) and maintain property-verified round-trip invertibility.
- **Mandatory Advisory Disclaimer:** All elevation and slope outputs must preserve `USGS_3DEP_ADVISORY_DISCLAIMER`: "USGS 3DEP elevation data retrieved via the Elevation Point Query Service (EPQS) is provided for geospatial reference, preliminary screening, and terrain modeling. It does not replace licensed boundary, topographic, or geotechnical land surveys, and must not be used as official Elevation Certificates for FEMA National Flood Insurance Program (NFIP) rating or structural engineering design. Elevations are NAVD88 orthometric heights; direct consumption in Cesium WGS84 ellipsoidal 3D coordinates requires local geoid undulation compensation (h = H + N) to prevent 20–35m vertical offsets."
- **Vertical Datum & Cesium WGS84 Geoid Undulation Rule:** EPQS elevations are NAVD88 orthometric heights ($H$, height above geoid / mean sea level). Cesium entity and camera rendering consumes WGS84 ellipsoidal height ($h$). Downstream consumers must compensate with the local geoid undulation ($h = H + N$, where $N \approx -20\text{m}$ to $-35\text{m}$ across CONUS) to prevent 20–35m vertical registration displacement.
- **Terrain Slope Baseline Noise Guard:** Pure function `calculateTerrainSlope` enforces `USGS_3DEP_MIN_SLOPE_BASELINE_METERS = 10.0`. Baselines under 10m evaluate to `unavailable` due to DEM quantization noise (~0.3m vertical precision on 1/3 arc-second DEM).
- **Batch Query Bounds:** `getElevations` limits concurrent batch requests to 100 queries via `Usgs3DepBatchQuerySchema` to prevent resource exhaustion.
- **Kill-Switch & Seed Enforcement:** Governed by `GEV_USGS_3DEP_ENABLED` (default: 1) failing closed with `Usgs3DepDisabledError`. Live queries require explicit developer authorization and use `pinnedFetch` with strict SSRF host/path allowlists (`epqs.nationalmap.gov/v1/json`). Unauthorized live calls fail closed with `Usgs3DepSeedModeViolationError`.

## 20. Contract Atoms, Identity Trust Root & Money Precision Safeguards (Round 6)

The core contract atoms (`packages/contracts/src/{ports,identity,toolRegistry}.ts`), governance money engine (`packages/governance/src/money.ts`), capability verifier (`packages/governance/src/tadpoleBridge.ts`), and server result pipelines (`apps/server/src/middleware/billableFeedResult.ts`) enforce strict trust boundaries:

- **Base64 Trailing Garbage Strict Re-encoding Verification (E-04):** Node.js `Buffer.from(str, 'base64')` ignores trailing garbage following `==` padding (`FAA==corrupted` yields the same 64 bytes as `FAA==`). In accordance with capability token security, `verifySignedCapToken` strictly verifies re-encoding equality (`sigBuffer.toString('base64') === partSignature` and `claimsBuffer.toString('base64url') === partClaims`) to prevent forged or malformed tokens.
- **AuditOutcome Refinement Requirement (E-06):** Any `AuditOutcome` with `status: 'error'` or `'blocked'` must include a non-empty, bounded string `error` reason (`min(1).max(2048)`). Omitting `error` or supplying empty whitespace trips `ZodError` and fails closed. All server error response handlers (such as `refundBeforeDispatch` in `seedReload.ts`) must supply explicit error descriptions.
- **Safe Integer Microusd Bounds (E-09):** `MAX_SAFE_MICRO_USD` ($9 \times 10^{15}$) is strictly enforced on both write (`toMicrousd`) and read (`fromMicrousd`) paths to prevent IEEE 754 precision loss when dealing with financial transactions. All billable default tiers ($0.0001, 0.0005, 0.001) convert losslessly to integer microusd (100, 500, 1000).
- **Feed Payload vs Ledger Result Size Invariant (E-01):** Boot-time invariant enforces `MAX_FEED_BODY_BYTES <= MAX_LEDGER_RESULT_BYTES` (64KB), guaranteeing billable feed payloads never exceed durable ledger result storage.
- **Dangerous Tool Manifest Gates (E-07):** Any tool declaring `is_dangerous: true` must declare at least one `approval_scopes` entry and conform to alphanumeric naming regex `/^[a-z0-9][a-z0-9._-]*$/`.
- **Approved Results Signature Requirement (E-08):** Approval decisions with `decision: 'approved'` require a valid signature/token of minimum 8 characters.

## 21. Web Client Governance & Tool Actuation Safeguards (Round 7)

The Svelte 5 web client (`apps/web/src/{stores,routes,components}`) and feed ingestion pipeline enforce strict governance, non-coercion, and session boundary laws:

- **Single Mutation Boundary for Layer Visibility (W-02):** All layer visibility mutations must route through `layerStore.setLayerEnabled(layer, enabled)` rather than direct property assignment. This method checks `Object.hasOwn(this.visibility, layer)` to prevent prototype chain pollution (`constructor`, `toString`, etc.), and enforces `satelliteAccessLock` so that restricted feeds cannot be toggled on by AI voice commands or collaborative sync.
- **Coordinate Non-Coercion at Equator & Meridian (W-03):** When filtering spatial entities in `query_aoi`, latitude and longitude extraction must use nullish coalescing `??` (`item.latitude ?? item.lat`), never truthiness `||`. Falsy zero values (`latitude: 0` or `longitude: 0`) must never fall through to `NaN` or be silently dropped.
- **Debug Bus Production Isolation (W-04):** `attachDebugBus` is strictly restricted to development environments or explicit build flags (`import.meta.env.DEV || import.meta.env.VITE_DEBUG_BUS === 'true'`). Dynamic runtime URL inspection (`?gev_debug=1`) is permanently forbidden in production.
- **Session-Scoped Operations Token (W-05):** Operational tokens (`gev_ops_token`) are strictly stored in `sessionStorage` rather than persistent `localStorage` to guard against persistent XSS credential exfiltration across browser sessions.
- **Layer & Entity Kind Normalization (W-06):** Plural provider/feed identifiers (`flights`, `satellites`, `quakes`) are mapped to singular entity selection kinds (`flight`, `satellite`, `quake`) in `select_entity` to ensure HUD inspection cards and timeline charts render without style/data decoupling.
- **Complete Layer Visibility Synchronization (W-07):** The visibility `$effect` in `GlobeRoute.svelte` synchronizes all 16 layers, including `tropicalCycloneLayer` and `coastalConditionsLayer`.
- **Monotonic Poll Sequence Guard (W-10):** `feedPolling.ts` implements a monotonic poll sequence counter. Out-of-order responses from slow network requests are discarded if a newer poll sequence has already been dispatched.
- **Collab Socket & Intent Lifecycle (W-11, W-12):** `collabStore.leaveRoom()` is invoked in `GlobeRoute.onDestroy()`. `joinRoom()` closes any pre-existing WebSocket, and `leaveRoom()` resets `intentState` to `null` to prevent cross-room state bleed.
- **WebSocket Diagnostic Quality (W-13):** `ws.onerror` formats DOM and ErrorEvent message properties cleanly, avoiding empty `{}` stringification.
- **Voice Status Machine Vocabulary Validation (W-14):** XState machine snapshot values are validated against `VALID_VOICE_STATUSES` before updating store status, preventing unknown states from corrupting client state.
- **Provenance Honesty (W-15):** When layer freshness is unavailable, `provenanceSummary` displays `UNAVAILABLE` rather than softening the condition to `PARTIAL`.
- **Service Worker Rejection Safety (W-16):** Cache writes in `sw.js` handle rejections gracefully with explicit `.catch()` blocks.
- **WCAG AA Compliance (W-17):** HUD token `--voice-idle` is set to `var(--hud-text-secondary)` (`#94a3b8`) achieving 6.97:1 contrast against panel dark surfaces.
- **Satellite Lock Polling Suppression (W-20):** `feedPolling.ts` suppresses satellite polling when `satelliteAccessLock !== null`, avoiding repeated busy-polling against locked endpoints.
- **Full Entity Collection Coverage in AOI (W-21):** `query_aoi` covers both standard feeds and operational collections (`alerts`, `aviationWeather`, `tropicalCyclones`, `coastalConditions`).

## 22. Network & SSRF Guard Allowlist Invariants

The SSRF validation engine (`packages/security/src/ssrf.ts`) enforces strict fail-closed outbound network boundaries:

- **Empty Allowlist Fail-Closed Behavior:** `validateAllowlists` enforces that if `allowedHosts` or `allowedPaths` is provided as an empty array (`[]`), the guard strictly fails closed and throws `PinnedFetchSecurityError`, rather than treating an empty list as "allow all".
- **Path Prefix Segment Boundaries:** Path prefix rules enforce directory boundaries (`path === prefix || path.startsWith(prefix === '/' ? '/' : `${prefix}/`)`) preventing traversal/bypass attacks using unsegmented string prefixes (e.g. `/stations_unauthorized`).

## 23. EPA AQS Historical Regulatory Monitoring Operations (ADR 0064)

The EPA Air Quality System (AQS) adapter (`packages/providers/src/epaAqs.ts`) and pure parameter dictionary (`packages/economic/src/epaAqsDictionary.ts`) govern historical ambient air quality screening:

- **Historical Regulatory Data Only (Never Real-Time AQI):** EPA AQS provides historical quarterly and annual regulatory monitoring summaries across the six criteria pollutants (`O3`/`44201`, `PM2.5`/`88101`, `PM10`/`81102`, `CO`/`42101`, `NO2`/`42602`, `SO2`/`42401`). It must NEVER be labeled as real-time AQI or current conditions. Any endpoint referencing `airnow` or `airnowapi.org` is rejected fail-closed with `EpaAqsAirNowScopeError`.
- **Non-Coercion of Unmonitored Pollutants & Zero-Observation Outages:** Not every station monitors all six criteria pollutants, and maintenance outages produce `observation_count: 0`. Missing, unmonitored, or zero-observation entries MUST evaluate to `{ status: 'unavailable' }` and never coerce to `0.0` (clean air). Legitimate `0.0` readings with `is_monitored: true` and `observation_count > 0` remain `available`.
- **Mandatory Historical Disclaimer:** All query results enforce `data_classification: 'historical_regulatory_monitoring'`, `is_real_time: false`, and `EPA_AQS_HISTORICAL_DISCLAIMER`.
- **Kill-Switch, Seed Enforcement & Credential Hygiene:** Governed by `GEV_EPA_AQS_ENABLED` (default: 1) failing closed with `EpaAqsDisabledError` and `GEV_SEED_MODE=1` failing closed with `EpaAqsSeedModeViolationError`. Live requests require `GEV_EPA_AQS_EMAIL` and `GEV_EPA_AQS_API_KEY`, use `pinnedFetch` restricted to `aqs.epa.gov/data/api`, and redact query-string credentials from any propagated errors.

## 24. DOT/BTS Accessibility & Site-Risk Screening Operations (ADR 0065)

The DOT/BTS accessibility adapter (`packages/providers/src/dotBts.ts`) and pure site-risk screening engine (`packages/economic/src/siteRiskAnalysis.ts`) govern Phase 11 site-risk and accessibility evaluations:

- **Strict Alert vs. Long-Term Hazard Separation:** `assessSiteRisk` isolates active operational alerts (`current_operational_alerts`, `horizon: 'current_operational_alert'`) from structural hazards (`long_term_hazards`, `horizon: 'long_term_structural_hazard'`). Transient active alerts never modify `overall_screening_score`.
- **Non-Definitive Screening Disclaimers:** Outputs enforce `is_definitive_advice: false`, `SITE_RISK_SCREENING_DISCLAIMER`, and `DOT_BTS_SCREENING_DISCLAIMER`.
- **Non-Coercion of Uncovered Geographies & Zero-Signal States:** Uncovered DOT/BTS geographies (`is_covered: false`) evaluate to `unavailable`. When zero long-term hazard signals are available, `overall_screening_score` evaluates to `unavailable` and `screening_tier` evaluates to `insufficient_data` (never coerced to `0` / low concern).
- **Kill-Switch & Seed Enforcement:** Governed by `GEV_DOT_BTS_ENABLED` (default: 1) failing closed with `DotBtsDisabledError` and `GEV_SEED_MODE=1` failing closed with `DotBtsSeedModeViolationError`. Live queries are restricted via `pinnedFetch` to `data.bts.gov/resource`.

## 25. Tadpole AgentEnvelope & Capability Propagation Operations (ADR 0038)

The Tadpole session lifecycle (`packages/governance/src/agentEnvelope.ts`, `packages/governance/src/tadpoleSessionLifecycle.ts`) and MCP HTTP narrowing boundary (`apps/server/src/routes/mcpTadpoleAuth.ts`) enforce fail-closed identity and capability propagation:

- **Shared Runtime Ports:** `GovernanceRuntimeContext` owns concrete `TadpoleCapabilityIssuer` (Port 4, Ed25519-signed capability tokens) and `TadpoleAgentEnvelope` (Port 5, SHA-256-digested 4-Pillar briefs).
- **Least-Privilege Scope Intersection:** Effective tool scopes are strictly the intersection of `McpAuthorizationContext.scopes`, `TadpoleAgentSession.granted_scopes`, and `CapToken.claims.scopes`. Neither `x-tadpole-cap-token` nor `x-tadpole-session-id` can escalate scopes beyond the verified OAuth bearer context.
- **STASIS & Expiration Enforcement:** When `BudgetGovernor` trips STASIS, `TadpoleConnectionLifecycle` suspends active sessions to `suspended_stasis` immediately. Expired, revoked, or subject-mismatched capability tokens fail closed with `invalid_token` / `CAPABILITY_DENIED`.

## 26. M1–M4 Governed Tadpole Showcase & Prerequisite Gate (Task 12.2)

End-to-end M1–M4 readiness verification (`packages/governance/src/m1M4Readiness.ts`) and the executable CLI workflow (`pnpm gev showcase`) validate the complete governance progression before failure drills:

- **M1 -> M2 -> M3 Prerequisite Gate (`assertM1ToM3Prerequisites`):** Rejects demo/unavailable approval gates (`LocalM2ApprovalDemoGate` / `UnavailableApprovalGate`), corrupted SQLite hash chains, active `STASIS`, unresolved `IN_DOUBT` operations, or `:memory:`-only authority when shared SQLite is required.
- **Independent Audit Chain Verification (`verifyIndependentAuditChain`):** Verifies cryptographic hash links in `SqliteAuditSink` and enforces paired `audit.intent` -> `audit.outcome` WAL records across `governance.resume`, session lifecycle events, and governed MCP tool invocations without relying on a disconnected shadow helper.
- **Executable Verification:** Run `pnpm gev showcase --json` for a local SQLite M1->M2->M3->M4 showcase run or `pnpm --filter @gev/server test:performance` for the isolated HTTP MCP `< 10ms p95` latency benchmark.

## 27. Tadpole M4 Failure Drills & STASIS Notification Protocol (Task 12.3)

Automated failure drills (`packages/governance/test/failureDrills.test.ts`, `apps/server/test/tadpoleFailureDrills.test.ts`) enforce fail-closed recovery across security, ledger, disconnect, and STASIS failure modes:

- **Signature & Replay Rejection:** Tampered or untrusted M2 `SignedApprovalEnvelope` signatures fail closed (`APPROVAL_UNAVAILABLE`) and refund M3 ledger holds before handler dispatch. Replayed M2 nonces fail via `SqliteApprovalNonceStore`, and tampered/revoked/expired `x-tadpole-cap-token` headers return `401 invalid_token`.
- **Ledger Timeout & `IN_DOUBT` Reconciliation:** Post-dispatch timeouts or handler crashes mark the M3 operation `IN_DOUBT` (`OPERATION_IN_DOUBT`) and trip `COMPLIANCE_DRIFT` STASIS. Subsequent retries with the same `operation_id` return `OPERATION_IN_DOUBT` without redispatching, and `budgetGovernor.resume('human')` fails closed until human `budgetLedger.reconcile(..., 'human')` resolves the `IN_DOUBT` record.
- **Disconnect & Pre-Dispatch Cancellation:** Client disconnects while M2 approval is pending abort cleanly and refund the M3 reservation (`REFUNDED`, zero charge); closed sessions fail closed on subsequent `/mcp` calls (`401`).
- **Push STASIS Notifications & 1-Cycle Propagation:** `CapBudgetGovernor` (`packages/governance/src/budgetGovernor.ts`) and `StasisNotificationBus` (`packages/governance/src/stasisNotifier.ts`) immediately suspend active `TadpoleConnectionLifecycle` sessions, push `stasis.entered` / `stasis.resumed` events on `/ops/audit/stream` (`apps/server/src/routes/auditStream.ts`), and reject the very next `/mcp` request cycle with `423` (`STASIS_ACTIVE`). Resume remains strictly restricted to authenticated human `platform_admin` operators (`/ops/resume`).

## 28. Encrypted BusinessContext Persistence & Lifecycle Operations (Task 13.1 & ADR 0066)

Persisted SMB `BusinessContext` records (`packages/governance/src/businessContextStore.ts`, `packages/governance/src/businessContextMigration.ts`, `apps/server/src/routes/businessContextRoutes.ts`) operate on Governance SQLite Schema v7 with strict tenant isolation and encryption at rest:

- **Encryption & Key Management:** Payloads are encrypted with AES-256-GCM using `GEV_CREDENTIAL_KEY` (required in `NODE_ENV=production`) with per-tenant, per-context, per-version AAD (`business_context.v1:<tenant_id>:<context_id>:v<version>`) and SHA-256 payload digests. Ciphertext tampering or cross-tenant row copying fails decryption closed (`INTEGRITY_ERROR`).
- **Pre-Parse Structural Guards & Optimistic Concurrency:** Payloads exceeding `65,536` UTF-8 bytes (`413`), nesting depth `> 16`, or containing `__proto__`/`constructor`/`prototype` keys (`400`) are rejected before persistence. Updates require `expected_version` (`409 VERSION_CONFLICT` on stale writes), and version rows are protected by the SQLite trigger `governance_business_context_versions_immutable_update`.
- **Encrypted Backup, Export, Retention & Verified Hard Deletion:** Backups (`POST /api/economic/contexts/:contextId/backup`) export ciphertext-only bundles (`gev.business_context.backup.v1`); restores verify `backup_sha256`, tenant ownership, and decryptability of every version without clobbering existing records. Deletion (`DELETE /api/economic/contexts/:contextId`) enforces `legal_hold` (overridable only by `platform_admin` with `?force_legal_hold=1`), removes rows across both parent and version tables atomically, verifies `COUNT(*) = 0` on both tables, and returns a `BusinessContextDeletionReceipt` (`verified_zero_remaining: true`) linked to the M1 `audit.intent` ID.
- **Audit Redaction:** All mutations, exports, backups, restores, and deletions record paired M1 `audit.intent`/`audit.outcome` WAL entries using `redactBusinessContextForAudit` (`packages/economic/src/businessContextGuard.ts`), never logging sensitive business names, revenues, or employee counts.

## 29. Immutable Evidence Bundles & Analysis Receipts (Task 13.2 & ADR 0067)

Persisted analysis receipts (`packages/governance/src/evidenceReceiptStore.ts`, `packages/governance/src/evidenceReceiptMigration.ts`, `packages/governance/src/evidenceReceiptHash.ts`, `apps/server/src/routes/evidenceReceiptRoutes.ts`) operate on Governance SQLite Schema v8 as a tenant-isolated, append-only SHA-256 hash chain:

- **Database-Engine Immutability:** `governance_analysis_receipts` is guarded by SQLite triggers `governance_analysis_receipts_immutable_update` and `governance_analysis_receipts_immutable_delete`. Duplicate `receipt_id` submissions fail closed with `409 ALREADY_EXISTS`, and HTTP `PUT`/`PATCH`/`DELETE` on `/api/economic/receipts/:receiptId` return `405 RECEIPT_IMMUTABLE`.
- **Tenant-Scoped SHA-256 Chain & M1 Audit Linkage:** Each tenant's receipt chain anchors to `SHA256("gev.analysis.receipt.chain.v1:genesis:" + tenantId)` and binds `bundle_sha256`, `payload_sha256`, `previous_chain_hash`, `chain_hash`, and a verified M1 `audit_intent_id` row in `audit_events`. Run `GET /api/economic/receipts/:receiptId/verify` or `GET /api/economic/receipts/chain/verify` to inspect integrity; post-write tampering returns `409` with explicit cryptographic failure codes (`BUNDLE_HASH_MISMATCH`, `PAYLOAD_HASH_MISMATCH`, `CHAIN_HASH_MISMATCH`, `PREVIOUS_LINK_MISMATCH`, `SEQUENCE_GAP`).
- **Zero-Coercion Claim-to-Source Tracing:** `ClaimTraceLinkSchema` (`packages/contracts/src/evidenceReceipt.ts`) and `resolveClaimToSource` (`packages/economic/src/evidenceReceiptBuilder.ts`) trace every claim via `GET /api/economic/receipts/:receiptId/claims/:claimId` back to its underlying `EconomicEvidenceRecord`, `SourceVintageRecord`, `VariableDictionaryVersionRef`, `chain_hash`, and `audit_intent_id` while strictly forbidding numeric coercion (including `0`) on `suppressed`, `unavailable`, or `not_applicable` estimates.

## 30. Read-Only Tadpole Economic MCP Tools (Task 13.3 & ADR 0068)

Four read-only Tadpole economic operator tools (`list_business_contexts`, `list_evidence_receipts`, `verify_evidence_receipt`, `trace_evidence_claim` in `packages/ops-mcp/src/tadpoleEconomicTools.ts`, contracts in `packages/contracts/src/tadpoleEconomicToolSchemas.ts`) share the single governed execution pipeline (`GovernedToolExecutor`) across stdio MCP and authenticated HTTP MCP (`2026-07-28`):

- **Identity, Scopes, Quotas, Budget & STASIS:** Every call requires `read.telemetry` intersected with OAuth + Tadpole `CapToken` scopes, enforces strict tenant isolation, checks global and per-tenant STASIS (`423` over HTTP MCP), honors the `economic.enabled` kill-switch, verifies non-exhausted global/tenant budget caps (`BUDGET_EXHAUSTED`), and meters per-tenant UTC daily read quotas (`consumeDailyBudget` + `utcDayKey(clock.now())`, failing closed with `QUOTA_EXCEEDED`).
- **Zero SMB PII & Prompt-Injection Neutralization:** `list_business_contexts` returns strictly non-sensitive `BusinessContextMetadata` (never decrypting revenue, employee counts, or business names). Untrusted free-text fields (`change_reason`, `claim_text`, `evidence_record.label`, `suppression_or_unavailable_reason`, `disagreement.delta_description`, `attribution`) are neutralized via `sanitizeEconomicText` (`packages/ops-mcp/src/economicToolGovernance.ts`) before Tadpole/LLM exposure, emitting paired M1 `security.prompt_injection_neutralized` audit records when threats are detected.
- **Verification:** Run `pnpm --filter @gev/ops-mcp test:performance` (`< 10ms p95` isolated dispatch), `pnpm --filter @gev/server exec vitest run test/tadpoleEconomicMcpParity.test.ts` (HTTP/stdio parity), and `pnpm test:mcp:official` (17 tools, 0 schema errors).







