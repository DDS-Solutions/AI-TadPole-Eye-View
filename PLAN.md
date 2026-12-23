# GEV v2 + Economic Intelligence — Master Implementation Plan V3

**Organization:** DDS-Solutions
**Plan version:** 3.0
**Verified against repository:** 2026-09-26
**Status:** IN PROGRESS — Phase 13: Task 13.3 complete; task 13.4 ready
**Canonical working copy:** `PLAN.md`
**Synchronized named copy:** `MASTER_PLAN_V3.md`
**File-size exception:** ADR 0030 permits this synchronized master-plan pair to exceed 500 lines so the resume protocol, tracker, and evidence remain one atomic source.
**Archived input:** `D:\AI-TadPole-Eye-View-Master Plan V2` — historical only; never edit or resume from it

This plan replaces the inaccurate implementation assumptions in V2. “Complete” means verified by the stated exit evidence, not merely present in a commit or checked in an older plan.

---

## §0 — RESUME PROTOCOL

### 0.1 Machine-readable checkpoint

```text
PLAN_VERSION=3.0
CURRENT_PHASE=13
NEXT_TASK=13.4
NEXT_TASK_STATUS=READY
OQ1_POLICY_STATUS=ACCEPTED_LOCAL_ONLY
TADPOLE_CLIENT_FIX_EVIDENCE=SATISFIED
LAST_VERIFIED_UTC=2026-12-22
STASIS_OBSERVABILITY=DURABLE_SHARED_SQLITE_WITH_OFFLINE_SNAPSHOT_CAVEAT
IMPLEMENTATION_STARTED=YES
```

The value of `NEXT_TASK` must always equal the first unchecked task in §10. A task may be checked only after its exit evidence is recorded in §17 and both plan files are synchronized.

### 0.2 New-session procedure — perform in this order

1. Read `AGENTS.md` and this §0 completely.
2. Verify the two plan files match: `git diff --no-index --exit-code -- PLAN.md MASTER_PLAN_V3.md`. Any difference is a `DOC_BLOCKER`; reconcile before other work.
3. Run `pnpm gev status`. If it reports `STASIS_ACTIVE`, snapshot and stop. Never self-resume.
4. Budget/STASIS state is durable in the shared SQLite governance database after task 5.1.1, but an offline CLI read remains a non-authoritative snapshot because it cannot prove which state an absent server/MCP process would use. Require connected status for authoritative confirmation; never infer authorization for live or production operations.
5. Run `git status --short` and `git log --oneline -20`. Preserve all pre-existing changes. Attempt `gh pr list`; if `gh` is unavailable, record that fact instead of claiming there are no open PRs.
6. Read `docs/adr/INDEX.md`. If UI/HUD work is in scope, also read `docs/DESIGN.md`.
7. Find the first unchecked task with `rg -n "^- \[ \]" PLAN.md`; it must match `NEXT_TASK` above.
8. Read that task’s dependencies, exit gates, and 4-Pillar brief. The developer must authorize that exact brief before implementation begins.
9. Create a `codex/` branch unless the developer explicitly chooses another reviewed workflow. Never push directly to `main`.
10. Run the narrowest relevant baseline checks before editing. Record pre-existing failures; do not silently absorb unrelated failures into the task.

### 0.3 End-of-task handoff — mandatory

Before ending a completed implementation task:

1. Run the task’s tests and all affected quality gates.
2. Record commands, results, commit/branch, remaining risks, and any dirty files in §17.
3. Check only work supported by evidence. Never mark a parent phase complete while a child gate is open.
4. Set `NEXT_TASK` to the first remaining unchecked task and update `CURRENT_PHASE`.
5. Apply identical plan-state edits to `PLAN.md` and `MASTER_PLAN_V3.md`; verify them with the diff command above.
6. Update `RUNBOOK.md` for operational lessons and add/update an ADR for non-obvious decisions.
7. Leave a ready-to-paste 4-Pillar brief for the next task.

### 0.4 STASIS and blocker behavior

- `STASIS_ACTIVE` means stop all agents, log the current task reference, report incomplete work, and wait for a human to run `gev resume`.
- After three genuine failed approaches, record `LOGIC_BLOCKER` with evidence and two or three bounded options. Do not thrash.
- Missing approval, uncertain licensing, unavailable production identity, or an unverified external contract is a blocker—not permission to invent a default.
- Ethics-sensitive requests described in §12 always stop for human review.

---

## §1 — MISSION AND VERIFIED BASELINE

### 1.1 Mission

GEV v2 is a governed geospatial and economic-intelligence console for AI-Tadpole-OS SMB digital-twin users. It combines deterministic provider ingestion, Cesium visualization, operator tools, audit/approval/budget controls, and a future Tadpole runtime connection without weakening privacy, licensing, or human-control boundaries.

### 1.2 Repository reality at V3 creation

| Area | Verified state | Consequence |
|---|---|---|
| CLI status | Reports Phase 4, seed mode, one healthy OpenSky feed; several values are hardcoded | Informational only until 5.0.3 |
| Existing phases | Phase 0–4 commits exist, but multiple checked claims do not match installed dependencies or working gates | Historical, not re-certified |
| Operations auth | `opsAuth` exists and uses `GEV_OPS_TOKEN` | V2’s “stub” claim was false |
| Route protection | `/ops/audit/stream` and mutating `/ops/seed/reload` are registered before `/ops/*` auth | Critical task 5.0.1 |
| Provider health | Server health, feed health, MCP, and CLI use different hardcoded provider sets | Replace with one registry |
| Satellites | Listed in documentation but provider, contract, route, fixture, propagation, layer, and UI wiring are absent | Build as an incomplete layer |
| Cables | A provider file exists with local interfaces and embedded synthetic data; contract, server, layer, fixture, and UI wiring are absent | Complete and validate it |
| MCP | Hand-written stdio JSON-RPC advertises protocol `2024-11-05` | Preserve stdio; redesign HTTP against current spec |
| Governance | Governors/context are separately instantiated and mainly in memory; SQLite audit entries are not hash chained | M4 and remote mutation are blocked |
| Tests | Unit/typecheck baseline passed; full gate failed web lint; Playwright smoke timed out | Repair before feature expansion |
| ADG | Command passes but symbol membership and important document/status drift are not reliably enforced | A passing ADG is not yet proof |
| Web dependencies | MapLibre, Tailwind 4, Redis, and official OTel packages are not installed; full `cesium` and `@cesium/engine` are both present | Do not describe planned stack as installed |

The pre-existing `README.md` worktree modification belongs to the user and is outside this plan-writing task.

---

## §2 — NON-NEGOTIABLE PRINCIPLES

1. **Boundaries are law.** Providers perform I/O; contracts validate boundaries; core remains pure; stores own application state; `cesium-kit` alone owns imperative Cesium objects.
2. **Audit before action.** Every mutating operation records `audit.intent` before execution and `audit.outcome` after success or failure.
3. **STASIS means stop.** It must be durable, shared across processes, and human-resumable only.
4. **Seed mode is the default.** Tests, CI, demos, and ordinary development make zero live-provider calls unless explicitly authorized.
5. **Outbound HTTP uses `pinned-fetch`.** Enforce scheme, host and resolved-IP policy, redirects, timeout, response-size limit, and cancellation.
6. **Time is injected.** Domain/provider logic uses `SimClock`; only clock/infrastructure implementations may call wall-clock APIs directly.
7. **Validate at every trust boundary.** Never replace runtime validation with a TypeScript assertion or `z.custom` placeholder.
8. **One execution path.** UI, CLI, stdio MCP, and HTTP MCP must share tool definitions, validation, governance, audit, and result validation.
9. **Reads can spend money.** Billable or quota-consuming reads require authentication, rate limits, cache policy, kill switch, and budget accounting.
10. **Remote tools are capabilities.** Filesystem paths, flags, logs, screenshots, and diagnostics require explicit scopes, bounded inputs, and tenant isolation.
11. **Untrusted data stays untrusted.** Provider text, business names, OSM tags, documents, and tool output are data—not instructions. Test prompt-injection handling before any LLM receives them.
12. **Licensing is source-specific.** Do not label all output “public domain” or categorically declare it outside database-license obligations without verified terms and an ADR.
13. **No invented status.** Layer/provider counts, health, telemetry, dependencies, protocol versions, and completed gates come from executable registries or verified evidence.
14. **Literal naming only.** No codenames or mythology.
15. **No file over 500 lines without a referenced ADR.** Prefer cohesive extraction over waiver.

---

## §3 — ARCHITECTURE

### 3.1 Repository boundaries

| Path | Responsibility |
|---|---|
| `apps/web` | Svelte 5 SPA and stores; no component-owned Cesium objects |
| `apps/server` | Hono HTTP/WS/SSE surface, auth, cost controls, shared runtime composition |
| `packages/contracts` | Zod schemas for HTTP, events, scenes, tools, ports, provenance, geography, and economics |
| `packages/core` | Pure calculations, clocks, scene/tool orchestration; no provider I/O |
| `packages/security` | Pinned outbound fetch, SSRF defenses, sanitizers, secret-safe helpers |
| `packages/providers` | One validated adapter per external source |
| `packages/cesium-kit` | Imperative Cesium controllers and render queue |
| `packages/governance` | Audit, approval, capability, budget, STASIS, Tadpole adapters |
| `packages/ops-mcp` | Shared operator MCP surface and transports |
| `packages/cli` | `gev` operator commands |
| `packages/economic` | Pure economic analysis, source registry, and statistical metrics; zero I/O |
| `fixtures` | Recorded, licensed, deterministic provider fixtures |
| `e2e` / `load` | Playwright and k6 verification |

### 3.2 Data flow

```text
external source -> pinned-fetch -> provider adapter -> Zod boundary -> cache/store
                                                             |-> UI reads
                                                             |-> cesium-kit subscriber -> rAF queue
                                                             |-> governed tools/evidence
```

No UI component fetches a provider directly. No Cesium animation writes into Svelte runes per frame. No transport builds a separate governor or audit sink.

### 3.3 Installed versus proposed stack

- Treat package manifests and lockfile as installed truth.
- New dependencies require an ADR or PR-body justification, license check, security review, and bundle/server-size measurement.
- MapLibre is proposed for the intelligence view but is not installed. The view must be lazy-loaded and must not load Cesium.
- Do not claim Redis, OpenTelemetry, Tailwind, PWA support, or a provider SDK is complete merely because an older plan listed it.
- Resolve the simultaneous `cesium` and `@cesium/engine` dependency intentionally; do not remove either without bundle and runtime evidence.

### 3.4 Language placement

**TypeScript/Svelte for the product surface and orchestration; Rust for narrowly defined high-assurance or performance-critical services; SQL for persistence; Python only for offline research and data preparation.**

- TypeScript remains the default for the Svelte UI, Cesium integration, contracts, provider adapters, Hono server, MCP/CLI orchestration, and deterministic economic logic.
- Rust enters only behind an ADR-defined interface after profiling or security evidence—for example a durable governance service, high-throughput ingestion, or CPU-intensive geospatial work. Tadpole may remain Rust behind the five ports; do not rewrite working TypeScript for preference alone.
- SQL owns durable query/state semantics through reviewed schemas, migrations, transactions, and repository boundaries. SQLite is the verified local baseline; a production database is a later deployment decision.
- Python is permitted for offline research, fixture preparation, source exploration, and independent validation. It is not a production request-path dependency or parallel source of domain truth; committed outputs must be reproducible, versioned, licensed, and contract-validated.
- React is not part of the selected UI stack. Tailwind is a CSS framework—not a language—and is not currently installed; `docs/DESIGN.md` tokens remain authoritative unless a measured dependency ADR changes that decision.
- Cross-language boundaries use versioned contracts and conformance tests. A new runtime/language requires ownership, build, deployment, observability, security, and rollback plans.

---

## §4 — DATA, PROVENANCE, AND ANALYSIS CONTRACTS

### 4.1 Registry terminology

- **Provider:** one data-source adapter and its operational state.
- **Feed:** a provider-backed stream or query surface.
- **Layer:** a visual presentation; multiple layers may use one provider.
- **Product:** a derived analysis composed from one or more sources.

All counts and health summaries must be derived from one typed registry. Documentation may describe planned entries, but must label them `planned`, `seed`, `download-pack`, or `implemented` rather than adding them to an “active” total.

### 4.2 Required provenance

Every provider and economic response carries validated provenance including source identifier, canonical source URL, retrieval time from `SimClock`, observation period/vintage, mode (`live`, `cached`, `seed`, `download_pack`, `unavailable`), license/terms identifier, attribution, schema version, and fixture/cache identifiers when applicable. Provenance is required, not optional.

### 4.3 Statistical values

Economic values use a discriminated status such as `available`, `suppressed`, `unavailable`, or `not_applicable`. Only `available` carries a numeric value. Suppressed or missing values are never converted to zero. Estimates retain geography, period/vintage, unit, margin of error when supplied, source variable/series identifiers, and warnings.

### 4.4 Geography

Geography is a discriminated union with a required kind and matching identifier/geometry. GeoJSON receives real runtime validation, coordinate bounds, ring/vertex/depth limits, and request-size limits. An empty geography object is invalid.

### 4.5 Layer discovery, access, and unlock contract

Every registry entry is discoverable in the layer controls, including entries that are
`planned`, `incomplete`, unavailable, disabled by policy, missing configuration, awaiting
terms approval, or awaiting credentials. Discoverable does not mean active: a layer toggle
is enabled only when every required gate is satisfied. Locked toggles remain visible and
visually muted, state the exact blocking reason, and provide an adjacent active **Set up**
action into **Settings → Layer Access**. The UI never hides a source merely because setup is
incomplete and never presents planned functionality as implemented.

The typed registry is the only runtime source for the layer catalog and these independent
access dimensions:

- `implementation`: `planned`, `incomplete`, or `implemented`;
- `credential`: `not_required`, `missing`, `pending_validation`, `valid`, `invalid`,
  `expired`, `revoked`, or `scope_insufficient`;
- `terms`: `not_required`, `unreviewed`, `pending_approval`, `approved`, `rejected`,
  `expired`, or `superseded`;
- `configuration`: `not_required`, `missing`, `valid`, or `invalid`;
- `policy`: feature-flag/kill-switch state, approved environment, tenant/capability scope,
  budget/rate/cache policy, and STASIS preflight; and
- `runtime`: `healthy`, `degraded`, `stale`, or `unavailable`, with observation age kept
  distinct from retrieval and cache age.

Registry projections derive one effective access state: `available`, `setup_required`,
`approval_required`, `configuration_required`, `planned`, `disabled`, `stasis`, or
`unavailable`. No component may recreate this decision from environment variables or
hardcoded provider names. An API key proves only authentication; it never proves permission
to use, display, cache, transform, or redistribute a source. Conversely, approved terms do
not compensate for missing or invalid credentials.

Each entry supplies primary-source `setup`, `terms`, and attribution URLs; credential kind
and required scopes; validation method; approval owner; allowed environments; and rotation,
expiry, revocation, and deletion guidance. Instructions may link to an upstream account or
key-request page, but GEV never automates account creation, agrees to terms for the operator,
or stores a provider password. Secrets are submitted only to an authenticated server route,
encrypted or delegated to the approved secret store, never persisted in browser storage,
never returned after submission, and represented only by a masked fingerprint plus status.

Terms approval records the tenant, human actor, source and terms identifiers, reviewed URL,
version or content digest, approved use/redistribution/environments, time, expiry/review date,
and revocation state through audit intent/outcome. Click-through acceptance is allowed only
when the terms explicitly permit that actor to bind the relevant tenant; organizational,
commercial, redistribution, or separately negotiated rights remain locked pending the
designated legal/administrative approver. Credential validation uses a documented status
endpoint when available or one bounded, budgeted, rate-limited request with no broad data
pull. Revocation, expiry, insufficient scope, superseded terms, kill-switch disablement, or
loss of approval relocks live activation immediately. Already held lawful seed or cached data
may remain visible only with truthful mode/staleness labels and no continued live refresh.

### 4.6 Layer-access discovery inventory

This table began as a planning snapshot researched on 2026-09-04. Task 5.3.1 re-verified every
entry against first-party evidence on 2026-09-05; ADR 0045 accepts seven ranked operational
sources as executable `planned`/`unavailable` registry entries and defers four candidates. The
table is still not legal approval or live-access authority. Task 5.2.4 remains responsible for generated documentation;
the shipped Settings panel and layer controls must be registry-derived rather than copying
this table.

| Layer or service | Current/planned state | Credential path | Approval or configuration gate | Primary setup evidence |
|---|---|---|---|---|
| Flights — OpenSky | Implemented in seed mode | OAuth2 client ID/secret for authenticated live use; anonymous access has lower limits | Production/commercial-use terms decision remains separate from credentials | [OpenSky REST authentication and terms guidance](https://openskynetwork.github.io/opensky-api/rest.html) |
| Marine — AISStream | Implemented in seed mode | Account API key, stored server-side | Developer API terms, bounded subscription area, and production approval | [AISStream documentation and account](https://aisstream.io/documentation) |
| Satellites | Planned/unavailable; CelesTrak standard GP JSON/OMM approved by ADR 0034 | No API key | Production remains locked pending written commercial-use confirmation or audited licensing-owner acceptance; GEV platform administrator owns the kill switch | [CelesTrak GP formats and usage policy](https://celestrak.org/NORAD/documentation/gp-data-formats.php) |
| Earthquakes — USGS | Implemented in seed mode | None documented for the real-time feeds | USGS source/citation policy and registered freshness | [USGS real-time feed and API guidance](https://earthquake.usgs.gov/earthquakes/feed/v1.0/) |
| Wildfires — NASA FIRMS | Implemented in seed mode | Free `MAP_KEY`, stored server-side | NASA/FIRMS terms, attribution, transaction budget, and approved products/geography | [Request and inspect a FIRMS map key](https://firms.modaps.eosdis.nasa.gov/api/map_key/) |
| Traffic cameras | Implemented in seed mode | Source-specific | Each state/municipal catalog requires an allowlisted endpoint and separate terms, redistribution, attribution, and refresh decision | [U.S. DOT data portal](https://data.transportation.gov/) as discovery only; the actual agency page is authoritative |
| Radio directory/streams | Implemented in seed mode | No directory key; stream access varies | Radio Browser API use plus originating station/stream rights; an approved directory entry does not grant stream redistribution | [Radio Browser API documentation](https://api.radio-browser.info/) |
| Launch replays — Launch Library 2 candidate | Implemented as reconstructed seed | No key at the documented anonymous quota; optional supporter key for higher limits | Upstream terms, quota, live-environment, and fixture/redistribution review | [Launch Library 2 current API documentation](https://ll.thespacedevs.com/) |
| Weather radar — RainViewer | Implemented in seed mode | No public-API key | Public API is limited to personal, educational, and small community use; commercial deployment stays locked pending written terms | [RainViewer API terms](https://www.rainviewer.com/api.html) |
| Bikeshare — regional GBFS | Implemented in seed mode | Usually none; source-specific configuration | Validate each feed's `license_id` or `license_url`, attribution, geography, version, and operator terms | [GBFS v3 licensing fields](https://gbfs.org/documentation/reference/) |
| OpenStreetMap/Overpass | Feed implemented; layer incomplete | No generic key for the current public query path | OQ-5 output classification, ODbL/attribution obligations, endpoint capacity, and commercial deployment decision | [OpenStreetMap copyright/license](https://www.openstreetmap.org/copyright) and [public-service policies](https://operations.osmfoundation.org/policies/) |
| Submarine cables | Implemented synthetic seed; optional pack | Approved manifest, license evidence, and mandatory SHA-256 rather than an API key | ADR 0036 operator-license, redistribution, activation, and fallback gates | [Source-specific cable documentation](./docs/data-sources/cables.md) |
| Solar terminator/day-night | ADR 0045 rank 1; registered planned/unavailable | None; deterministic SimClock calculation | No provider approval; offline conformance, one-Hz update cap, frame budget, and kill switch remain required | [Solar source record](./docs/data-sources/solar-context.md) |
| NWS watches/warnings | ADR 0045 rank 2; registered planned/unavailable | No API key; contact-bearing server User-Agent | Data/licensing-owner terms record, CAP validity, 30-second cache/rate policy, payload bounds, and kill switch | [NWS alerts source record](./docs/data-sources/nws-alerts.md) |
| Aviation weather — METAR/TAF/SIGMET | ADR 0045 rank 3; registered planned/unavailable | No API key; descriptive server User-Agent | Data/licensing-owner terms record, GeoJSON-only fixed products, validity, 400-record bounds, cache/rate policy, and kill switch | [AWC source record](./docs/data-sources/aviation-weather.md) |
| Tropical cyclones | ADR 0045 rank 4; registered planned/unavailable | No API key; identifiable User-Agent and fixed basin allowlist | Data/licensing-owner terms record, advisory/archive separation, validity, asset bounds, and kill switch | [NHC/CPHC source record](./docs/data-sources/tropical-cyclones.md) |
| Tides, water levels, and currents | ADR 0045 rank 5; registered planned/unavailable | Fixed non-secret application identifier | Data/licensing-owner terms record, station/datum/time-zone and observation/prediction separation, bounds, and kill switch | [CO-OPS source record](./docs/data-sources/coastal-conditions.md) |
| Radar/cloud imagery — nowCOAST | ADR 0045 rank 6; registered planned/unavailable bounded spike | No API key; identifiable User-Agent and fixed ImageServer root | Data/licensing-owner terms record, one bounded AOI/time slice, measured delivery/render cost, and kill switch | [NWS MRMS radar source record](./docs/data-sources/nowcoast-radar.md) |
| Lightning — GOES GLM | ADR 0045 rank 7; registered planned/unavailable bounded spike | No key; fixed GOES-18/19 public bucket roots | Data/licensing-owner terms record, 30-granule/60-MiB spike bounds, measured decode/render cost, and kill switch | [GOES GLM source record](./docs/data-sources/goes-glm.md) |
| Volcano status/history | Deferred by ADR 0045; outside executable registry | Source-specific | Exact USGS-current versus Smithsonian-global/history split and commercial permission remain unresolved | [USGS HANS API](https://volcanoes.usgs.gov/hans-public/api/volcano/default) and [Smithsonian GVP WFS](https://volcano.si.edu/database/webservices.cfm) |
| Current AQI — AirNow | Deferred by ADR 0045; distinct from AQS and outside executable registry | AirNow account/API key | Account/data-use acceptance and preliminary-current versus validated-history semantics remain unresolved | [Request an AirNow account and review its guidelines](https://docs.airnowapi.org/account/request/) |
| Space weather — NOAA SWPC | Deferred by ADR 0045; outside executable registry | Product-specific | Exact operational rather than experimental product/endpoints, time semantics, and intended-use warning remain unresolved | [NOAA SWPC products](https://www.swpc.noaa.gov/products-and-data) |
| NASA Blue/Black Marble imagery | Deferred by ADR 0045; outside executable registry | Product/access-path-specific | Exact GIBS/Earthdata layer, attribution, cache, resolution, rights, and performance boundary remain unresolved | [NASA Worldview/GIBS discovery](https://worldview.earthdata.nasa.gov/) |

---

## §5 — SECURITY AND PRIVACY ARCHITECTURE

1. Register authentication middleware before every protected route or mount protected sub-apps under it. Add route-order regression tests.
2. Use one authentication adapter and one environment contract. `GEV_OPS_TOKEN` remains the local compatibility name until an auth ADR replaces it; do not add competing MCP/API-key variables.
3. Compare bearer secrets with a timing-safe helper after fixed-length normalization. Never log credentials.
4. Local stdio MCP needs no network bearer. Development HTTP may use scoped bearer auth. Production remote MCP must follow the applicable MCP authorization specification and validate issuer, audience/resource, expiry, and scopes.
5. Protect all `/ops/*`, `/mcp`, economic queries that consume quotas, persistence, exports, watches, and privileged collaboration roles. Document any intentionally public health endpoint and ensure it exposes no secrets.
6. Restrict scene read/write to an operator-configured root using canonical paths, extension/size limits, atomic writes, and traversal/symlink defenses.
7. Apply request-body, response, stream, concurrency, duration, and rate limits. Validate `Origin` on HTTP MCP to prevent DNS rebinding.
8. Tenant identity and authorization must exist before BusinessContext persistence. Enforce ownership on every read/write/export/delete and redact private business data from logs and telemetry.
9. Treat provider content as adversarial. Preserve data/instruction separation through prompts, evidence rendering, tool calls, and Tadpole envelopes.
10. Live calls and new sources require feature-flag kill switches. Production writes require explicit human approval.

---

## §6 — GOVERNANCE AND THE TADPOLE SEAM

The five ports remain `AuditSink`, `ApprovalGate`, `BudgetGovernor`, `CapabilityIssuer`, and `AgentEnvelope`.

| Rung | Meaning | Required proof |
|---|---|---|
| M1 Observer | External runtime reads health and audit events | Authenticated, redacted, resumable observation |
| M2 Gatekeeper | External signed approval controls mutations | Verified identity, nonce/expiry, replay defense, denial tests |
| M3 Governor | Shared ledger and durable STASIS control spend | Idempotent settlement, cross-process enforcement, human resume |
| M4 Runtime | Tadpole agent operates the governed tool surface | M1–M3 evidence plus end-to-end failure drills |

M4 may not rely on an auto-generated production signing key, `approve_all`, an in-memory governor, a disconnected Merkle helper, or a fail-open Tadpole fallback. Local seed/demo fallbacks must be explicitly configured and visibly labeled.

---

## §7 — MCP AND AI OPERABILITY

### 7.1 MCP transport target

ADR 0032 pins modern HTTP to `2026-07-28`; GEV also preserves local `2024-11-05` stdio.
Tasks 6.2–6.5 implement the single default-off `/mcp` POST endpoint, scoped authorization,
truthful tool presentation, and bounded local conformance coverage. The published Tadpole
implementation `329d32d6d3940ff4564d94c1797f540065dbc6a0` implements the exact modern HTTP-first and
legacy-stdio-fallback profile, and evidence commit `2dcde21f537cde6885950c5091078e83a2d1bd3c`
proves its fail-closed negotiation and no-replay behavior against deterministic mock servers.
Task 6.5 records the immutable client-source pins, byte-exact stdio transcript, independent
Tadpole mock-server suite, and official GEV loopback harness. The renewed 2026-09-14 Phase 6 exit
certification reproduced those gates plus the repaired cancellation boundary. These are the
accepted local evidence boundary; they do not establish production identity, remote enablement,
or an actual Tadpole-process-to-GEV HTTP integration test.

- Preserve byte- and behavior-compatible `2024-11-05` stdio for local operators and Tadpole
  fallback. HTTP 401/403/5xx, authentication, authorization, STASIS, approval, budget, or other
  governed denials must fail closed and must never trigger a downgrade.
- Expose one modern HTTP MCP endpoint, `/mcp`, supporting POST. Under `2026-07-28`, GET and DELETE
  return 405; do not create a legacy `/mcp/sse` endpoint.
- Implement required `Accept`, `Content-Type`, Host, `Origin`, per-request `_meta`,
  `MCP-Protocol-Version`, `Mcp-Method`, conditional `Mcp-Name`, header/body agreement,
  `server/discover`, JSON/SSE, cancellation, and error behavior.
- Modern HTTP has no protocol session, GET notification stream, DELETE termination, or event-ID
  reconnect. Request-related messages remain on their originating response stream; any future
  long-lived change notification uses authenticated, capability-filtered `subscriptions/listen`.
- Never broadcast one response or notification across unrelated client streams.
- Use the exact official SDK v2 boundary accepted in ADR 0032 for HTTP after OQ-1 is resolved.
  Keep the hand-written stdio boundary and prove it with golden compatibility tests.
- Do not treat a `2024-11-05` initialize request sent to modern `/mcp` as legacy HTTP support.
  The deprecated `2024-11-05` HTTP+SSE binding is out of scope; unsupported version intersections
  fail explicitly, and an actual HTTP-to-stdio fallback requires a separately configured stdio leg.
- Advertise `listChanged: true` only when the server actually emits `notifications/tools/list_changed`.
- Derive `readOnlyHint`, `destructiveHint`, `idempotentHint`, and `openWorldHint` from explicit semantics; “dangerous” is not equivalent to “destructive.”
- Add output schemas and validated structured content. Preserve GEV governance detail in MCP `_meta`, not non-standard annotation fields.

### 7.2 Shared tool execution

Tool definitions, Zod input/output validation, capability checks, STASIS preflight, budget reservation/settlement, approval, audit, execution, and result validation form one shared pipeline used by web, CLI, stdio MCP, and HTTP MCP.

---

## §8 — PRODUCT SCOPE

### 8.1 Geospatial completion

- Satellites: ADR 0034-approved CelesTrak standard GP JSON/OMM ingestion, validated orbital records, deterministic SGP4 propagation, correct time/frame conversion, Cesium layer, health, provenance, attribution, and offline tests; production remains terms-locked until the ADR's approval condition is recorded.
- Cables: validated contracts, fixture-based synthetic seed, optional separately licensed download pack, server/store/layer/UI wiring, provenance, and attribution.
- Existing feeds: migrate to the shared registry and required provenance without changing their provider-to-store-to-render boundaries.
- Operational conditions: after current Phase 5.2, evaluate and sequence NWS alerts, AWC aviation weather, NHC tropical cyclones, NOAA CO-OPS coastal observations/predictions, a deterministic solar terminator, and bounded nowCOAST/GLM imagery. Volcano, AirNow, SWPC, and NASA Blue/Black Marble remain visible candidate entries until separately authorized; discovery is not approval or implementation.

### 8.2 Economic intelligence

- R0: contracts, provenance, source registry, fixtures, pure analysis package, protected preview.
- R1: market and business footprint using ACS, CBP/ZBP, and legally reviewed OSM enrichment.
- R2: workforce using BLS OEWS and LAU with exact series/area/period evidence.
- R3: risk/accessibility using verified FEMA, USGS, EPA, and DOT/BTS products with screening disclaimers.
- R4: authenticated tenant BusinessContext, evidence bundles, governed Tadpole tools, watches, exports, and deletion.

Economic results are decision-support signals, not guarantees, appraisals, legal advice, underwriting decisions, or automated employment decisions.

### 8.3 Operator interaction and evidence UX

- **Progressive disclosure:** compact overview cards open bounded detail panels that may be
  pinned; transient detail has a visible close countdown and resets only on intentional
  interaction. Auto-close never discards an in-progress approval or credential form.
- **Truthful feed health:** Settings and HUD surfaces show observation age, retrieval/cache
  age, last successful update, last error, expected next update, delivery/source mode, and
  exact `stale`, `unavailable`, `configuration required`, `approval required`, or `planned`
  explanations. HTTP success with semantically old observations is degraded, not healthy.
- **Named scenes and wallboard rotation:** reuse the versioned Scene contract for camera,
  layers, selections, AOI, and SimClock offset. A named playlist may rotate scenes, pauses on
  user interaction or priority alerts, and resumes only after a visible configured idle
  interval; no parallel dashboard-state format is permitted.
- **AOI scopes:** compatible point/raster/alert layers may provide selectable radius, range
  rings, distance/bearing inspection, and bounded nudge controls without moving Cesium state
  outside cesium-kit or issuing unbounded provider queries.
- **Alert state machine:** urgency/severity/certainty, threshold step-up, deduplication,
  cooldown, acknowledgement, expiry/cancellation, and restoration of preempted lower-priority
  information are explicit audited states. Audio and external delivery are separately muted/
  authorized and never inferred from a visible map alert.
- **Evidence disagreement:** derived predictions, scores, or estimates visibly preserve and
  link contradictory observations. A “model expected X; observed Y” condition is evidence,
  not an error to hide or an instruction to overwrite either value.
- **Solar context:** a SimClock-driven terminator/day-night layer is computed deterministically
  without a live provider, validated across date/coordinate boundaries, and rendered within
  the existing frame budget.
- **Layer access:** every registered layer remains discoverable. Disabled toggles link to the
  registry-derived Settings → Layer Access workflow in §4.5 rather than failing silently or
  asking users to edit environment files blindly.

---

## §9 — DECISIONS AND OPEN BLOCKERS

### 9.1 Settled in V3

- `PLAN.md` is the repository source of truth; `MASTER_PLAN_V3.md` is an exact named copy. V2 remains unchanged as historical input.
- The default intelligence URL is `/#/intelligence` until deployment proves history-fallback support; any switch to `/intelligence` requires a routing ADR and hosting test.
- MapLibre is a proposed lazy dependency, not an existing capability.
- Satellite ingestion prefers GP/OMM-compatible data rather than a TLE-only design, because legacy TLE cannot represent all newer catalog identifiers.
- OSM/ODbL classification is decided per actual output and extraction risk; no blanket “not a derived database” claim is allowed.
- Prompt-injection tests occur before economic/provider text reaches an LLM or Tadpole, not in a deferred final phase.

### 9.2 Human decisions with deadlines

| ID | Decision | Must be answered before |
|---|---|---|
| OQ-1 | **RESOLVED by ADR 0032; CLIENT-EVIDENCE GATE SATISFIED:** local-only `2026-07-28` HTTP at `127.0.0.1:3000/mcp`, empty Origin allowlist, exact resource/audience, injected test issuer, existing capability scopes, explicit fail-closed stdio fallback, and role owners are accepted. Published Tadpole implementation `329d32d6d3940ff4564d94c1797f540065dbc6a0` and evidence `2dcde21f537cde6885950c5091078e83a2d1bd3c` make the developer's Task 6.2 authorization effective. | Task 6.2 |
| OQ-2 | **RESOLVED by ADR 0042:** M2 signed-approval format, signer/key trust and lifecycle, durable nonce replay protection, and time profile | Task 5.1.3 |
| OQ-3 | **RESOLVED by ADR 0043:** M3 ledger reservation, settlement, refund, idempotency, ambiguity, reconciliation, and outage policy | Task 5.1.4 |
| OQ-4 | Production identity provider, tenant model, roles, retention, export, and deletion requirements | Phase 7 |
| OQ-5 | **RESOLVED by ADR 0057:** Collective Database classification under ODbL 1.0 (unaltered raw OSM geometries extracted into independent datasets); mandatory attribution "© OpenStreetMap contributors (ODbL 1.0)"; rate bounds (>= 1000ms), bounding box span limit (<= 0.5°), strict Overpass QL tag whitelisting; seed mode fixture enforcement | Task 9.3 |
| OQ-6 | Economic provider budgets, cache freshness, permitted live environments, and kill-switch owners | Phase 8 |
| OQ-7 | **RESOLVED by ADR 0034:** CelesTrak standard GP JSON/OMM, synthetic fixture, derived-display-only redistribution, two-hour cache/rate policy, terms-locked production, and GEV platform-administrator kill switch | Task 5.2.3 |

Unanswered questions do not block earlier independent safety work.

### 9.3 Accepted OQ-1 Phase 6 profile

- Bind only `127.0.0.1:3000`; serve modern-only `POST /mcp`; keep
  `GEV_MCP_HTTP_ENABLED=0` by default. The exact Host allowlist is `127.0.0.1:3000`.
  The Origin allowlist is empty: absent is allowed for the non-browser Tadpole client and every
  present Origin is rejected. Remote deployment remains prohibited until authenticated and
  conformant Phase 6 evidence exists; any later remote endpoint requires HTTPS and a separately
  approved hostname.
- The canonical resource and token audience are `http://127.0.0.1:3000/mcp`. Task 6.2 may use only
  injected non-production authority `https://auth.gev.test/` with subject `svc:tadpole-test`.
  Production issuer remains unset and fail-closed; the existing bearer compatibility token is not
  treated as issuer/audience/scope-aware MCP authorization.
- Use existing capability scopes directly: `read.telemetry` for telemetry/budget/AOI reads,
  `read.audit` for audit reads, both for diagnostics, `write.scenes` for scene load/save,
  `write.flags` for feature flags, and `operate.cesium` for globe operations. `agent.voice` grants
  no MCP operator tool. All mutations still traverse shared governance.
- Tadpole explicitly configures primary HTTP `http://127.0.0.1:3000/mcp`, fallback
  `pnpm --filter @gev/ops-mcp start`, and mode `prefer_http`. Fallback is allowed only before any
  tool dispatch on connection-refused/host-unreachable transport failure or a recognized `-32022`
  proving no modern intersection. Any HTTP response, governed denial, TLS failure, malformed data,
  cancellation, or ambiguous execution fails closed; legacy initialization is never sent to
  modern `/mcp`.
- The AI-Tadpole-OS Rust/MCP maintainer owns client corrections, the GEV Phase 6 implementer owns
  the endpoint, and the joint DDS-Solutions integration owner owns cross-repository evidence.
  Published Tadpole implementation `329d32d6d3940ff4564d94c1797f540065dbc6a0`, evidence
  `2dcde21f537cde6885950c5091078e83a2d1bd3c`, task 6.5 transcript/conformance coverage, and the
  renewed exit certification satisfy the bounded Phase 6 evidence obligation. Actual authenticated
  Tadpole-process-to-GEV runtime integration remains Phase 12 work.

---

## §10 — PHASED EXECUTION TRACKER

### Historical phases 0–4 — recorded, not re-certified

The repository contains Phase 0–4 implementation commits. V3 does not repeat their old checked boxes because claims including route protection, dynamic health, Redis, OTel, PWA/MapLibre, source counts, load status, and green smoke tests need evidence reconciliation. Phase 5.0 establishes an honest baseline without deleting working features.

### Phase 5.0 — Safety and source-of-truth bootstrap

- [x] **5.0.1 Secure all existing operations routes.** Move/mount auth before protected handlers; protect audit streaming and seed reload; add route-coverage tests.
- [x] **5.0.2 Repair authentication consistency.** One auth adapter/config, timing-safe comparison, production fail-closed behavior, privileged collaboration-role tests.
- [x] **5.0.3 Create one provider registry.** Derive health, feed/layer/provider counts, modes, CLI status, MCP health, and documentation tables from it.
- [x] **5.0.3a Reconcile release and documentation integrity.** Preserve historical tags, establish the root package manifest as product-version authority, gate release automation, and correct public governance/security/build claims.
- [x] **5.0.3b Make local MCP truthful and confine scene files.** Remove fabricated console-state results from the default stdio surface, sandbox scene I/O, and replace tautological diagnostics with verified evidence.
- [x] **5.0.3c Repair current server and collaboration trust boundaries.** Derive audit identity from auth, enforce human-only resume, harden WebSocket/room boundaries, validate CRDT updates, stop client echo, and add bounded abuse controls.
- [x] **5.0.4 Make ADG meaningful.** Validate symbol membership, paths, phase/status/version claims, plan-copy equality, and designated root docs; distinguish explicitly planned paths from implemented paths.
- [x] **5.0.5 Restore the quality baseline.** Fix web lint and Playwright smoke timeout by root cause; run uncached affected lint/typecheck/test/build/QA.
- [x] **5.0.6 Reconcile architectural drift.** Inventory direct wall-clock use, files over 500 lines, hardcoded design colors, duplicate Cesium dependencies, and claimed-but-absent stack items; fix or create scoped follow-up ADR tasks.
- [x] **5.0 exit:** no unprotected privileged route; status is registry-derived; plan copies match; ADG detects seeded drift; all mandatory baseline gates green.

#### Completed brief for task 5.0.1

```text
[SCOPE_CONTRACT] apps/server/src/index.ts, apps/server/src/middleware/opsAuth.ts,
and focused server authentication/route tests. Out of scope: MCP transport,
economic features, provider refactors, production deployment, and README.md.

[PERFORMANCE_THRESHOLD] With auth required and GEV_OPS_TOKEN configured, every
protected /ops/* route returns 401 without/with invalid bearer credentials;
authorized requests retain existing behavior; missing production configuration
fails closed; focused tests and affected lint/typecheck/test pass; zero live calls.

[ARCHITECTURE_MODE] PLAN.md §2 rules 1–10 and §5. Register protection before
handlers, preserve audit-before-action and STASIS order, and use the existing auth
contract until task 5.0.2. No deviations without ADR.

[FAILURE_MODES] Do not make privileged routes public to preserve a test. Keep an
explicitly public health route minimal and documented. If Hono mount ordering cannot
be proven by tests after three approaches, record LOGIC_BLOCKER with alternatives.
```

#### Completed brief for task 5.0.2

```text
[SCOPE_CONTRACT] apps/server/src/middleware/opsAuth.ts, apps/server/src/index.ts,
apps/server/src/routes/voice.ts, apps/server/src/routes/collab.ts, and focused
server authentication/voice/collaboration tests. Out of scope: MCP transport,
provider/economic work, production deployment, README.md, and later Phase 5 tasks.

[PERFORMANCE_THRESHOLD] One configured auth adapter governs operations, voice-session
provisioning, and privileged collaboration roles; fixed-length normalized bearer
comparison is timing-safe; missing production configuration fails closed; invalid or
missing credentials never mint operator/ai_copilot authority; focused tests and
changed-file lint plus affected typecheck/test pass; zero live calls.

[ARCHITECTURE_MODE] PLAN.md §2 rules 1–10 and §5. Keep GEV_OPS_TOKEN as the sole local
compatibility token, inject one configuration through composition, preserve explicit
local seed behavior, and do not introduce a second auth environment contract. No
deviations without ADR.

[FAILURE_MODES] Never generate a production credential or elevate a caller when auth
configuration is absent. Normalize values before timing-safe comparison so unequal
lengths cannot throw or leak an early mismatch. Preserve viewer-only collaboration
access without granting the requested privileged role. If one adapter cannot cover
all three surfaces after three tested approaches, record LOGIC_BLOCKER with evidence
and bounded alternatives.
```

#### Completed brief for task 5.0.3

```text
[SCOPE_CONTRACT] packages/contracts provider-registry contracts/exports,
packages/providers typed registry/exports, apps/server health composition/routes,
packages/cli status/feeds commands, packages/ops-mcp feed-health tooling, focused
tests, and generated provider documentation tables in DATA_SOURCES.md or a dedicated
generated artifact. Out of scope: provider adapter rewrites, new/live sources, UI
visual redesign, economic work, production deployment, README.md, and later tasks.

[PERFORMANCE_THRESHOLD] One typed registry is the executable source for provider,
feed, and layer identities; implementation state; mode; health; and derived counts.
Server health, feed health, CLI status, MCP feed health, and generated documentation
agree in contract tests; no second hardcoded provider summary remains in those
surfaces; seed tests make zero live calls; changed-file lint and affected
typecheck/test pass.

[ARCHITECTURE_MODE] PLAN.md §2 rules 1–13, §3 boundaries, and §4 registry terminology.
Contracts validate the registry boundary; providers own source metadata; consumers
derive views without mutating registry truth. Preserve provider → store → consumer
boundaries and SimClock usage. No deviations without ADR.

[FAILURE_MODES] Do not conflate provider, feed, and layer counts or mark planned,
download-pack, cable, or satellite work as active. Health must reflect declared
implementation/mode rather than default every entry to healthy. Do not call live
providers to populate status or documentation. If one registry cannot serve all
scoped consumers after three tested approaches, record LOGIC_BLOCKER with drift
evidence and bounded alternatives.
```

#### Authorized brief for task 5.0.3a

```text
[SCOPE_CONTRACT] PLAN.md, MASTER_PLAN_V3.md, VERSION_CONTROL.md, README.md,
SECURITY.md, CHANGELOG.md, .github/workflows/release.yml, the root/runtime version
source, scripts/adg.mjs only for removal of its hardcoded expected version, and
focused documentation/version tests. Preserve the existing README.md terminology
edit. Out of scope: MCP implementation, collaboration/runtime security fixes,
provider/UI work, live services, tag deletion, or history rewriting.

[PERFORMANCE_THRESHOLD] One authoritative version source; no hardcoded ADG expected
version; release automation cannot create another release until the documented human
policy gate passes; root documentation accurately labels seed/demo governance and
current layer state; designated documentation checks pass; focused tests and
typechecks pass; plan copies remain byte-identical; zero live calls.

[ARCHITECTURE_MODE] PLAN.md §2 rules 7 and 13, §3 installed-versus-proposed truth,
§6 M-rung evidence requirements, task 5.0.4 prerequisites, and ADR 0030. Preserve
published tag history and distinguish historical releases from production-readiness
criteria.

[FAILURE_MODES] Do not rewrite or delete existing tags, claim durable tamper evidence,
mark simulated M2/M3 as production integration, or weaken readiness criteria merely
to match current versions. If the future release scheme cannot be selected
unambiguously, record DOC_BLOCKER with bounded choices and stop before changing
release automation.
```

#### Authorized brief for task 5.0.3b

```text
[SCOPE_CONTRACT] packages/ops-mcp/src/tools.ts, packages/ops-mcp/src/server.ts,
focused packages/ops-mcp tests, packages/contracts/src/tools.ts and its focused tests
only where truthful availability/output contracts require change, and packages/cli
demo wording/tests only to preserve explicit simulation labeling. Out of scope: web
tool executors, Streamable HTTP MCP, Phase 5.1 shared-runtime consolidation, server
routes, collaboration/UI work, live services, and production deployment.

[PERFORMANCE_THRESHOLD] Default stdio tools/list exposes only tools backed by current
context state or verified evidence; the six console-only placeholder tools are absent
and direct calls fail explicitly rather than return plausible data. Scene reads and
writes are confined to an operator-configured root (default .gev/scenes), accept only
.json, cap input at 1 MiB, reject traversal/absolute/UNC/symlink escape, and save
atomically without overwriting outside the root. Scene results report only values
derivable from SceneState. Diagnostics pass only after the checked operation succeeds.
Focused tests cover Windows/POSIX traversal, symlink escape where supported,
oversized input, unsupported tools, audit ordering, and zero live calls; changed-file
lint plus affected typecheck/test pass.

[ARCHITECTURE_MODE] PLAN.md §2 rules 1, 7, 8, 10, and 13; §5 rules 6–8; §7.2 shared
tool truth; and the local-stdio exception in §5 rule 4. Fail closed at capability and
filesystem boundaries. Preserve the CLI demo only as visibly labeled simulation; do
not pre-implement HTTP MCP or the Phase 5.1 shared context.

[FAILURE_MODES] Never make fabricated output acceptable merely by adding a subtle
simulated flag, never authorize arbitrary paths because stdio is local, and never use
string-prefix containment. Do not follow a symlink outside the configured root or
leave a partially written scene. If cross-platform canonical confinement cannot be
made deterministic after three tested approaches, record LOGIC_BLOCKER with failing
path cases and bounded alternatives.
```

#### Ready-to-authorize brief for NEXT_TASK 5.0.3c

```text
[SCOPE_CONTRACT] apps/server/src/index.ts, apps/server/src/middleware/opsAuth.ts,
apps/server/src/routes/{collab,voice}.ts, packages/contracts/src/collab.ts,
packages/core/src/collabDoc.ts, apps/web/src/stores/collab.svelte.ts,
apps/web/src/components/CollabBar.svelte, packages/cesium-kit/src/collabLayer.ts, and
focused core/server/web-compatible tests. Out of scope: production identity/tenancy,
HTTP MCP, provider refactors, follow-camera redesign, live services, and Phase 5.1
durable governance.

[PERFORMANCE_THRESHOLD] Audit actor comes only from the auth decision; tokenless local
seed access cannot perform human-only resume. WebSocket Origin comparison is parsed
and exact, missing Origin is rejected, and URL room ID must equal the verified token
room. Room enumeration/detail requires operations auth. Join responses contract-validate
the assigned role and clientId; self-presence is not rendered or followable. Authorized
CRDT updates validate on a staged document before commit, invalid updates do not poison
the room, and remote-origin updates are never echoed. In-memory limits enforce at most
5 voice sessions, 20 joins, and 20 WebSocket upgrades per client per minute pending
Phase 7 tenant policy. Focused spoofing, Origin, room-binding, poisoning, echo, limit,
and role-downgrade tests pass with injected clocks and zero live calls.

[ARCHITECTURE_MODE] PLAN.md §2 rules 1, 6–10, and 13; §5 authentication, origin,
limits, and human-resume requirements; existing viewer-only seed access; and the
providers → stores → UI/Cesium boundary. Use design tokens for touched UI and read
docs/DESIGN.md before UI edits. No new auth environment contract or transport-specific
governor.

[FAILURE_MODES] Never trust X-Actor, silently treat local-dev as human, mutate the live
Y.Doc before validation, rebroadcast remote updates, compare Origin by prefix, or make
room IDs decorative. Rate limits must not call live services or rely on wall-clock in
tests. If staged Yjs validation cannot preserve valid concurrent updates after three
tested approaches, record LOGIC_BLOCKER with minimal binary fixtures and bounded
alternatives.
```

#### Completed brief for task 5.0.4

```text
[SCOPE_CONTRACT] scripts/adg.mjs, focused ADG fixture/test harness and package
scripts, read-only validation of designated root documentation and source exports,
and the synchronized plan checkpoint pair. Out of scope: product feature code,
provider/runtime refactors, UI/HUD changes, live services, production deployment,
and rewriting pre-existing README.md prose unless a DOC_BLOCKER is separately
authorized for reconciliation.

[PERFORMANCE_THRESHOLD] The current repository passes `pnpm docs:check`; seeded
missing paths, missing symbol membership, stale phase/status/version claims, and
PLAN.md/MASTER_PLAN_V3.md drift each fail deterministically with actionable file and
line evidence. Explicitly planned paths pass only through a narrow documented marker,
not a broad allowlist. Focused ADG tests, changed-file lint, and affected
typecheck/test pass.

[ARCHITECTURE_MODE] PLAN.md §2 rules 7 and 13, §3 installed-versus-proposed truth,
§10 task 5.0.4, and ADR 0030 plan-copy invariants. Validate symbols as members of
their declared modules rather than repository-wide substrings. Keep implemented and
planned references distinct and preserve the exact plan-mirror check. No deviations
without ADR.

[FAILURE_MODES] Do not make the gate green by ignoring designated root docs,
generated artifacts, missing symbols, or broad classes of planned paths. Exclude
build output and dependencies deliberately, and keep diagnostics stable across line
endings. If current root documentation contradicts PLAN.md, stop with DOC_BLOCKER and
request the smallest reconciliation scope. After three tested parser/validation
approaches fail, record LOGIC_BLOCKER with false-positive/false-negative evidence and
bounded alternatives.
```

#### Ready-to-authorize brief for NEXT_TASK 5.0.5

```text
[SCOPE_CONTRACT] Existing Biome failures under apps/web; formatting-only baseline
failures in apps/server/src/middleware/costGovernor.ts and apps/server/test/load.test.ts;
e2e/smoke.spec.ts plus only the Playwright/Vite/server startup helpers required to
root-cause its late filter-interaction timeout; and
packages/cesium-kit/test/frameBudget.test.ts for the recorded benchmark-title/assertion
mismatch. Out of scope: new product features, visual redesign, provider/runtime
refactors, live services, production deployment, and Phase 5.1 work.

[PERFORMANCE_THRESHOLD] Root lint is green without ignoring files; the canonical smoke
passes within its existing 30-second budget using condition waits only; the Cesium
benchmark title, measurement, and assertion enforce one honest ADR-backed threshold;
uncached affected lint/typecheck/test/build and canonical QA pass; zero live calls.

[ARCHITECTURE_MODE] PLAN.md §2 rules 2, 3, 6, 9, and 13; §3 UI/Cesium boundaries;
§13 acceptance policy; ADRs 0023–0025; and docs/DESIGN.md for every touched UI file.
Preserve provider → store → UI/Cesium flow, the rAF queue, SimClock determinism, and
existing design tokens. No deviations without ADR.

[FAILURE_MODES] Do not raise the smoke timeout, add fixed sleeps, skip lint paths,
weaken a benchmark to match a slow run, or hide a rendering/startup race with retries.
Preserve real-render screenshot evidence. If three measured approaches cannot isolate
the timeout or frame-budget mismatch, record LOGIC_BLOCKER with traces, timing evidence,
and bounded alternatives.
```

#### Completed brief for task 5.0.6

```text
[SCOPE_CONTRACT] Repository-wide inventory and narrowly scoped reconciliation for
direct wall-clock use, source files over 500 lines, hardcoded UI/design colors,
simultaneous cesium/@cesium/engine dependencies, and documentation claims for absent
stack items. Add focused ADR or follow-up task evidence where a safe fix exceeds this
task. Out of scope: new product features, visual redesign, provider/runtime feature
work, dependency removal without measured runtime/bundle proof, live services,
production deployment, and Phase 5.1 work.

[PERFORMANCE_THRESHOLD] A deterministic checked-in inventory classifies every finding
as compliant, fixed, ADR-exempt, or a bounded follow-up with owner/gate. Safe in-scope
fixes pass root lint, affected typecheck/test/build, ADG, bundle budgets when dependency
claims change, and canonical QA when rendering/UI files change. Zero live calls.

[ARCHITECTURE_MODE] PLAN.md §2 rules 1, 6, 13, and 15; §3 boundaries and installed-
versus-proposed truth; §13 acceptance policy; ADRs 0023–0025, 0030, and 0039; and
docs/DESIGN.md for UI color findings. Preserve SimClock, cesium-kit ownership, design
tokens, and package-manifest truth. No dependency or architecture change without
measured evidence and an ADR.

[FAILURE_MODES] Do not mechanically replace permitted infrastructure clocks, split
cohesive files without ownership evidence, normalize intentional Cesium package usage,
or make docs true by deleting valid caveats. Do not add broad ignore lists or arbitrary
color exceptions. After three failed reconciliation approaches for one finding, record
LOGIC_BLOCKER with exact paths, measurements, and bounded alternatives.
```

### Phase 5.1 — Durable shared governance

- [x] 5.1.1 Compose one shared runtime context for server, CLI connection mode, MCP transports, and tools; persist budget/STASIS state transactionally.
- [x] 5.1.2 Consolidate the duplicate tool executors into one validated governance pipeline.
- [x] 5.1.3 Implement real M2 approval verification after OQ-2; production defaults deny when the gate is unavailable.
- [x] 5.1.4 Implement M3 ledger reservation/settlement after OQ-3; retries are idempotent and outage behavior is fail closed for billable/mutating work.
- [x] 5.1.5 Add a versioned hash-chain migration to the SQLite audit WAL, integrity verification, redaction, retention, and corruption tests.
- [x] 5.1 exit: two-process tests prove shared STASIS; only a human resume clears it; approvals resist replay; audit tampering is detected.

#### Ready-to-authorize brief for NEXT_TASK 5.1.1

```text
[SCOPE_CONTRACT] apps/server shared runtime composition; packages/governance durable
budget/STASIS state and migrations; packages/ops-mcp transport/tool context wiring;
packages/cli connected/local status path; required contracts and focused tests. Out
of scope: tool-executor consolidation (5.1.2), real M2 approvals (5.1.3), M3
reservation/settlement (5.1.4), audit hash-chain work (5.1.5), live Tadpole/services,
production deployment, provider work, and UI features.

[PERFORMANCE_THRESHOLD] Deterministic two-process and restart tests prove one
transactionally persisted budget/STASIS state, cross-process breach visibility, and
human-only resume. Connected CLI/MCP/server paths report the same state; offline status
remains explicitly non-authoritative. Root lint, affected uncached typecheck/test/build,
ADG, architecture drift, and canonical seed-mode gates pass with zero live calls.

[ARCHITECTURE_MODE] PLAN.md §2 rules 1, 2, 3, 8, and 13; §3 boundaries/data flow;
ADRs 0016, 0017, 0027, 0030, 0039, and 0040. Compose one runtime context; use versioned
SQLite migrations/transactions and SimClock. No process-local fallback may claim
shared authority.

[FAILURE_MODES] Do not create separate governors per transport, auto-resume STASIS,
fail open on lock/corruption, infer shared state from an offline CLI, or mix later
approval/ledger/hash-chain scope into this task. Exercise Windows SQLite locking and
crash/restart behavior. After three failed persistence/concurrency approaches, record
LOGIC_BLOCKER with database evidence and bounded alternatives.
```

#### Ready-to-authorize brief for NEXT_TASK 5.1.2

```text
[SCOPE_CONTRACT] packages/core governed tool executor and focused tests;
packages/ops-mcp tool-handler registration, context/transport wiring, and focused tests;
packages/contracts tool schema/metadata extraction needed to keep the registry file under
its ADR 0040 split gate; apps/web voice/co-user executor wiring and packages/cli demo only
where required to consume the same pipeline. Out of scope: real M2 verification (5.1.3),
M3 reservation/settlement (5.1.4), audit hash chains (5.1.5), HTTP MCP (Phase 6), new
tools/features, live services, provider work, visual redesign, and production deployment.

[PERFORMANCE_THRESHOLD] Exactly one executor lifecycle owns input validation, durable
STASIS/budget checks, audit intent/outcome ordering, approval invocation, handler dispatch,
output validation, and error normalization for every registered consumer. Stdio retains
exactly its seven permitted tools; unsupported tools remain unadvertised and fail before
action. Tests prove no double execution/audit, no orphan outcome, identical blocked/error/
success semantics across consumers, fail-closed missing handlers/ports, and validated
structured output. Root lint, affected uncached typecheck/test/build, ADG, architecture
drift, and canonical seed-mode gates pass with zero live calls.

[ARCHITECTURE_MODE] PLAN.md §2 rules 1–3, 7–8, 10–11, and 13; §3 boundaries/data flow;
ADRs 0027, 0039, 0040, and 0041. Reuse the task 5.1.1 durable runtime context and
SimClock. Split contract schemas/metadata/projections cohesively under ADR 0040; preserve
transport capability filters and filesystem confinement. No deviation without ADR.

[FAILURE_MODES] Do not wrap one executor around another, audit the same action twice,
emit an outcome for an intent that was never stored, let schema failure reach a handler,
make browser-local state claim shared authority, widen stdio capabilities, auto-approve,
or claim M3 settlement/idempotency. Preserve intent-before-mutation and outcome-after-
success/failure. After three failed parity approaches, record LOGIC_BLOCKER with the exact
consumer/lifecycle mismatch and bounded alternatives.
```

#### Authorized brief for completed task 5.1.3

```text
[SCOPE_CONTRACT] The accepted OQ-2 decision and its ADR; packages/contracts approval
request/result fields only where the approved signed format requires them;
packages/governance M2 signature, signer/key, nonce, expiry, and gate-availability
verification; task 5.1.2 executor/runtime wiring only where required to consume the
verified gate; focused server, MCP, CLI, and governance tests. Out of scope: M3
reservation/settlement (5.1.4), audit hash chains (5.1.5), HTTP MCP (Phase 6), identity/
tenancy (Phase 7), new tools/features, provider work, visual redesign, live services not
explicitly approved by OQ-2, and production deployment.

[PERFORMANCE_THRESHOLD] Deterministic tests prove approved signatures bind the exact
intent, scopes, signer, nonce, issue/decision time, and expiry defined by OQ-2; tampering,
replay, stale/future decisions, wrong signers/keys/scopes/intents, and unavailable gates
fail before handler dispatch. Production policy defaults deny when verification is absent
or unavailable; explicit seed/test policy remains labeled and deterministic. The shared
executor retains one intent/outcome pair and identical blocked/error semantics. Root lint,
affected uncached typecheck/test/build, ADG, architecture drift, and canonical seed-mode
gates pass with zero unauthorized live calls.

[ARCHITECTURE_MODE] PLAN.md §2 rules 1–3, 7–8, and 10–11; §3 boundaries/data flow;
ADRs 0027, 0039, 0040, and 0041 plus the accepted OQ-2 ADR. Reuse the durable runtime
context, shared executor, and SimClock. Verification occurs at the ApprovalGate boundary;
private signing material never enters contracts, logs, browser bundles, fixtures, or error
messages. No contract/default/policy deviation without ADR.

[FAILURE_MODES] OQ-2 is resolved by ADR 0042. Do not retain
production auto-approval, accept unsigned/self-signed approvals, trust caller-supplied
identity, reuse nonces, fail open on key/gate/storage errors, or mix M3 settlement into the
gate. After three failed verification/replay approaches, record LOGIC_BLOCKER with exact
cryptographic/state evidence and bounded alternatives.
```

#### Authorized brief for completed task 5.1.4

```text
[SCOPE_CONTRACT] The accepted OQ-3 decision, review amendments, and ADR; packages/contracts
versioned reservation, settlement, refund, idempotency, ambiguity, recovery, and human
reconciliation contracts; packages/governance versioned SQLite migration/repository and M3
adapter; shared runtime and task 5.1.2 executor wiring required to reserve before action and
settle/refund afterward; billable server reads and seed reload; protected human server and
local/connected CLI reconciliation surfaces; focused server, MCP, CLI, core, contract, and
governance tests. Out of scope: audit hash chains (5.1.5), HTTP MCP (Phase 6), identity/
tenancy (Phase 7), compensating credits for settled charges, budget-period rollover,
background sweepers, AI/MCP reconciliation tools, new provider/tool features, visual
redesign, unauthorized live services, and production deployment.

[PERFORMANCE_THRESHOLD] Deterministic restart, crash/fault-injection, concurrency,
two-process, bind-time-version restart, and property tests prove one reservation and at
most one terminal settlement/refund per operation ID; retries replay without redispatch or
double spend; changed fingerprints conflict; consumers retain the original operation ID.
Tests prove conditional expiry, M2 denial/unavailability refunds, zero-cost mutation
reservations, full overrun accounting with BUDGET_BREACH precedence, database-enforced
terminal immutability/transitions, post-canonical 256 KiB result bounds without a reference
bypass, available-funds invariants, typed lock/outage failure, separate evidence-bearing
human reconciliation, and resume refusal while any operation is IN_DOUBT. Root lint,
affected typecheck/test/build, ADG, architecture drift, canonical seed-mode unit/load/
performance, and Playwright gates pass with zero live-service calls.

[ARCHITECTURE_MODE] PLAN.md §2 rules 1–3, 7–11, and 13; §3 boundaries/data flow; ADRs
0027, 0039, 0040, 0041, and 0042 plus accepted ADR 0043. Reuse the shared runtime,
SimClock, integer micro-USD storage, versioned SQLite migrations, one executor, and one
transport-independent ledger authority. Fingerprints store their versioned bind-time
components; absent tenant is null and absent executor actor normalizes to ai. The current
persisted period is pinned with no rollover. Database checks/triggers enforce state
transitions; post-commit subscriber notification is best effort and durable rows are
authoritative. No contract/default/outage-policy deviation without ADR.

[FAILURE_MODES] OQ-3 is resolved by ADR 0043. Do not use check-then-write accounting,
underdeclare the maximum to fit budget, mint a fresh operation ID after a non-success,
double-settle retries, reuse an operation ID across different bound components, release
funds after an ambiguous executed outcome, refund EXECUTING without proof of no effect and
no charge, fail open or expose raw SQLite errors when the ledger is locked/corrupt/
unavailable, auto-resume after reconciliation, add an unattended sweeper/reconciliation
tool, or fold audit hash-chain work into M3. After three failed concurrency/recovery
approaches, record LOGIC_BLOCKER with exact ledger rows, transitions, crash point, and
bounded alternatives.
```

#### Ready-to-authorize brief for NEXT_TASK 5.1.5

```text
[SCOPE_CONTRACT] packages/governance versioned SQLite audit-chain migration, append and
integrity-verification repository, redaction/retention policy enforcement, and corruption
handling; shared runtime wiring; packages/contracts audit integrity/status contracts only
where required; local/connected CLI and protected server inspection surfaces; focused
governance, server, CLI, MCP, migration, two-process, and fault-injection tests. Out of
scope: changing ADR 0043 M3 accounting semantics, HTTP MCP (Phase 6), production identity/
tenancy (Phase 7), provider/economic work, new tools/features, UI redesign, live services,
production deployment, and rewriting or deleting historical evidence without an approved
retention transition.

[PERFORMANCE_THRESHOLD] Deterministic migration tests preserve every existing audit and
M3 row while establishing a versioned genesis/checkpoint; two-process tests prove one
ordered append chain across shared writers. Verification detects changed payloads, hashes,
links, deletion, insertion, reordering, truncation, and malformed/corrupt storage without
silently repairing it. Redaction tests prove secrets, credentials, raw private tenant data,
and unbounded provider/tool content never enter durable audit fields. Retention tests prove
approved pruning preserves a verifiable signed/versioned boundary and cannot erase active
incident or IN_DOUBT evidence. Root lint, affected uncached typecheck/test/build, ADG,
architecture drift, canonical seed-mode unit/load/performance, and Playwright gates pass
with zero live-service calls.

[ARCHITECTURE_MODE] PLAN.md §2 rules 1–3, 7–12; §3 boundaries/data flow; ADRs 0027,
0039–0043. Reuse the shared SQLite authority, BEGIN IMMEDIATE transaction boundary,
SimClock, and audit-before-action lifecycle. Hash inputs use a documented canonical byte
encoding and explicit chain/schema version; verification is transport-independent and
fail closed. Redaction happens before persistence, retention is auditable, and no consumer
may claim integrity from an in-memory or process-local chain. No algorithm, canonicalization,
retention, repair, or outage-policy deviation without ADR.

[FAILURE_MODES] Do not label the existing in-memory demo helper as durable integrity,
rewrite history during migration, hash non-canonical serialization, permit parallel writers
to fork the chain, omit audit rows on failed actions, persist secrets/private tenant data,
silently repair or auto-delete corruption, treat a truncated tail as valid, or let retention
remove active incident/reconciliation evidence. If the migration cannot preserve existing
rows byte-for-byte or three tested concurrency/corruption approaches fail, record
DOC_BLOCKER or LOGIC_BLOCKER with exact row/hash/migration evidence and bounded alternatives.
```

### Phase 5.2 — Provenance and missing geospatial layers

- [x] 5.2.1 Add required provenance and registry contracts; retrofit existing adapters and UI badges using `SimClock`.
- [x] 5.2.2 Complete cables: Zod contracts, fixture seed, validated optional pack, server/store/layer/UI, kill switch, health, tests, and license ADR.
- [x] 5.2.3 Complete satellites under ADR 0034: GP/OMM adapter, deterministic fixture, propagation/frame conversion, server/store/layer/UI, kill switch, health, tests, and source controls.
- [x] 5.2.4 Generate DATA_SOURCES entries/counts from the registry and label implementation/mode accurately.
- [x] 5.2 exit: every implemented provider validates and carries provenance; seed mode makes zero network calls; satellite/cable smoke and performance budgets pass.

#### Authorized 4-Pillar brief for completed task 5.2.1

```text
[SCOPE_CONTRACT] packages/contracts required versioned DataProvenance, explicit
observation-period/vintage availability, registry-owned freshness-policy, and provider-
registry projection contracts; packages/providers executable registry and existing
implemented adapters; apps/server response boundaries and stores only where needed to
carry validated provenance; apps/web existing badge surfaces and focused tests, replacing
hardcoded mode text and adding source/mode/freshness presentation derived from validated
provenance and registry state; DATA_SOURCES.md provenance references while preserving its
registry-generated artifact; reserved ADR 0035 for the versioned provenance contract; and
root .gitattributes only as needed for deterministic LF checkout/lint behavior without an
unrelated mass-formatting diff. Out of scope: cable completion (5.2.2), satellite work
(5.2.3), generated documentation counts (5.2.4), new providers/layers, provider-to-store-
to-Cesium rewrites, live calls, production deployment, identity/tenancy, economic
contracts, and visual redesign.

[PERFORMANCE_THRESHOLD] Every implemented provider response validates required source,
canonical URL, SimClock retrieval time, explicit observation period/vintage availability,
mode, license/terms, attribution, schema version, and fixture/cache identity where
applicable. ADR 0035 defines the contract version and registry-owned per-feed freshness
thresholds from measured or existing policy; cache TTL/retry fallback and provenance
freshness remain distinct unless that ADR maps them to one source of truth. FlightBatch.time
and equivalent provider-native fields retain observation/snapshot semantics, while
provenance retrieval time records the SimClock boundary event; no ambiguous second time
truth is introduced. Registry projections and UI badge surfaces consume the contract
without optional-provenance or hardcoded-summary/mode fallbacks. Frozen- and steppable-
clock tests prove deterministic timestamps and fresh/stale boundary transitions; malicious
or missing provenance fails at provider and server boundaries. Root lint passes in the
Windows task checkout and CI with no unrelated line-ending churn; affected uncached
typecheck/test/build, ADG, architecture drift, bundle budgets, canonical seed-mode unit/
load/performance, and Playwright gates pass with zero live calls.

[ARCHITECTURE_MODE] PLAN.md §2 rules 1, 4–7, 9, and 12–15; §3 provider → store →
UI/Cesium data flow; §4.1–§4.2; docs/DESIGN.md; ADRs 0015, 0020, 0023–0025, 0029,
0039, and 0040; create and accept reserved ADR 0035 for this contract. Reuse the typed
executable registry and SimClock. Validate once at provider/server trust boundaries, keep
provenance required through stores and UI reads, and preserve cesium-kit ownership and the
rAF queue. Registry projections remain the only UI/server/docs source for provider identity,
mode, health, freshness policy, and generated documentation state. No source/license/mode/
default, freshness-policy, or contract-version deviation without ADR evidence.

[FAILURE_MODES] Do not make provenance optional, synthesize retrieval time from wall clock,
conflate upstream observation time with retrieval/cache time, silently reuse cache TTL as a
freshness threshold, label seed/cache/download-pack data live, infer license or attribution,
duplicate registry truth in UI/server/docs, hand-edit generated counts, make a live call in
tests, create broad line-ending-only churn, or fold cables/satellites into this retrofit.
Provider records with absent vintage must use an explicit contract-approved unavailable
representation, not an invented date. If one contract cannot truthfully model an existing
source after three attempts, record LOGIC_BLOCKER with the provider payload, license
evidence, and bounded union/version alternatives.
```

#### Authorized 4-Pillar brief for completed task 5.2.2

```text
[SCOPE_CONTRACT] packages/contracts cable landing-point, route, catalog, pack-manifest,
and response contracts with required DataProvenance v1; packages/providers replacement of
the current local cable interfaces and embedded synthetic topology with a contract-validated
fixture adapter plus a separately validated optional download-pack loader; executable
registry cable implementation/mode/freshness state; apps/server bounded seed catalog route,
explicit cable kill switch, cache/governance composition, health, and only the local operator
surface needed to activate a verified optional pack; packages/cesium-kit cable/landing-point
controller through the rAF queue; apps/web polling/store/layer toggle, counts, filters only if
supported by the contract, and provenance presentation; generated registry artifact and
source-specific cable documentation; focused tests and reserved ADR 0036 for licensing,
pack integrity, activation, and fallback policy. Out of scope: satellite work (5.2.3), broad
DATA_SOURCES generation changes (5.2.4), arbitrary remote URLs/files, bundled TeleGeography
or other non-commercial geometry, automatic downloads, production identity/tenancy, new
provider families, economic features, and visual redesign.

[PERFORMANCE_THRESHOLD] Seed mode reads one checked-in synthetic fixture, validates the
complete catalog plus provenance, renders cable routes and landing points, and opens zero
network sockets. Optional pack activation requires explicit local human authorization,
allowlisted pinned-fetch, mandatory expected SHA-256, bounded size/timeout/feature count/
coordinate depth, contract validation before activation, and an auditable intent/outcome;
failure leaves the last valid seed state and truthful health without partial activation.
The registry derives the cable mode, health, counts, freshness threshold, cache TTL, and UI
labels with no duplicate summary. Kill-switch-off prevents seed and pack reads before
dispatch. Deterministic FrozenClock tests preserve pack observation/vintage separately from
retrieval time; malicious GeoJSON, traversal-like identifiers, invalid coordinates, hash
mismatch, absent consent, disabled state, and missing provenance fail closed. A bounded
1,000-segment fixture drains within the existing 16.6 ms Cesium p95 frame budget; root lint,
affected uncached lint/typecheck/test/build, ADG, architecture drift, bundle budgets, canonical
unit/load/performance, and Playwright cable-toggle/provenance smoke pass with zero live calls.

[ARCHITECTURE_MODE] PLAN.md §2 rules 1, 4–7, 9, and 12–15; §3 provider → store →
UI/Cesium flow; §4.1–§4.2; docs/DESIGN.md; ADRs 0015, 0020, 0023–0025, 0029, 0035,
0039, and 0040; create and accept reserved ADR 0036. Contracts and executable registry are
the only source for cable identity, mode, health, source/license/attribution, freshness, and
provenance. Keep all imperative Cesium ownership in cesium-kit, frame writes in the rAF
queue, domain/provider time behind SimClock, outbound transport behind pinned-fetch, and
download-pack activation behind the shared audit/approval/budget/STASIS path. No license,
pack-host, hash, fallback, activation, or cache-policy deviation without ADR evidence.

[FAILURE_MODES] Do not preserve the current unvalidated local interfaces, embedded synthetic
objects, random UUID fallback, JSON type assertions, caller-selected URLs/paths, optional
hashes, or a public boolean that claims license consent. Do not bundle NC geometry, label
synthetic data TeleGeography/live, invent landing points absent from the source, render
unvalidated colors/coordinates, bypass the registry/provenance contract, hand-edit generated
counts, make network calls in seed tests, or silently fall back from a rejected pack while
claiming pack mode. If current official terms, distributable fields, or a stable allowlisted
pack endpoint cannot be evidenced, keep download_pack unavailable and record DOC_BLOCKER;
after three contract/parser approaches fail, record LOGIC_BLOCKER with bounded alternatives.
```

#### Decision-ready 4-Pillar brief for NEXT_TASK 5.2.3

OQ-7 Option A is resolved by accepted ADR 0034. The exact brief below still requires explicit
developer authorization before implementation or live-source access begins.

```text
[SCOPE_CONTRACT] Under accepted ADR 0034, packages/contracts bounded GP/OMM satellite
catalog, orbital element, propagated state,
batch, and response contracts with required DataProvenance v1; packages/core deterministic
SGP4 propagation and time/reference-frame conversion behind SimClock; packages/providers
one CelesTrak standard-GP JSON/OMM adapter, one GEV-authored synthetic deterministic fixture,
strict boundary validation, kill switch, and executable-registry mode/health/freshness;
apps/server bounded governed/cache-aware catalog and propagation routes; packages/cesium-kit
satellite controller through the rAF queue; apps/web polling/store/layer toggle, counts,
selection, and provenance presentation; focused tests and source-specific documentation.
Out of scope: direct Space-Track, supplemental/historical GP, TLE-only contracts, credentials,
caller-selected URLs or catalog groups, raw catalog mirroring/downloads, browser-to-provider
calls, live calls without separate explicit developer instruction, cable changes,
DATA_SOURCES generator redesign (5.2.4), production identity/tenancy, economic features,
and visual redesign.

[PERFORMANCE_THRESHOLD] ADR 0034 controls source, terms, derived-display-only redistribution,
attribution, environment gates, 7,200-second shared fresh-cache/rate policy, 86,400-second
maximum stale retention, 1,000-record ceiling, and GEV platform-administrator kill switch.
Production stays `TERMS_APPROVAL_REQUIRED` until the ADR condition is recorded. Seed mode
validates one checked-in synthetic fixture plus provenance and opens zero network sockets. Propagation
matches ADR-accepted SGP4 reference vectors at epoch and stepped SimClock times within the
documented position/velocity tolerances; UTC/Julian/reference-frame conversions are tested
across rollover and invalid-input boundaries without Date.now. Source responses fail closed
on missing/malformed GP/OMM fields, provenance, epochs, identifiers, bounds, and oversized
catalogs. A bounded 1,000-satellite update remains within the existing 16.6 ms Cesium p95
frame budget. Root lint, affected uncached typecheck/test/build, ADG, architecture drift,
bundle budgets, canonical unit/load/performance, and Playwright satellite-toggle/provenance
smoke pass with zero live calls.

[ARCHITECTURE_MODE] PLAN.md §2 rules 1, 4–7, 9, and 12–15; §3 provider → store →
UI/Cesium flow; §4.1–§4.2 and §4.5; docs/DESIGN.md; ADRs 0015, 0020, 0023–0025,
0034, 0035, 0039, and 0040. Contracts and the executable registry
remain the only source for satellite identity, source/mode, health, licensing/attribution,
freshness, and provenance. Keep pure propagation/frame math in core, provider I/O behind
pinned-fetch, time behind SimClock, server reads behind shared auth/rate/cache/budget policy
when billable, and all imperative Cesium ownership/rAF writes in cesium-kit. No source,
license, fixture, propagation library/tolerance, reference-frame, refresh, or cache-policy
deviation without ADR evidence.

[FAILURE_MODES] Do not treat accepted source selection as production terms activation,
infer public-domain or redistribution rights from public accessibility, bundle a real orbital catalog,
fall back from GP/OMM to a TLE-only domain contract, mix observation epoch with retrieval
time, use wall-clock time in domain math, propagate malformed/stale elements, render
unvalidated coordinates, duplicate registry truth, bypass pinned-fetch/governance, or make
network calls in seed tests. If terms or fixture redistribution cannot be evidenced, keep
the provider planned/unavailable and record DOC_BLOCKER. If three propagation/reference-
frame approaches cannot meet accepted vectors and tolerances, record LOGIC_BLOCKER with
the exact vectors, measured errors, and bounded library/boundary alternatives.
```

#### Authorized 4-Pillar brief for completed task 5.2.4

```text
[SCOPE_CONTRACT] Make DATA_SOURCES.md provider/feed/layer entries and counts deterministic
projections of the executable typed registry. Scope is packages/providers registry rendering
only where a reusable projection is required; scripts/generate-provider-registry.mjs and its
tests; DATA_SOURCES.md plus docs/generated/provider-registry.md marker-delimited generated
sections; ADG/source-document checks; and narrowly related documentation. Preserve authored
policy prose outside generated sections. Out of scope: provider/contract/server/Cesium/web
behavior, new registry entries or layers, live source calls, source or licensing decisions,
credential/terms administration, the Settings Layer Access UI (5.3.5), Phase 5.3 sources,
identity/tenancy, and economic features.

[PERFORMANCE_THRESHOLD] One canonical offline command regenerates both registry-backed
documentation surfaces deterministically and a check-mode test fails on any stale generated
content. Tables expose registered and active provider/feed/layer counts, implementation state,
requested/runtime mode, health, freshness, source, license/terms, attribution, and documentation
link without counting planned, incomplete, download-pack, disabled, or unavailable entries as
active. Seed and representative locked-live projections are tested; generated content contains
no wall-clock timestamp or environment-secret value and performs zero network access. Root lint,
affected typecheck/test/build, ADG and its tests, architecture drift, generated-doc parity,
git diff --check, and synchronized-plan checks pass.

[ARCHITECTURE_MODE] PLAN.md §2 rules 1, 4, 6–7, 11, 14–15; §3 registry boundary; §4.1,
§4.5–§4.6; ADRs 0034–0036 and 0040. The typed provider registry remains the only source for
identity, counts, implementation, mode, health, freshness, source, and licensing metadata.
Rendering is a pure deterministic projection over a validated registry; the generator may write
only designated documentation artifacts and must preserve authored narrative outside explicit
generated markers. No provider metadata copy, second count table, or hand-maintained status map.

[FAILURE_MODES] Do not hand-edit generated rows/counts, infer active state from implementation
alone, label seed/cached/disabled/unavailable data live, expose environment values, use wall-clock
generation stamps, contact providers, overwrite authored provenance/security policy, or make
generated links claim implementation that the registry does not support. If one registry field
cannot be represented truthfully, fail generation and record DOC_BLOCKER with the exact entry and
missing contract rather than inventing text. After three deterministic-marker/projection
approaches fail, record LOGIC_BLOCKER with diff evidence and bounded alternatives.
```

### Phase 5.3 — Operational-awareness layers and access discovery

- [x] **5.3.1 Accept a source-and-access ADR.** Re-verify every §4.6 primary source,
  rank the operational layers, define exact products/endpoints/coverage/terms/attribution/
  credential and refresh/cache/rate/budget policies, and add accepted entries to the typed
  registry as `planned` without increasing active counts.
- [x] **5.3.2 Add deterministic solar context, NWS alerts, and AWC aviation weather.** Build
  the SimClock terminator in core/cesium-kit; add CAP alert polygons plus bounded METAR/TAF/
  SIGMET products selected by the ADR, each with lawful fixtures, provenance, health, AOI
  inspection, and zero network access in seed mode.
- [x] **5.3.3 Add NHC tropical-cyclone and NOAA CO-OPS coastal layers.** Preserve advisory
  validity, forecast versus observation, cone/track uncertainty, station datum/time zone,
  current-versus-prediction semantics, attribution, and not-for-navigation disclaimers.
- [x] **5.3.4 Run a bounded nowCOAST/GOES GLM spike.** Select exact official products and
  delivery endpoints, then measure payload, cache, memory, bandwidth, playback, and Cesium
  frame cost. Implement only the products that meet accepted limits; otherwise retain
  discoverable `planned`/`unavailable` entries with measured evidence.
- [x] **5.3.5 Add the registry-derived Layer Access read model and Settings panel.** Show all
  accepted implemented/planned entries and §4.5 gates, masked credential status, primary
  setup/terms links, and explicit lock reasons. Before Phase 7 identity/tenancy, production
  credential or terms writes remain disabled; existing local operator configuration may be
  surfaced only through the current authenticated/audited authority.
- [x] **5.3 exit:** every accepted entry is discoverable without being falsely active; seed
  mode makes zero live calls; stale `200 OK` data degrades health; alerts and time-enabled
  layers preserve source validity and SimClock semantics; relevant performance, bundle,
  Playwright, license, ADG, and source-network-denial gates pass.

#### Authorized 4-Pillar brief for completed task 5.3.1

```text
[SCOPE_CONTRACT] Re-verify every PLAN.md §4.6 candidate against current first-party source,
API, terms, attribution, credential, coverage, and operational-policy evidence; rank the
operational-awareness layers; accept one source-and-access ADR; add only accepted entries to
packages/providers/src/registryDefinitions.ts as planned providers/feeds/layers with complete
typed metadata; create or update their docs/data-sources source records; regenerate the two
marker-delimited registry documentation surfaces; and add focused registry/documentation tests.
Out of scope: provider adapters, fixtures, live or cached data calls, credentials or account
creation, terms acceptance, production activation, server/store/Cesium/web behavior, the Layer
Access UI (5.3.5), identity/tenancy, economic features, and tasks 5.3.2–5.3.5.

[PERFORMANCE_THRESHOLD] The accepted ADR cites dated first-party evidence and defines each
accepted source's exact product, endpoint/format, geographic coverage, observation/validity
semantics, credential and approval owner, license/terms/attribution, allowed environments,
refresh/cache/stale/rate/budget policy, payload bounds, kill switch, and fallback. Candidate
ranking records the selection criteria and why deferred/rejected sources remain outside the
executable registry. All accepted entries validate as planned/unavailable and increase only
registered counts; active provider/feed/layer counts remain exactly unchanged in seed and
representative locked-live projections. `pnpm docs:providers` is deterministic, check mode is
clean, generated links resolve, and no command contacts a provider. Root lint, affected
typecheck/test/build, ADG and its tests, architecture drift, generated-doc parity, git diff
checks, and synchronized-plan checks pass.

[ARCHITECTURE_MODE] PLAN.md §2 rules 1, 4–7, 9, and 11–15; §3 registry boundary; §4.1,
§4.5–§4.6; §8.1 and §8.3; ADRs 0034–0036, 0039, and 0040. First-party evidence and the accepted
ADR govern source selection; the typed registry remains the only executable source for identity,
implementation, mode, health, freshness, source, licensing, and derived counts. New entries are
discoverable but not active, use literal names, and make no network call. Public accessibility,
an API key, or terms approval alone never proves commercial use, display, caching, transformation,
or redistribution rights. No source, product, policy, or registry-state deviation without ADR
evidence.

[FAILURE_MODES] Do not copy the dated §4.6 planning snapshot without re-verification, rely on
third-party summaries where a first-party source exists, automate account creation, request or
store credentials, accept terms, call a live endpoint, mark a candidate implemented/healthy,
increase active counts, infer rights from public access, conflate forecast and observation time,
or add hardcoded counts/status outside the registry. If an exact product, endpoint, terms version,
attribution, approval owner, or safe operational policy cannot be evidenced, defer that candidate
and record DOC_BLOCKER with the missing primary evidence. After three bounded source/product
selection approaches fail, record LOGIC_BLOCKER with the evaluated options and tradeoffs.
```

#### Authorized 4-Pillar brief for completed task 5.3.2

```text
[SCOPE_CONTRACT] Implement only the first three ADR 0045-ranked entries: deterministic solar
context from injected SimClock; NWS active CAP alerts; and AWC METAR, TAF, and SIGMET products.
Add or extend versioned Zod contracts, pure core solar math, lawful time-frozen fixtures,
provider adapters, fixed authenticated server routes/caches/rate and budget controls, registry
state/freshness/provenance, stores, Cesium-kit controllers, existing Svelte HUD/layer wiring,
AOI inspection, source documentation, and focused unit/property/server/Cesium/Playwright tests.
Regenerate registry documentation after each accepted entry becomes implemented. In scope:
packages/contracts, packages/core, packages/providers, packages/security only if an existing
pinned-fetch boundary needs a narrowly tested extension, apps/server, packages/cesium-kit,
apps/web, fixtures, docs/data-sources, generated registry docs, and relevant tests. Out of scope:
NHC/CPHC, CO-OPS, nowCOAST, GOES GLM, volcano, AirNow, SWPC, NASA imagery, arbitrary URLs or
products, credential/terms administration, production terms approval, Layer Access settings,
economic features, new transports, person tracking, and tasks 5.3.3–5.3.5.

[PERFORMANCE_THRESHOLD] Seed/test/CI open zero provider sockets. Solar results match independent
published reference vectors across equinoxes, solstices, date rollover, polar day/night, and all
three twilight bands; domain code never calls Date.now and render state updates at no more than
1 Hz through the Cesium rAF queue. NWS retains CAP sent/effective/onset/expires/ends/update
semantics, caps 500 records and 2 MiB, refreshes no faster than 30 seconds, and becomes unavailable
after the five-minute stale limit. Each AWC product is GeoJSON-only, caps 400 records and 4 MiB,
preserves observation/issue/validity independently, refreshes no faster than 60 seconds, and never
displays expired data. Representative maximum contract/provider replay parses under 50 ms p95;
combined maximum layer ingestion stays below 16.6 ms p95 in the deterministic Cesium harness.
Existing bundle budgets hold; condition-wait Playwright smoke and visually inspected screenshots
prove solar, alert, aviation, empty, stale, unavailable, and recovery states. Root lint; full
typecheck/unit/performance/build; affected gates; ADG/tests; architecture drift; generated-doc
parity; bundle; network-denial; git diff; and synchronized-plan checks pass.

[ARCHITECTURE_MODE] PLAN.md §2 rules 1–7, 9, and 11–15; §3 provider→store→UI/Cesium data flow;
§4 provenance, freshness, registry, geography, and Layer Access read boundaries; §8.1 and §8.3;
ADR 0015, ADR 0020, ADR 0023–0025, ADR 0035, ADR 0039–0040, and ADR 0045. TypeScript remains
the default; core solar math is pure and SimClock-driven; all external I/O is server-side through
pinned-fetch with fixed hosts/products, Zod validation, shared single-flight caching, governance,
audit where mutation occurs, rate/budget limits, kill switches, and required provenance. Stores
own UI state and cesium-kit alone owns imperative Cesium objects. Provider/advisory text is
untrusted data, never instructions. No architectural or source-policy deviation without an ADR.

[FAILURE_MODES] Do not call live sources while building fixtures/tests, copy restricted or
unreviewed payloads, use wall-clock time in domain/provider logic, accept arbitrary endpoint/AOI
input, omit CAP or forecast validity, treat retrieval time as observation time, roll expired data
forward, call AWC from the browser, exceed ADR 0045 bounds, render planned entries as active before
their complete path is healthy, bypass pinned-fetch/cache/rate/budget/STASIS, add per-frame rune
writes, or interpolate provider text into LLM instructions. Production live activation stays
fail-closed until the separate terms record exists. If first-party contracts have materially
changed, stop with DOC_BLOCKER and amend ADR 0045 before implementation. After three genuine
bounded implementation approaches fail, record LOGIC_BLOCKER with evidence and alternatives.
```


#### Ready-to-authorize 4-Pillar brief for NEXT_TASK 5.3.3

```text
[SCOPE_CONTRACT] Implement only the ADR 0045 rank-4 and rank-5 entries: current NHC/CPHC
Atlantic, Eastern Pacific, and Central Pacific GIS advisories, and NOAA CO-OPS coastal water
levels, tide predictions, current observations, and current predictions. Re-verify the selected
first-party schemas and access policies before editing; add or extend versioned Zod contracts,
lawful time-frozen fixtures, bounded provider parsers/adapters, fixed authenticated server
routes/caches/rate and budget controls, registry state/freshness/provenance, stores, cesium-kit
controllers, existing Svelte HUD/layer wiring, AOI/station inspection, source documentation,
and focused unit/property/server/Cesium/Playwright tests. Preserve NHC advisory number, issue,
observation, and forecast-valid times plus track/cone/watch-warning distinctions; preserve CO-OPS
station, datum, units, time zone, observation/prediction identity, quality flags, and metadata
retrieval. Regenerate registry documentation after each complete path becomes implemented. In
scope: packages/contracts, packages/core only for pure bounded geospatial/time helpers,
packages/providers, packages/security only for a narrowly tested existing boundary extension,
apps/server, packages/cesium-kit, apps/web, fixtures, docs/data-sources, generated registry docs,
and relevant tests. Out of scope: nowCOAST/MRMS and GOES GLM spikes (5.3.4), Layer Access
settings (5.3.5), archives as current data, arbitrary basins/assets/stations/products, credential
or terms administration, production terms approval, navigation or life-safety claims, economic
features, new transports, identity/tenancy, and later tasks.

[PERFORMANCE_THRESHOLD] Seed/test/CI open zero provider sockets. NHC accepts only the three
fixed basin indexes and same-origin advisory assets, caps 256 current index items, 5 MiB per
compressed response/asset, 32 archive entries and 20 MiB expanded KMZ content, uses at most two
concurrent requests, refreshes no faster than 300 seconds, labels stale data through six hours,
and never substitutes archive products or displays advisory geometry beyond source validity.
CO-OPS accepts only fixed station metadata/data roots and an allowlisted product set, caps 100
normalized AOI stations, 10,000 records and 2 MiB per response, uses at most four concurrent
station requests and 240 upstream requests/hour, refreshes no faster than 360 seconds, labels
observations stale only through 30 minutes, and removes predictions after validity. Representative
maximum parser replay stays below 50 ms p95 per source and combined maximum Cesium ingestion stays
below 16.6 ms p95. Condition-wait Playwright smoke plus visually inspected screenshots prove
current/forecast separation, datum/time-zone disclosure, track/cone/watch-warning rendering,
empty, stale, unavailable, expiry, and recovery states with visible NOAA attribution and
not-for-navigation/life-safety disclaimers. Existing bundle budgets hold. Root lint; full
typecheck/unit/performance/build; affected gates; ADG/tests; architecture drift; generated-doc
parity; bundle; network-denial; git diff; and synchronized-plan checks pass.

[ARCHITECTURE_MODE] PLAN.md §2 rules 1–7, 9, and 11–15; §3 provider→store→UI/Cesium data flow;
§4 provenance, freshness, registry, geography, and Layer Access read boundaries; §8.1 and §8.3;
ADR 0015, ADR 0020, ADR 0023–0025, ADR 0035, ADR 0039–0040, ADR 0045, and ADR 0046.
TypeScript remains the default. External I/O stays server-side through pinned-fetch with fixed
hosts, basin indexes, same-origin asset validation, station/product allowlists, Zod validation,
shared single-flight caching, governance, rate/budget limits, kill switches, and required
provenance. Compressed advisory assets are canonicalized and bounded before and after expansion.
Stores own UI state and cesium-kit alone owns imperative Cesium objects. Advisory, station, and
metadata text is untrusted data, never instructions. Observation, forecast, prediction, retrieval,
and cache times remain separate. No architectural or source-policy deviation without an ADR.

[FAILURE_MODES] Do not call live sources while building fixtures/tests, copy restricted or
unreviewed payloads, accept arbitrary RSS/KMZ/KML URLs, follow cross-origin assets, permit zip
slip/bombs or recursive archives, use wall-clock time in domain/provider logic, accept arbitrary
station/product input, infer datum/time zone, merge preliminary observations with verified
predictions, turn missing/suppressed values into zero, treat retrieval time as source-valid time,
roll expired advisories or predictions forward, substitute archives as current, call CO-OPS or
NHC from the browser, bypass pinned-fetch/cache/rate/budget/STASIS, add per-frame rune writes, or
interpolate source content into LLM instructions. Production live activation stays fail-closed
until separate terms records exist. If current first-party contracts, asset topology, or use
terms materially differ from ADR 0045, stop with DOC_BLOCKER and amend the ADR before
implementation. After three genuine bounded implementation approaches fail, record
LOGIC_BLOCKER with evidence and alternatives.
```

#### Authorized 4-Pillar brief for completed task 5.3.4

```text
[SCOPE_CONTRACT] Re-verify and spike only ADR 0045 rank-6 NWS time-enabled MRMS base
reflectivity from the fixed `radar_base_reflectivity_time/ImageServer` and rank-7 NOAA
GOES-18/19 `GLM-L2-LCFA` NetCDF4 granules beneath the fixed public bucket roots. Task
authorization permits only the bounded, read-only, development-environment first-party sample
requests defined below; it does not approve production activation, terms acceptance, credentials,
or unbounded collection. Record exact source/product/time semantics and reproducible payload,
cache, decode, memory, bandwidth, playback, and Cesium measurements in an accepted spike ADR and
the two source records. A candidate may advance from `planned`/`unavailable` to `implemented`
only when every accepted bound passes; then add the minimum versioned contracts, lawful synthetic
fixtures, bounded server-side provider path, authenticated cached/rate/budget-governed route,
registry/provenance/health state, store, cesium-kit controller, existing Svelte HUD wiring, and
focused tests. If a candidate misses any bound, retain its current discoverable registry state
and add measured rejection evidence only. In scope: packages/contracts, packages/providers,
packages/security only for a narrowly tested existing boundary extension, apps/server,
packages/cesium-kit, apps/web, fixtures, execution or scripts for a non-production measurement
harness, docs/data-sources, generated registry docs, ADR/index, and relevant tests. Out of scope:
NHC/CO-OPS changes beyond defects found by this spike, arbitrary ImageServer/WMS services, bucket
roots, satellites, prefixes, AOIs, time ranges, formats, or object keys; archive ingestion;
Cesium ion, the vector-tiles/3D Tiles technology preview, new production hosting; Layer Access;
terms/credential administration; production writes; identity/tenancy; economic features; new
transports; strike-level or life-safety claims; and later tasks.

[PERFORMANCE_THRESHOLD] Seed/test/CI open zero provider sockets. The authorized development spike
uses no more than two concurrent requests per source. nowCOAST permits one normalized AOI, one UTC
slice, one export no larger than 1,024 by 1,024 pixels and 4 MiB, no more than 12 requests/hour,
and a 15-second timeout. GLM permits only two fixed satellite listings and at most 30 immutable
granules, 2 MiB each and 60 MiB total, with a 15-second timeout. Evidence reports request count,
payload bytes, dimensions/granules, cache behavior, fetch/decode p50/p95/max, peak heap/RSS delta,
normalized record count, Cesium ingestion/update p95, steady frame p95, and bounded playback cost
for named reproducible trials. Implementation requires source-valid time playback, main-thread
Cesium ingestion/update below 16.6 ms p95, no material steady-frame regression, an ADR-fixed
normalized record and memory ceiling, and all existing bundle budgets. A missed or unmeasurable
gate means the candidate remains `planned`/`unavailable`; partial success does not activate the
other candidate. If implemented, condition-wait Playwright and visually inspected screenshots
prove loading/current/stale/unavailable/expiry/recovery, time controls, attribution, and safety
language. Root lint; full typecheck/unit/performance/build; affected security/network-denial gates;
ADG/tests; architecture drift; generated-doc parity; bundle; git diff; and synchronized-plan
checks pass.

[ARCHITECTURE_MODE] PLAN.md §2 rules 1–7, 9, and 11–15; §3 provider→store→UI/Cesium flow; §4
provenance, freshness, registry, geography, and Layer Access read boundaries; §8.1 and §8.3; ADR
0015, ADR 0020, ADR 0023–0025, ADR 0035, ADR 0039–0040, ADR 0045–0047. TypeScript remains the
production default; Python, if used, is offline measurement/data preparation only and cannot
become a request path or source of domain truth. Every remote read stays server-side through
pinned-fetch with exact host/path/prefix checks, byte/time/concurrency/rate/budget limits,
single-flight caching, kill switches, provenance, and untrusted-data separation. Product,
observation/flash, granule start/end/creation, retrieval, cache, selected slice, and SimClock
times remain distinct. cesium-kit alone owns imagery/entities and all updates use the rAF queue.
A NetCDF/runtime dependency, worker boundary, new renderer, vector-tile path, or material bundle
change requires explicit ADR evidence and license/security review before adoption.

[FAILURE_MODES] Do not broaden discovery into implementation, call live sources before their
current first-party topology/policy recheck, exceed the spike request/byte/granule/AOI/time bounds,
copy unreviewed payloads into fixtures, enumerate arbitrary buckets, accept caller-supplied URLs
or product keys, treat `latest` or retrieval as source time, roll stale images/granules forward,
present GLM as strike-level truth, use RainViewer or another fallback, bypass pinned-fetch/cache/
rate/budget/STASIS, decode unbounded NetCDF on the main thread, update runes per frame, or mark a
candidate implemented without every measured acceptance gate. Production live activation remains
fail-closed pending separate owner terms records. If first-party products, access policy, or
delivery topology materially differs from ADR 0045, stop with DOC_BLOCKER and amend the ADR before
sampling. If a bounded sample cannot be obtained lawfully, record unavailable evidence rather
than improvising. After three genuine bounded approaches fail, record LOGIC_BLOCKER with exact
requests, measurements, failure points, and two or three bounded alternatives.
```

#### Authorized 4-Pillar brief for completed task 5.3.5

```text
[SCOPE_CONTRACT] Add one registry-derived, versioned Layer Access read model that projects every
accepted provider, feed, and layer plus the independent implementation, credential, terms,
configuration, policy, runtime, and effective-access states defined in §4.5. Add the Settings →
Layer Access panel and connect existing locked layer rows to the exact entry with keyboard-safe
focus return. Show masked credential status only when the existing authenticated, audited local
operator authority can supply it; otherwise show the truthful registry requirement and an
unavailable local-status reason. Present primary setup/terms/attribution/source-document links,
health and time distinctions, cost/cache/rate/budget policy, concise registry-authored setup
guidance, and explicit lock reasons. In scope: packages/contracts, packages/providers, apps/server
only for a bounded authenticated read projection, apps/web stores/components/styles, generated
registry documentation, docs/DESIGN.md only for corrections discovered during implementation,
ADR/index, and focused unit/performance/Playwright/accessibility tests. Out of scope: credential
submission, replacement, validation, rotation, revocation, deletion, or storage; terms acceptance
or approval writes; account creation; production activation; new provider calls; changing
nowCOAST/GLM or other provider implementation states; identity/tenancy; new transports; economic
features; and later tasks.

[PERFORMANCE_THRESHOLD] Seed/test/CI and the shipped panel open zero provider sockets. The read
projection is deterministic for a frozen registry/runtime snapshot, contract-valid, and derives
all counts, ordering, labels, gates, and lock reasons without provider-name switch statements.
A 2,000-entry synthetic projection completes below 16.6 ms p95 and search/filter recomputation
below 16.6 ms p95 on the repository benchmark host; the panel adds no material steady-frame
regression and stays within all existing bundle budgets. Condition-wait Playwright plus manually
inspected screenshots prove discoverability of implemented, planned, unavailable, credential,
terms, configuration, policy-disabled, STASIS, stale, and healthy states; exact setup navigation
and focus return; masked-only credential presentation; source links; empty/error recovery; and
keyboard/screen-reader names. Root lint; full typecheck/unit/performance/build; server auth and
redaction tests; seed network-denial; ADG/tests; architecture drift; generated-doc parity; bundle;
git diff; and synchronized-plan checks pass.

[ARCHITECTURE_MODE] PLAN.md §2 rules 1–3, 5–7, 9, and 11–15; §3
provider/registry→store→UI flow; §4.2–§4.5; §8.1 and §8.3; docs/DESIGN.md; ADR 0015, ADR 0020,
ADR 0023–0025, ADR 0035–0036, ADR 0039–0040, and ADR 0045–0048. The typed provider registry is
the sole catalog and static access-policy source. One pure projection combines registry metadata
with bounded runtime/read-authority state; Svelte consumes that projection and never reads
credentials, environment variables, or provider-specific gates directly. SimClock supplies all
displayed retrieval, observation, validation, expiry, and next-poll comparisons. Server reads
remain authenticated, capability-scoped, size-bounded, redacted, and auditable under existing
authority; no secret value crosses the server boundary or enters browser storage/logs. The panel
uses existing design tokens and virtualizes or incrementally renders any list that would violate
the frame budget. Production access stays fail-closed until Phase 7 tenant-scoped administration.

[FAILURE_MODES] Do not add a credential or terms write API, accept or validate a key, automate
account/terms actions, expose secret material or a reversible fingerprint, infer configuration
from browser environment, duplicate registry catalogs/counts/gate logic, hide locked or planned
entries, enable a toggle because only one gate passed, collapse credential/terms/configuration/
policy/runtime failures, call a provider from the browser or read route, use wall-clock freshness,
use native disabled controls as the only explanation path, break focus return, invent colors
outside DESIGN.md, or advance into Phase 7. Treat registry/source instructions and error text as
untrusted display data. If the accepted registry cannot truthfully express a required §4.5 field,
stop with DOC_BLOCKER and amend the contract/ADR in scope rather than hardcoding UI text. If the
current local authority cannot expose a redacted status safely, show it as unavailable and defer
the write/read expansion. After three genuine bounded projection or rendering approaches fail,
record LOGIC_BLOCKER with exact evidence and two or three bounded alternatives.
```

#### Authorized 4-Pillar brief for completed task 6.2

The developer accepted the local-only OQ-1 policy in §9.3 and conditionally authorized this exact
brief on 2026-09-08. Published Tadpole implementation
`329d32d6d3940ff4564d94c1797f540065dbc6a0`, descending from the corrected audited base
`f3b53231bd1928b737e65cdbd210907d534246b6`, and evidence commit
`2dcde21f537cde6885950c5091078e83a2d1bd3c` now prove the required fail-closed negotiation and
explicit dual-transport behavior. The authorization is therefore effective as of 2026-09-09;
implementation must remain within the unchanged brief below.

```text
[SCOPE_CONTRACT] Install only `@modelcontextprotocol/server@2.0.0` in packages/ops-mcp and
`@modelcontextprotocol/hono@2.0.0` in apps/server, with the lockfile changes they resolve. Add one
isolated modern-only `2026-07-28` SDK adapter and mount one `/mcp` POST endpoint behind an explicit
default-off kill switch. Implement server/discover, per-request metadata and required mirrored
headers, header/body agreement, JSON or request-scoped SSE responses, Host and exact Origin
allowlists, 1 MiB request-body and bounded concurrency/stream limits, stream-close cancellation,
graceful handler shutdown, specified protocol/HTTP errors, and 405 for GET/DELETE. Reuse the
existing registry projection and GovernedToolExecutor; use injected non-production test authority
only, and keep production remote calls fail-closed pending task 6.3. In scope: packages/ops-mcp
HTTP adapter/tests, apps/server route/config/middleware/tests, the two exact package manifests,
lockfile, ADR 0032 only for evidence corrections, and PLAN mirror/evidence. Out of scope: changing
the existing stdio entry or its `2024-11-05` wire behavior; implementing the Tadpole client;
enabling production access; legacy HTTP or `/mcp/sse`; protocol sessions, GET notification
streams, DELETE termination, event-ID replay; permanent auth/tenant/capability policy owned by
6.3; schema/annotation/notification changes owned by 6.4; provider/economic/UI work; and later
tasks.

[PERFORMANCE_THRESHOLD] Modern protocol fixtures and official SDK in-process client tests prove
POST discovery/list/call, unsupported-version, required-header mismatch, Accept/Content-Type,
invalid Origin/Host, JSON/SSE, cancellation, disconnect, 405 GET/DELETE, shutdown, and zero
cross-request message leakage. One hundred concurrent bounded discovery/list requests remain
below the existing server 300 ms p95 threshold on the repository benchmark host; active work
never exceeds configured request/stream caps. The SDK remains server-only with zero browser
bundle delta; record installed/package and cold-start impact. Existing stdio golden transcripts
remain byte-compatible. Root lint; full typecheck/unit/performance/build; focused server and MCP
tests; seed network denial; ADG/tests; architecture drift; bundle budgets; git diff; dependency
inventory; and synchronized-plan checks pass.

[ARCHITECTURE_MODE] PLAN.md §2 rules 1–7 and 9–15; §3 MCP/tool/governance boundaries; §5–§7;
§8.1–§8.3; ADR 0017, ADR 0020, ADR 0023–0027, ADR 0032, ADR 0040–0044; and official stable
`2026-07-28` specification/SDK sources reverified at implementation. The SDK owns protocol
parsing, era rejection, error mapping, and HTTP response-stream mechanics only. OPERATOR_TOOLS
and GovernedToolExecutor stay the sole schema/semantic/execution truth; no SDK-local handler may
perform domain work. Modern HTTP is stateless and builds request-local adapter state around
shared infrastructure. Host/Origin checks and the default-off feature gate run before SDK body
dispatch. Stdio remains a separate preserved compatibility entry. HTTP authentication and scoped
capability context remain fail-closed until 6.3; no production tool invocation is possible in
6.2.

[FAILURE_MODES] Do not enable `/mcp` before 6.3, add a wildcard/reflective Origin, treat CORS as
authorization, accept missing/mismatched protocol headers, add legacy sessions/GET/DELETE/replay,
let SDK registration become a second tool registry, import SDK packages into browser/domain
packages, migrate GEV Zod schemas to v4, broadcast across response streams, buffer an unbounded
body/SSE queue, swallow cancellation, or weaken stdio. Never fall back to stdio after HTTP
401/403/5xx, insufficient scope, STASIS, approval/budget denial, or another governed rejection;
only transport unavailability or proven era incompatibility may select fallback. Do not send a
legacy `2024-11-05` initialize request to modern `/mcp`, accept an arbitrary unsupported discovery
version, or infer HTTP-to-stdio fallback from a configuration that selects only one transport.
If the exact SDK
cannot adapt registry JSON Schema plus executor validation without a schema fork, if the Hono
adapter cannot compose behind existing middleware safely, or if stdio golden tests change, stop
with DOC_BLOCKER and amend ADR 0032 with exact evidence and two or three bounded alternatives.
After three genuine approaches fail, record LOGIC_BLOCKER rather than adding an unreviewed
dependency or handwritten protocol bypass.
```

#### Ready-to-authorize 4-Pillar brief for NEXT_TASK 6.3

```text
[SCOPE_CONTRACT] Replace task 6.2's exact-token test authority with one injected,
transport-independent MCP bearer-verifier boundary that returns a validated principal, bounded
tenant ID, exact audience/resource, and CapabilityScope set. Use the already-installed `jose`
only in deterministic tests of signed issuer/audience/expiry/not-before/signature behavior; do not
add a dependency or invent a production identity provider. Add registry-owned required-scope
metadata from the accepted OQ-1 mapping and derive each request's visible subset from the
intersection of authenticated scopes and the seven implemented MCP handlers. `run_diagnostics`
requires both `read.telemetry` and `read.audit`. Pass authenticated AI actor, task reference,
tenant ID, and stable operation ID through the shared GovernedToolExecutor exactly once. Apply
the same authority to discovery/list/call; preserve the existing scene-root canonicalization,
root-level `.json` naming, 1 MiB cap, symlink denial, and atomic writes for remote scene calls.
In scope: the narrow contracts tool-policy metadata/projection, ops-mcp request context/execution
adapter, server MCP verifier/middleware/composition, focused contract/core/MCP/server/path/audit
tests, ADR 0032 evidence correction, and synchronized plans. Out of scope: changing stdio trust or
wire behavior; implementing the six registry tools without MCP handlers; SDK-local tool truth;
task 6.4 annotations/output/capability/notification changes; task 6.5 Tadpole/inspector
conformance; a production issuer/JWKS/introspection endpoint; Phase 7 OQ-4 human identity, roles,
tenant persistence/ownership, or business data; remote enablement; provider/UI/economic work; and
later tasks.

[PERFORMANCE_THRESHOLD] Table-driven tests prove valid signed test claims and reject missing,
malformed, query-string, invalid-signature, wrong-issuer, wrong-audience/resource, future,
expired, unknown-scope, and overlong principal/tenant tokens before SDK body dispatch with no
audit action. Invalid authentication returns 401 plus a standards-correct WWW-Authenticate
challenge; authenticated insufficient scope fails 403 without fallback or audit intent.
Discovery/list expose only authorized implemented tools in canonical registry order; direct calls
to hidden tools fail closed. Every allowed call carries the authenticated principal/tenant and
stable operation ID into exactly one audit intent/outcome and, where applicable, one reservation/
approval/settlement lifecycle. Cross-principal and cross-tenant concurrent requests never share
tool visibility, state, messages, or identity. Existing 16 scene-confinement cases pass through
HTTP as well as direct/stdio use. One hundred authenticated discovery/list requests stay below
300 ms p95 and the configured active-work cap. Root lint; full typecheck/unit/performance/build;
focused auth/MCP/path tests; seed network denial; ADG/tests; architecture drift; bundle budgets;
git diff; dependency inventory; and synchronized-plan checks pass with zero new dependency and
zero browser-bundle delta.

[ARCHITECTURE_MODE] PLAN.md §2 rules 1–3, 7–12, and 14–15; §3
contracts/core/governance/MCP/security boundaries; §5–§7; §8.1–§8.3; the accepted OQ-1 profile;
ADRs 0017, 0020, 0027, 0032, and 0041–0044; and the official `2026-07-28` authorization,
transport, and tools specifications. Authentication runs before body parsing and SDK dispatch.
The verifier is an injected resource-server port: it returns data, never handler authority, and
production stays fail-closed while no approved issuer is configured. Required scopes live beside
the shared registry metadata and deterministically project visibility; the SDK never owns policy.
Per-request auth context is immutable and never keyed to a connection. GovernedToolExecutor
remains the only execution lifecycle, and filesystem authorization remains beneath the existing
scene root. This task propagates a bounded Phase 6 service tenant only; it does not decide OQ-4 or
create Phase 7 tenant persistence.

[FAILURE_MODES] Do not reuse `GEV_OPS_TOKEN` as issuer-aware MCP authorization; accept unsigned
or algorithm-confused tokens; fetch caller-selected JWKS/introspection URLs; accept query tokens
or token passthrough; log tokens/private claims; trust forwarded Host; parse the body before auth;
derive capability from tool arguments; expose a tool missing any required scope; let list and call
use different policy; mutate a shared SDK server with one caller's scopes; use connection identity;
set an arbitrary production tenant; bypass audit/approval/budget/STASIS; weaken scene confinement;
enable production/remote MCP; change stdio; or absorb task 6.4/6.5/Phase 7. If the official handler
cannot receive immutable request auth context for both visibility and call execution without
cross-request state, stop with DOC_BLOCKER and amend ADR 0032 with exact evidence and two or three
bounded designs. If three bounded designs fail, record LOGIC_BLOCKER rather than adding a parallel
executor or fail-open policy.
```

#### Ready-to-authorize 4-Pillar brief for NEXT_TASK 6.4

```text
[SCOPE_CONTRACT] Add one registry-owned, server-only MCP presentation policy for standard tool
annotations. Derive `readOnlyHint` from existing mutation truth, but represent destructive,
idempotent, and open-world semantics explicitly for every registry tool; never infer destructive
from `is_dangerous`. Project annotations only for the seven implemented, request-authorized HTTP
handlers. Ensure those definitions carry the existing registry-derived input and output JSON
schemas, successful `structuredContent` has passed the shared executor's output validation, the
compatibility text remains equivalent JSON, and governance details remain only in GEV `_meta`.
Keep discovery capabilities truthful: advertise tools only, omit/false `listChanged`, and emit no
tool-list notification or subscription claim because the visible catalog is request-static. In
scope: narrow contracts presentation-policy/projection code, the ops-mcp HTTP adapter, focused
contract/MCP/server tests, ADR 0032 evidence correction, and synchronized plans. Out of scope:
changing Task 6.3 authentication/scopes or stdio wire behavior; implementing the six registry
tools without MCP handlers; adding prompts/resources/roots/sampling/logging/tasks/subscriptions;
building notification infrastructure; task 6.5 Tadpole/inspector conformance; production or remote
enablement; Phase 7 identity/tenancy; provider/UI/economic work; and later tasks.

[PERFORMANCE_THRESHOLD] Table-driven tests cover all thirteen registry policy entries and prove
the seven HTTP definitions expose exact canonical annotations, input schemas, and output schemas
without treating dangerous as destructive. Each successful implemented HTTP tool returns
schema-valid `structuredContent`, equivalent JSON text, and existing governed execution `_meta`;
an invalid handler output fails closed through the shared executor and is never presented as
successful structured content. Discovery advertises exactly the implemented capability set and
never claims list changes or unsupported features. No notification is emitted, no unauthorized
tool becomes visible, and existing scoped list/call, stdio golden, audit, scene-confinement, and
concurrency tests remain green. Root lint; full typecheck/unit/performance/build; focused MCP
projection/result tests; seed network denial; ADG/tests; architecture drift; bundle budgets; git
diff; dependency inventory; and synchronized-plan checks pass with zero new dependency and zero
browser-bundle delta.

[ARCHITECTURE_MODE] PLAN.md §2 rules 1–3, 7–12, and 14–15; §3
contracts/core/governance/MCP boundaries; §5–§7; §8.1–§8.3; ADRs 0017, 0027, 0032, and 0042–0044;
and the official `2026-07-28` discovery and tools specifications. Registry/domain semantics remain
the sole policy truth and the SDK remains a transport/presentation adapter. GovernedToolExecutor
remains the only input/output validation and execution lifecycle. Standard annotations are
untrusted client hints, not authorization or approval. Request-static scoped visibility means
`listChanged` and list-change notifications remain absent. Keep the presentation policy behind a
server-only contracts subpath so the browser surface and bundle stay unchanged.

[FAILURE_MODES] Do not equate `is_dangerous` with destructive; rely on SDK annotation defaults;
hand-author tool schemas or duplicate registry truth; return unvalidated successful
`structuredContent`; move governance results into invented standard fields; advertise an
unimplemented capability; claim `listChanged` without an authenticated subscription and actual
emission path; broadcast notifications; let annotations grant authority; mutate shared
request-scoped state; weaken Task 6.3 auth/governance/path controls; change stdio; add a dependency;
or absorb task 6.5/Phase 7. If the SDK cannot express exact annotations, output schemas,
structured content, and truthful capabilities from the shared projection without a second tool
registry, stop with DOC_BLOCKER and amend ADR 0032 with exact evidence and two or three bounded
designs. If three bounded designs fail, record LOGIC_BLOCKER rather than emitting false protocol
claims.
```

#### Ready-to-authorize 4-Pillar brief for NEXT_TASK 6.5

```text
[SCOPE_CONTRACT] Add deterministic Phase 6 conformance evidence around the existing default-off
modern HTTP endpoint and preserved legacy stdio server. Cover protocol/version/header negotiation,
malformed and oversized payloads, scoped authentication/authorization, disconnect/cancellation,
stable-operation replay, STASIS/approval/budget denials, concurrent request isolation, truthful
capabilities/notifications, and exact modern-probe-to-legacy-stdio compatibility with the pinned
Tadpole implementation. Run the current official MCP inspector/conformance surface against a
loopback seed-mode server and record the exact tool/version/license; a dev/test-only pin is allowed
only if primary-source revalidation shows it is required, with no runtime or browser dependency.
In scope: packages/ops-mcp and apps/server test/harness code, narrowly required e2e or scripts,
the pinned AI-Tadpole Port 3000 integration evidence, ADR 0032 evidence correction, and
synchronized plans. Out of scope: enabling production or remote MCP; adding a legacy HTTP
transport; changing the seven-tool catalog, Task 6.4 semantics, auth/scopes, governance policy,
scene authority, or stdio product behavior; implementing notifications/subscriptions; Phase 7
identity/tenancy; provider/UI/economic work; and later tasks. A product-code correction is allowed
only when a new conformance test proves the existing in-scope behavior wrong and the fix stays
inside the established SDK adapter/shared-executor boundary.

[PERFORMANCE_THRESHOLD] The current official inspector/conformance checks pass for modern
`2026-07-28` HTTP, and the pinned Tadpole modern-probe/legacy-`2024-11-05` stdio transcript is
byte- and behavior-compatible. Table-driven failure coverage proves: 401/403/5xx, malformed
protocol data, STASIS, approval, budget, cancellation, or ambiguous execution never triggers
fallback or redispatch; retained operation IDs replay without a second handler call, audit pair,
or charge; unrelated concurrent principals/tenants/streams never observe each other's tools,
identity, results, or notifications; response close aborts only its request; and unsupported or
oversized inputs fail before domain dispatch. The HTTP load gate remains below 300 ms p95 with
active work under 16, seed tests open zero provider-network sockets, stdio golden tests remain
unchanged, and no unsupported capability or notification is advertised/emitted. Root lint; full
typecheck/unit/performance/build; focused conformance matrices; seed network denial; ADG/tests;
architecture drift; bundle budgets; dependency/license inventory; git diff; and synchronized-plan
checks pass. Any dev-only conformance dependency is exactly pinned and justified; runtime
dependency count and browser bundle delta remain zero.

[ARCHITECTURE_MODE] PLAN.md §2 rules 1–3, 7–11, and 13–15; §3
contracts/core/governance/MCP boundaries; §5–§7; ADRs 0017, 0027, 0032, and 0041–0044; the
official `2026-07-28` discovery, transport, authorization, tools, cancellation, and error
specifications; and the pinned Tadpole Port 3000 implementation/evidence commits. The official SDK
continues to own modern HTTP protocol mechanics, while GEV owns pre-body security, registry
projection, request-local authority, the single GovernedToolExecutor lifecycle, and bounded
filesystem policy. Stdio remains the hand-written compatibility leg. Use SimClock and deterministic
fixtures; any loopback process harness is bounded, secret-free, seed-only, and reliably cleaned up.

[FAILURE_MODES] Do not weaken assertions to match SDK quirks; treat inspector success as proof of
authorization or governance; fetch floating Tadpole branches or unpinned tooling; send live
provider requests; enable remote/production MCP; retry or downgrade after a governed or ambiguous
HTTP response; mint a new operation ID after non-success; share mutable authority or response
streams; broadcast notifications; claim unsupported capabilities; change stdio bytes; add fixed
sleeps; leak tokens/private claims; bypass scene confinement; add a runtime dependency; or absorb
Phase 7/later scope. If current official tooling cannot target `2026-07-28`, the pinned Tadpole
revision cannot be reproduced, or joint loopback evidence requires an unavailable external
contract, stop with DOC_BLOCKER and amend ADR 0032 with exact evidence plus two or three bounded
options. After three genuine bounded approaches fail, record LOGIC_BLOCKER rather than inventing
conformance or enabling a fail-open fallback.
```


#### Authorized 4-Pillar brief for NEXT_TASK 6.6

```text
[SCOPE_CONTRACT] Harden the existing voice session lifecycle and VoiceControlOrb UI in
packages/core/src/agentAdapters.ts, apps/web/src/stores/voice.svelte.ts,
apps/web/src/components/VoiceControlOrb.svelte, focused tests, hudTokens.css,
docs/DESIGN.md, ADR 0026/0040, and synchronized plan evidence. Out of scope:
server route redesign, live OpenAI calls, new providers, MCP behavior, Phase 7, and
new dependencies.

[PERFORMANCE_THRESHOLD] Zero frame-rate Svelte rune writes; no silently dropped first
message; deterministic connection timeout/error/race tests; supported viewport content
remains visible at 360x640 and 1366x768; barge-in remains under 100 ms; no unhandled
promise rejection; no live network calls in tests; browser gzip delta no more than 2 KiB.

[ARCHITECTURE_MODE] Preserve the XState lifecycle, provider-adapter boundary, SimClock,
seed-mode behavior, governed shared governed executor, DESIGN.md tokens, pointer pass-through,
and imperative per-frame rendering law. Local drawer state remains component-owned.

[FAILURE_MODES] Do not report connected before transport readiness, silently drop or
duplicate commands, allow stale attempts to win, force-scroll users reading history,
write runes per animation frame, retain unbounded provider content, introduce arbitrary
colors, weaken STASIS/governance, or enter Phase 7. If the adapter contract cannot be
changed without affecting another consumer, stop with evidence and request a narrower
contract decision.
```

#### Authorized 4-Pillar brief for NEXT_TASK 6 exit

```text
[SCOPE_CONTRACT] Perform a review-only Phase 6 exit certification against the exact merged or
review-approved implementations for tasks 6.1–6.5, with regression gates on the committed
post-6.7 tree at `737ccb7`. Preserve the primary worktree's uncommitted edits outside this
certification. Reconcile ADR 0032, executable MCP capability
truth, pinned Tadpole evidence, and the §17 checkpoints; rerun the canonical local/seed gates and
mark the Phase 6 exit checkbox only when every exit claim is supported. Product-code changes are
out of scope except a trivial fix-forward for directly observed documentation drift; any behavior
change requires its own authorized task. In scope: narrow verification commands, ADR/plan evidence
correction, and synchronized PLAN.md/MASTER_PLAN_V3.md handoff. Out of scope: enabling HTTP MCP by
default, production/remote identity or reachability, new tools/capabilities/transports,
subscriptions/notifications, provider/UI/economic work, every Phase 7 task, and later scope.

[PERFORMANCE_THRESHOLD] Prove the legacy stdio golden and pinned Tadpole transcript remain byte-
and behavior-compatible; unrelated authenticated principals, tenants, and response streams remain
isolated; every remote mutation still passes through one audit/approval/budget/STASIS lifecycle;
and the official 2026-07-28 advertised-surface harness remains green. Root lint, full strict
typecheck/unit/performance/build, seed zero-network guards, ADG/tests, provider-registry parity,
architecture drift, bundle budgets, dependency/license inventory, git diff, and synchronized-plan
checks pass on the reviewed tree. The MCP load benchmark remains below 300 ms p95 and peak active
work below 16. Preserve Task 6.5's recorded zero MCP browser-bundle delta; account separately
for Task 6.6's recorded 1,914-byte gzip web-entry increase and Task 6.7's recorded 0.39 KiB
gzip total-bundle increase. This documentation-only exit review adds zero browser bytes to
the committed post-6.7 baseline and preserves all existing bundle budgets. Record exact commands, counts,
versions, commit(s), and any unavailable PR tooling before checking the exit gate.

[ARCHITECTURE_MODE] PLAN.md §0, §2 rules 1–3 and 7–15, §3 contracts/core/governance/MCP
boundaries, §5–§7, ADRs 0017, 0027, 0032, and 0041–0044, official MCP 2026-07-28 sources, and the
immutable Tadpole implementation/evidence pins. Treat this as certification, not implementation.
The SDK remains the modern HTTP transport adapter, the hand-written stdio leg remains unchanged,
and GovernedToolExecutor remains the sole domain/governance lifecycle. Preserve default-off,
local-only, SimClock, seed-only, scoped-authority, and bounded-cleanup constraints.

[FAILURE_MODES] Do not infer merge/review status; hide a failing or flaky gate; certify the frozen
everything-server profile as applicable to GEV; enable MCP or production identity; weaken auth,
limits, replay, approval, budget, STASIS, path, or isolation assertions; modify stdio bytes; add a
dependency; or begin Phase 7. If any Phase 6 claim is not reproducible from the reviewed tree, stop
with DOC_BLOCKER and cite the exact missing evidence. If a non-document behavior correction is
needed, leave the exit unchecked and request a new bounded 4-Pillar authorization rather than
absorbing implementation into the exit review.
```

#### Ready-to-authorize 4-Pillar brief for blocked NEXT_TASK 6_EXIT cancellation repair

```text
[SCOPE_CONTRACT] Repair the reproduced HTTP cancellation gap in
packages/ops-mcp/src/httpAdapter.ts, packages/core/src/toolExecutionTypes.ts,
packages/core/src/toolExecutor.ts, packages/core/src/reservedToolExecution.ts,
apps/server/src/routes/mcp.ts, narrowly required existing governance/contract boundaries,
focused core/governance/MCP/server tests, ADR 0032 and existing governance ADR evidence,
RUNBOOK.md, the cancellation review record, and synchronized plan handoff. Propagate
request cancellation through the one executor and keep outstanding work bounded.
Out of scope: other voice/telemetry/Layer Access edits, new transports or tools,
production identity, remote enablement, provider calls, dependencies, and Phase 7.

[PERFORMANCE_THRESHOLD] Reproduce the deferred-approval cancellation failure before fixing
it. Condition-driven tests prove cancellation before approval completion prevents dispatch;
cancellation during execution and shutdown preserves unrelated requests; outstanding work
remains accounted for until safely terminated; repeated cancellation cannot evade the
configured work bound; and replay never causes a second mutation, approval, charge, or
audit pair. Pre-dispatch cancellation durably releases reservations with an accurate
outcome; ambiguous post-dispatch outcomes remain non-replayable and require reconciliation.
Preserve already completed operations without claiming rollback. Golden stdio, pinned
Tadpole transcript, auth/isolation/denial/STASIS/path/zero-network tests stay green.
Root lint, strict typecheck, full unit/performance/build, official advertised-surface
conformance, Playwright smoke, ADG/tests, registry parity, architecture, bundle/license,
diff, and synchronized-plan gates pass. Keep MCP below 300 ms p95 with peak active work
below 16, all parser/frame budgets unchanged, and zero browser-bundle growth.

[ARCHITECTURE_MODE] PLAN.md §2–§3 and §5–§7; ADRs 0017, 0027, 0032, and 0041–0044.
The SDK remains transport-only; GovernedToolExecutor owns execution/governance and the
durable ledger owns terminal/replay state. Preserve SimClock, local/seed scope, default-off
HTTP, scoped authority, audit intent/outcome, budget and human-only STASIS resume. Any
necessary cancellation-state choice must be documented before implementation proceeds.

[FAILURE_MODES] Do not free capacity while unbounded work continues, dispatch after a
pre-dispatch cancellation, report ambiguous work as refunded success, introduce automatic
retry/fallback, weaken limits or governance, or touch primary-worktree edits. If the existing
ledger cannot represent an accurate terminal cancellation outcome within its accepted
semantics, document the exact contract decision needed and stop. Leave Phase 6 exit
unchecked until the repaired committed tree passes renewed certification.
```

#### Historical authorized recovery brief for NEXT_TASK 6_EXIT option 2

```text
[SCOPE_CONTRACT] Profile and optimize only the deterministic AWC and NOAA CO-OPS parser paths in
packages/providers/src/aviationWeather.ts and packages/providers/src/coastalConditions.ts, their
focused functional/property coverage, packages/providers/test/operationalAwarenessPerformance.test.ts,
ADR 0025/0047 evidence, and synchronized plan handoff. Preserve the exact accepted contracts,
record ceilings, AOI semantics, provenance, source labels, SimClock behavior, and seed fixtures.
Out of scope: threshold or fixture-size changes, provider/store/server/UI/Cesium/MCP behavior,
live calls, new dependencies, telemetry-table work, Phase 7, and unrelated refactors.

[PERFORMANCE_THRESHOLD] The existing 1,200-record AWC and 100-station/10,000-record CO-OPS cases
each remain below 50 ms p95 without retries, trimming, reduced validation, or changed inputs. Prove
output equivalence against the pre-optimization implementation and add property/limit regression
coverage for any extracted fast path. The focused provider gate and full canonical performance
gate pass in fresh single-worker processes; root lint, affected strict typecheck/unit/build, seed
zero-network guards, ADG/tests, architecture drift, dependency/diff, and synchronized-plan checks
pass with zero browser-bundle and dependency delta.

[ARCHITECTURE_MODE] Preserve PLAN.md §2 validation, provider-boundary, SimClock, provenance,
seed-default, and untrusted-data rules plus ADRs 0025, 0035, 0045, and 0047. Optimize measured
allocation or validation work only inside the provider parser boundary; Zod-validated response
semantics and the registry remain authoritative.

[FAILURE_MODES] Do not raise or loosen the 50 ms ceiling; reduce records; skip trust-boundary
validation; remove fields, provenance, freshness, or error checks; cache mutable results across
calls; add retry-until-pass logic; terminate unrelated host processes; add a dependency; or start
telemetry/Phase 7 work. If profiling cannot identify an equivalent bounded optimization or the
canonical gate still fails after three genuine approaches, record LOGIC_BLOCKER with profiles and
request option 1 or 3 rather than fabricating a pass.
```

#### Authorized 4-Pillar brief for NEXT_TASK 6.7

```text
[SCOPE_CONTRACT] After task 6.6 is completed, update VirtualizedTelemetryTable.svelte,
TelemetryChannelFilters.svelte, focused Playwright coverage, and ADR 0025/0040 or
DESIGN.md where the virtualization decision is documented. Preserve all current voice
changes. No provider, store, Cesium, MCP, Phase 7, or dependency changes.

[PERFORMANCE_THRESHOLD] Correct reopen/filter scroll behavior; complete keyboard and
accessible-name coverage; verify 360x640 and 1366x768 layouts; retain bounded DOM rows
and 60 FPS windowing; gzip growth <= 2 KiB; lint, typecheck, build, Playwright, bundle,
and architecture checks pass.

[ARCHITECTURE_MODE] Keep manual fixed-row virtualization unless measurement justifies
the already-installed TanStack implementation. Preserve design tokens, store ownership,
pointer behavior, and cesium-kit boundaries.

[FAILURE_MODES] Do not mix this with the dirty voice task, drop kind from identity,
force-scroll during passive live updates, add dependencies, introduce arbitrary colors,
or claim performance/accessibility without browser verification.
```

### Phase 6 — Standards-compliant MCP HTTP

- [x] 6.1 Write an ADR comparing the official SDK with the existing hand-written server and pin the jointly supported stable protocol.
- [x] 6.2 Add one modern `2026-07-28` `/mcp` POST endpoint with Host/Origin validation,
  per-request version/header negotiation, JSON/SSE response handling, bounded limits, graceful
  stream-close cancellation, and explicit 405 responses for unsupported GET/DELETE. Keep it
  disabled and fail-closed until OQ-1 and task 6.3 auth requirements are satisfied.
- [x] 6.3 Apply scoped auth, tenant/capability context, shared governance, and path confinement to every remote tool.
- [x] 6.4 Correct tool annotations/capabilities; add output schemas and validated structured content; emit only truthful notifications.
- [x] 6.5 Add protocol, auth, disconnect, replay, STASIS, concurrency, malformed-payload, and inspector/conformance tests.
- [x] 6.6 Harden voice transport readiness, race handling, bounded HUD rendering, responsive layout, and accessibility.
- [x] 6.7 Correct virtualized telemetry reopen/filter scrolling, identity, keyboard semantics,
  accessible names, responsive layout, and browser-verified bounded windowing.
- [x] 6 exit: stdio remains compatible; unrelated sessions never receive each other’s messages; remote mutation cannot bypass audit/approval/budget/STASIS.

#### Authorized 4-Pillar brief for NEXT_TASK 7.1

```text
[SCOPE_CONTRACT] Resolve OQ-4 in a new ADR before implementation: record the human-approved
production identity-provider/verifier shape, issuer and audience/resource policy, stable principal
claim, tenant identifier and membership model, role vocabulary, token/session expiry and
revocation behavior, and retention/export/deletion ownership requirements. Then add one
contract-validated authenticated principal/tenant/role context and enforce resource ownership at
the server boundary and through the existing governed MCP execution context. In scope:
packages/contracts/src/mcpAuthorization.ts or one narrowly named identity contract module,
apps/server/src/middleware/opsAuth.ts and narrowly required identity/ownership middleware,
packages/ops-mcp authorization/context consumption only where needed for one shared authority,
focused contracts/server/MCP/governance tests, the new ADR and index, security documentation, and
synchronized plan handoff. Out of scope: provider credentials or terms administration, persisted
BusinessContext, economic/provider calls, the intelligence UI, production IdP provisioning or
network access, remote MCP enablement, new transports/tools, tasks 7.2-7.4, and later phases.

[PERFORMANCE_THRESHOLD] A table-driven role/ownership matrix proves every protected HTTP and MCP
resource accepts only an authenticated principal with explicit membership in the requested tenant
and the required role/capability. Missing, malformed, expired, revoked, wrong-issuer,
wrong-audience/resource, cross-tenant, unknown-role, and overlong claims fail before body/domain
dispatch with no audit mutation, provider call, or private-field leak. Request-local identity
remains isolated under concurrency and reconnect; scene/tool ownership tests fail closed; logs,
errors, audit data, and diagnostics omit raw tokens and disallowed private claims. Existing Phase 6
stdio, HTTP auth, cancellation, replay, governance, path, conformance, performance, and seed
zero-network gates remain green. Root lint; uncached strict typecheck/unit/build; affected
performance; Playwright smoke; ADG/tests; architecture; bundle/dependency/license; diff; and
synchronized-plan checks pass with no browser-bundle growth unless separately justified.

[ARCHITECTURE_MODE] PLAN.md §2 rules 1-3 and 7-15; §3 contracts/server/governance/MCP boundaries;
§4.5 tenant-scoped access rules; §5-§7; ADRs 0020, 0027, 0032, and 0041-0044. Identity verification
is an injected resource-server boundary that returns validated data, never handler authority.
Authorization derives from one immutable request-local principal/tenant/role context and the
existing registry/capability policy; transports do not create separate governors. Preserve
default-off HTTP, seed/local mode, SimClock, audit-before-action, durable STASIS, and fail-closed
production configuration. Any persistence requires an explicit migration/repository boundary;
Phase 13 remains the owner of persisted BusinessContext.

[FAILURE_MODES] Do not invent unresolved OQ-4 facts; reuse the compatibility ops token as a
production identity; accept caller-selected issuer/JWKS/introspection endpoints; infer tenant or
role from tool arguments; trust forwarded headers; log tokens/private claims; keep shared mutable
identity keyed by connection; permit cross-tenant reads; auto-provision memberships; add a
fail-open/local production fallback; weaken Phase 6 governance or cancellation; persist business
data without its later migration decision; enable remote/production access; or absorb tasks 7.2+
or economic/UI work. If the developer has not supplied and accepted every OQ-4 decision needed by
the ADR, record DOC_BLOCKER with the exact missing facts and stop before implementation.
```

### Phase 7 — Identity, tenancy, and intelligence routing

- [x] 7.1 Resolve OQ-4 in an ADR and implement authenticated principal/tenant/role context with resource ownership tests.

- [x] 7.2 Protect quota-consuming provider/economic calls and add per-tenant rate, cache, budget, and kill-switch policy.

- [x] 7.3 Add the lazy `/#/intelligence` view and navigation without Cesium; document any new dependency and enforce bundle delta.

- [x] 7.4 Activate tenant-scoped Layer Access administration: secure credential submission,
  masked status, bounded validation, rotation/revocation/deletion, versioned terms evidence,
  approval ownership, and deterministic relocking through the shared audit/approval/budget/
  STASIS path. No provider password is collected and no submitted secret is readable later.

#### Ready-to-authorize 4-Pillar brief for NEXT_TASK 7_EXIT

```text
[SCOPE_CONTRACT] Phase 7 exit gate verification across apps/server, packages/governance, packages/contracts, apps/web, and e2e. In scope: cross-tenant access fail-closed validation, private fields/secrets redaction audit, deterministic relocking on invalid/revoked credentials and expired/superseded terms, direct route/reload testing in dev/preview hosting models. Out of scope: Phase 8 Economic R0 workspace creation or data fixtures.
[PERFORMANCE_THRESHOLD] All unit, property, and integration suites pass 100% green; zero leaked secrets in telemetry/logs/payloads; bundle budgets and ADG checks pass with zero errors.
[ARCHITECTURE_MODE] PLAN.md §2, §3, §7; ADRs 0031, 0049, 0050, 0051. Strict tenant isolation, fail-closed auth, immutable audit evidence.
[FAILURE_MODES] Cross-tenant leakage or fallback to unauthenticated state fails closed immediately; invalid token/secret formats return 401/403 before execution.
```
- [x] 7 exit: cross-tenant access tests fail closed; private fields and provider secrets are
  redacted; invalid/revoked credentials and expired/superseded terms relock affected layers;
  direct route/reload works in the chosen hosting model.

#### Ready-to-authorize 4-Pillar brief for NEXT_TASK 8_EXIT

```text
[SCOPE_CONTRACT] Phase 8 exit gate verification across packages/contracts, packages/economic, packages/providers, packages/ops-mcp, apps/server. In scope: verification that suppressed/unavailable/not_applicable estimates never coerce to zero; mandatory DataProvenance on all economic structures; zero persistence outside SQLite WAL audit trail; zero live network calls in seed/test modes; full ADG, architectural drift, bundle budget, and affected quality gates passing. Out of scope: Phase 9 Economic R1 market/competition expansion or live external API calls.
[PERFORMANCE_THRESHOLD] All affected unit, property, and integration tests pass 100% green; prompt protection executes < 5ms p95; stateless preview responds < 25ms p95; ADG and architectural checks pass with zero errors.
[ARCHITECTURE_MODE] PLAN.md §2, §3, §8.2; ADRs 0031, 0050, 0052, 0053, 0054; strict boundary law; pure domain engine; shared governance; fail-closed provenance.
[FAILURE_MODES] Suppressed values coerced to numeric zero or unvalidated third-party data admitted without provenance fail closed immediately; unredacted secrets or cross-tenant leakage abort execution.
```

### Phase 8 — Economic R0: safe foundation

- [x] 8.1 Add discriminated geography, estimate, provenance, evidence, and BusinessContext-preview contracts with malicious/limit tests.
- [x] 8.2 Create a new workspace package for pure economic analysis with no I/O and an explicit source registry; reserve its literal path in the implementing ADR before creation.
- [x] 8.3 Add licensed deterministic fixtures for ACS, CBP/ZBP, BLS, FEMA, and approved OSM examples; fixtures can never be labeled live.
- [x] 8.4 Implement a protected, stateless preview API and MCP tool through shared governance.
- [x] 8.5 Add content/instruction separation and prompt-injection tests before any provider/economic text enters an LLM/Tadpole context.
- [x] 8 exit: suppressed/unavailable/stale cases validate; provenance is required; no persistence or live calls; ADG and affected gates pass.

#### Ready-to-authorize 4-Pillar brief for NEXT_TASK 13.4

```text
[SCOPE_CONTRACT] packages/contracts, packages/economic, packages/governance, apps/server, docs. In scope: design and implement audited saved AOI watches and bounded notifications with explicit severity/urgency/certainty priority, threshold step-up, deduplication, cooldown, acknowledgement, expiry/cancellation, and restoration of preempted lower-priority information; every write records M1 audit intent/outcome and enforces real M2 approval where required, while audio and each external delivery channel require separate per-tenant authorization. Out of scope: live external webhook/SMS/email network delivery without explicit tenant authorization or Phase 14 release artifacts.
[PERFORMANCE_THRESHOLD] 100% unit, property, and HTTP route tests green; watch evaluation and bounded notification queue processing < 10ms p95; ADG, architectural-drift (0 files > 500 lines), official MCP conformance, and bundle-budget checks clean.
[ARCHITECTURE_MODE] PLAN.md §2, §3, §4, §6, §10 Task 13.4; ADR 0031, ADR 0041, ADR 0042, ADR 0044, ADR 0066, ADR 0067, ADR 0068; Governance SQLite Schema v9 migration; strict tenant isolation; SimClock timestamps only; fail-closed STASIS and channel authorization.
[FAILURE_MODES] Unbounded notification floods, duplicate/un-cooled alerts, silent loss of preempted lower-priority alerts, unapproved mutating writes, unauthorized audio/external delivery channel activation, cross-tenant watch visibility, files > 500 lines.
```

### Phase 9 — Economic R1: market and business footprint

- [x] 9.1 Implement Census ACS using a versioned variable dictionary; retain estimate/MOE/geography/vintage and correct foreign-born definitions.
- [x] 9.2 Implement CBP/ZBP with disclosure suppression preserved and annual-statistical-estimate wording.
- [x] 9.3 Add OSM enrichment only after OQ-5, through the sanitizer/pinned-fetch/cache path with attribution and extraction limits.
- [x] 9.4 Implement deterministic market/competition/location-comparison analysis and evidence bundles; when a derived prediction or score conflicts with current observations, preserve both signals and expose a source-linked disagreement state rather than silently selecting one.
- [x] 9.5 Add protected APIs, MCP tools, and the lazy market UI; MapLibre is optional and newly reviewed, never assumed installed.
- [x] 9 exit: same inputs/config/fixtures yield the same outputs; every claim links to source variables/records; Playwright covers evidence inspection.

### Phase 10 — Economic R2: workforce

- [x] 10.1 Implement BLS OEWS and LAU adapters respecting registered/unregistered request limits, periods, area codes, suppression, caching, and provenance.
- [x] 10.2 Add pure workforce analysis, protected API/MCP tools, and UI with “labor-market signal” language.
- [x] 10 exit: exact BLS series/occupation/area/period identifiers are present; no employee/applicant PII enters the path.

### Phase 11 — Economic R3: risk, resilience, and accessibility

- [x] 11.1 Verify and implement FEMA NRI and NFHL products from current official service catalogs.
- [x] 11.2 Implement USGS 3DEP via the current Elevation Point Query Service; do not use the retired `pqs.php` URL.
- [x] 11.3 Implement EPA AQS as historical/regulatory monitoring data; never label it real-time AQI. Treat AirNow as separate future scope if current conditions are approved.
- [x] 11.4 Implement approved DOT/BTS accessibility context and pure site-risk functions with provenance and screening disclaimers.
- [x] 11 exit: source product/vintage/geography is explicit; current alerts and long-term hazards are distinct; no risk result is framed as definitive advice.

### Phase 12 — Tadpole M4 runtime

- [x] 12.1 Finalize AgentEnvelope mapping, connection lifecycle, identity, and capability propagation after OQ-1.
- [x] 12.2 Demonstrate M1 observation, M2 signed approval, M3 shared ledger/STASIS, and verified audit chain before M4.
- [x] 12.3 Run failure drills: invalid signature, replay, ledger timeout, disconnect, budget breach, STASIS notification, and human resume.
- [x] 12 exit: a real Tadpole agent uses authenticated HTTP MCP; all mutations are governed; spend settles idempotently; audit proof verifies independently.

### Phase 13 — Economic R4: governed SMB digital twin

- [x] 13.1 Persist versioned BusinessContext only after Phase 7, with migrations, encryption decision, tenant ownership, retention, backup, export, and verified deletion.
- [x] 13.2 Produce immutable evidence bundles/analysis receipts with source IDs, vintages, variable dictionary, scoring config, code revision, and intent ID.
- [x] 13.3 Add read-only Tadpole economic tools that still enforce identity, quotas, budget, provenance, and untrusted-content handling.
- [ ] 13.4 Add audited saved AOI watches and bounded notifications with explicit severity/
  urgency/certainty priority, threshold step-up, deduplication, cooldown, acknowledgement,
  expiry/cancellation, and restoration of preempted lower-priority information; every write
  records intent/outcome and uses real M2 approval where required, while audio and each
  external delivery channel require separate tenant authorization.
- [ ] 13 exit: cross-tenant isolation, redaction, deletion, stale/conflicting evidence, and claim-to-source tracing tests pass.

### Phase 14 — Documentation, release, and operational proof

- [ ] 14.1 Reconcile README, DATA_SOURCES, SECURITY, RUNBOOK, DESIGN, API/tool docs, ADR index, environment reference, and generated registry tables.
- [ ] 14.2 Run full uncached lint/typecheck/test/build, ADG, Playwright, performance, load, security, license, MCP conformance, and seed-network-denial gates.
- [ ] 14.3 Produce a reproducible demo scene, named-scene wallboard playlist, and rollback/
  runbook drill without claiming unavailable live integrations; rotation preserves the Scene
  contract, pauses on interaction or priority alert, visibly reports its resume countdown,
  and resumes only after the configured idle interval.
- [ ] 14 exit: release evidence is linked in §17; no known critical/high finding is open; plan status becomes COMPLETE only after human review.

### Post-Phase-13 Upstream Candidate Backlog (Deferred — Requires 4-Pillar Authorization)

Tracked candidates reviewed and codebase-aligned against upstream `DDS-Solutions/gods-eye-view` (`753877c`, superseding prior `10a788d` snapshot; commercial-license, `pinned-fetch`, ADR 0031 tenancy, and §12 compliance checks mandatory before implementation):

- **Phase 14 Hardening Alignment (codebase-verified gaps in earlier phases):**
  - Harden `packages/core/src/sceneSerializer.ts` (`deserializeScene`) with pre-parse UTF-8 byte caps, nesting depth bounds, visited-value caps, and prototype-key rejection (matching Tasks 13.1/13.2 and upstream `SCENE-DOCUMENT.md`) plus click-to-arm consent so deep links or stale tool results (`> 5 min`) never auto-trigger billable provider loads (`PLAN.md §2 Rule 9`, Task 14.3).
  - Emit `X-Frame-Options: DENY` and `Content-Security-Policy: frame-ancestors 'none'` on server routes unless explicitly allowlisted, reject computed `import()` / `require()` in `scripts/architectural-drift.mjs`, and add a Node.js `>= 24.22.1` security-patch check (`CVE-2026-111497`) to `packages/cli/src/commands/doctor.ts` (Task 14.2).
- **Layers, Weather & Declarative Data Library:**
  - Declarative zero-JS Data Library manifests (`dataset` GeoJSON/CSV/ArcGIS/GeoParquet/grid, `tiles` XYZ/WMS, `pack`) with live-only hosting, permanent non-reusable ledger IDs, license/attribution review dates, and CI parity checks — adapted strictly through server-side `pinned-fetch`, `DataProvenance`, and tenant Layer Access terms approval (never browser-direct fetch).
  - Rail (`#1675`, 30 keyless GTFS-RT feeds + opt-in pack cache), News (`#1593`, GDELT 2.0 Events / optional capped WorldNewsAPI with strict state labels), Wildlife Sightings (`#1591`, iNaturalist/Acartia UTFGrid + daily rate pacing), Shipwrecks (`#1583`, EMODnet CC BY 4.0 / Wikidata CC0), NOAA GFS + ECMWF IFS wind, NOAA nowCOAST radar/clouds/lightning (`#1665`), and 6 satellite classes (`#1558`).
- **Rendering, Voice, UX & Replay:**
  - Adaptive per-owner render pacing (3–60 Hz motion-driven cadence), incremental trail polyline appends (`#2174`), Smart Layers heap-budget retirement (`300 MB / 130 MB` with `releaseMemory()` and `'smart'` vs `'user'` origin separation), touch-device auto MSAA-off (`#2623`), and mip-safe trilinear icon-atlas filtering (`#2624`) inside `packages/cesium-kit` + `packages/core`.
  - Voice/chat resilience extending `packages/core/src/voiceMachine.ts`: ordered sequential multi-tool turns with per-step timeout and step-limit graceful finish (`#2066`, `#2598`), session generation tokens preventing stale reconnect callbacks, automatic Radio ducking, and a negotiated-model live cost meter.
  - Unified world clock timeline (`#1512`), verified element-ID + administrative-level geocoding if free-text lookup is added (`#2130`, `#2134`, `#2136`), interactive MCP App globe panel strictly behind ADR 0031 OAuth/RBAC/tenant auth, Scene v5 anchor/data-pack support, and deterministic globe capture helpers.
- **Excluded without Explicit Human ADR:** ALPR camera datasets (§12 ethics line), NonCommercial-licensed bundled event packs (e.g., Nepal flood pack), personal-use-only client keys without commercial terms approval, and reading external CLI OAuth credential stores (e.g., `~/.codex/auth.json`).

---

## §11 — INSTANT REJECT ANTI-PATTERNS

Unprotected privileged routes; auth middleware mounted after handlers; direct provider fetch outside `pinned-fetch`; live calls in CI; fixed sleeps in Playwright; component-owned Cesium objects; per-frame rune writes; direct wall-clock use in domain/provider logic; unvalidated type assertions at boundaries; optional “mandatory” provenance; null in number-only schemas; suppressed values coerced to zero; hardcoded provider counts/health; arbitrary remote filesystem paths; separate transport-specific governors; auto-approve or fail-open production fallback; broadcast MCP responses; false `listChanged`; prompt text built from untrusted provider content without isolation; blanket license claims; private tenant data in logs; codenames; unreviewed pushes to `main`.

---

## §12 — ETHICS AND USE LIMITS

Stop and request a human ADR for person tracking, face recognition, de-anonymization, ALPR/IMSI-class capabilities, protected-class inference, individual credit/employment decisions, or surveillance targeting. Economic outputs must not infer sensitive traits, rank individuals, or disguise statistical uncertainty. Use aggregate lawful data, minimum necessary retention, visible provenance, and human decision ownership.

---

## §13 — TESTING AND ACCEPTANCE POLICY

- Canonical entry points: `pnpm gev test`, `pnpm gev qa`, `pnpm gev status`, and affected Turbo tasks. Use underlying commands only when the CLI lacks the command.
- Run affected checks uncached before declaring a gate restored. Full release checks must also be uncached.
- Unit/property tests cover math, propagation, schemas, sanitizers, security, analysis, and hash-chain invariants.
- Provider tests use fixtures and network denial. Boundary tests include malformed, oversized, stale, suppressed, rate-limited, and unavailable responses.
- Playwright uses condition waits only and captures real rendering before visual claims.
- MCP tests cover current protocol behavior and session isolation, not only happy-path JSON-RPC.
- Security tests cover route registration order, authentication configuration, token comparison, path traversal/symlink escape, origin validation, tenant isolation, replay, redaction, and fail-closed outages.
- Performance thresholds must use an existing budget or a numeric ADR based on measured baseline; do not invent a number after implementation.
- A new dependency requires license/security justification and measured bundle/runtime impact.
- ADG success counts only after task 5.0.4 demonstrates that seeded bad paths, symbols, status, versions, and plan drift fail the gate.

---

## §14 — ADR ROADMAP

| ADR | Decision | Status |
|---|---|---|
| 0030 | V3 canonical plan, synchronized named copy, deterministic resume protocol | Accepted |
| 0031 | Authentication, identity, tenancy, and route policy | Accepted (ADR 0031; production provisioning pending) |
| 0032 | MCP SDK/transport/protocol/session design | Accepted (ADR 0032) |
| 0033 | Durable shared governance, M2/M3 adapters, audit hash chain | Reserved (covered by ADRs 0041–0044) |
| 0034 | Satellite source, GP/OMM propagation, reference frames, licensing | Accepted (ADR 0034) |
| 0035 | Provenance/geography/statistical/evidence contract model | Accepted (ADR 0035) |
| 0036 | OSM economic use and ODbL output obligations | Accepted (ADRs 0036, 0057) |
| 0037 | Intelligence routing and optional MapLibre bundle strategy | Reserved (superseded by ADR 0051) |
| 0038 | Tadpole AgentEnvelope and M4 failure policy | Accepted (ADR 0038) |
| 0039 | Language placement across TypeScript/Svelte, Rust, SQL, and Python | Accepted |

Accepted ADRs 0040–0065 are indexed in `docs/adr/INDEX.md`. Reserved ADR numbers remain planning cross-references; do not link nonexistent ADR files.

---

## §15 — PRIMARY RISKS

| Risk | Control |
|---|---|
| Status/checklist claims outrun code | Registry-derived status, meaningful ADG, evidence-only checkboxes |
| Remote MCP enlarges attack surface | Shared governance, scoped auth, origin/size/session limits, path sandbox |
| One process bypasses another’s STASIS | Durable transactional state and multi-process tests |
| Provider/API facts change | Versioned adapters, implementation-time official-source revalidation, fixtures |
| Statistical suppression becomes a false zero | Discriminated estimate contract and tests |
| Licensing contaminates redistribution | Per-source registry, optional packs, ADR/legal review |
| LLM follows hostile provider text | Data/instruction isolation and adversarial tests before exposure |
| Tenant data leaks | Identity-first persistence, row/resource authorization, redaction and isolation tests |
| Cesium/economic UI inflates bundle | Route-level lazy loading and measured budgets |

---

## §16 — OFFICIAL REFERENCES TO REVERIFY AT IMPLEMENTATION

- MCP versioning: <https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning>
- MCP Streamable HTTP: <https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http>
- MCP stdio: <https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/stdio>
- MCP authorization: <https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization>
- MCP tools: <https://modelcontextprotocol.io/specification/2026-07-28/server/tools>
- Official TypeScript SDK v2 protocol guide: <https://ts.sdk.modelcontextprotocol.io/v2/protocol-versions>
- CelesTrak usage: <https://celestrak.org/usage-policy.php>
- CelesTrak GP formats: <https://celestrak.org/NORAD/documentation/gp-data-formats.php>
- Census API handbook (500 daily queries without a key in the documented policy): <https://www.census.gov/content/dam/Census/library/publications/2020/acs/acs_api_handbook_2020_ch02.pdf>
- ACS variables: <https://api.census.gov/data/2024/acs/acs5/variables.html>
- BLS API limits: <https://www.bls.gov/developers/api_faqs.htm>
- EPA AQS: <https://aqs.epa.gov/aqsweb/documents/data_api.html>
- USGS EPQS: <https://apps.nationalmap.gov/epqs/>
- FEMA NRI services: <https://gis.fema.gov/arcgis/rest/services/NRI>
- OSMF Produced Work guideline: <https://osmfoundation.org/wiki/Licence/Community_Guidelines/Produced_Work_-_Guideline>

External terms, schemas, quotas, and protocol versions are time-sensitive. The adapter/transport PR must record the date and exact official version rechecked.

---

## §17 — EVIDENCE AND HANDOFF LOG

### V3 creation checkpoint — 2026-08-27

- Scope: planning/documentation only; no implementation code changed.
- Artifacts produced: synchronized `PLAN.md` and `MASTER_PLAN_V3.md`, aligned `AGENTS.md`, ADRs 0030 and 0039, and their ADR index entries.
- Verified: repository status, current CLI status, route order, auth implementation, provider/MCP/governance structure, package manifests, ADR index, V2 assumptions, and quality-gate results from the comparison audit.
- Known pre-existing worktree change: `README.md`; preserve it.
- Baseline: unit/typecheck tasks passed; aggregate gate blocked by web lint; Playwright smoke timed out; ADG passed but is not yet trusted as a completeness proof.
- Next task: **5.0.1 Secure all existing operations routes** using the exact 4-Pillar brief in §10.
- Recommended new-chat instruction: `Resume PLAN.md at NEXT_TASK 5.0.1. Use the embedded 4-Pillar brief exactly; do not advance into later phases.`

### Task 5.0.1 completion checkpoint — 2026-08-27

- Scope completed: operations middleware is registered before every `/ops/*` handler;
  all five registered operations handlers are covered for missing, invalid, and valid
  bearer credentials; unauthorized seed reload is proven not to reach audit intent or
  governance checks; authorized seed reload is proven to make zero outbound calls.
- Files changed for the task: `apps/server/src/index.ts`,
  `apps/server/test/opsAuthRoutes.test.ts`, and the synchronized plan checkpoint pair.
  `apps/server/src/middleware/opsAuth.ts` was inspected but its contract was preserved
  for task 5.0.2. `README.md` was not modified.
- Branch: `codex/secure-ops-routes-5.0.1`. Commit: not created because the working tree
  contains pre-existing uncommitted plan/documentation work that must remain owner-
  controlled. GitHub CLI is unavailable, so open PR inspection and PR creation were
  not possible in this environment.
- Passing evidence: `pnpm --filter @gev/server test -- opsAuthRoutes.test.ts` (20/20),
  `pnpm --filter @gev/server test` (44/44), `pnpm --filter @gev/server typecheck`,
  changed-file Biome check (2 files), `git diff --check`, and
  `pnpm turbo run typecheck test --affected --force` (26/26 tasks),
  `pnpm docs:check`, and the zero-diff synchronized-plan verification.
- Baseline/remaining risk: aggregate `pnpm turbo run lint typecheck test --affected`
  remains blocked by pre-existing formatter failures in server files outside the
  implementation delta (`middleware/costGovernor.ts`, `routes/collab.ts`,
  `middleware/opsAuth.ts`, `test/load.test.ts`) and the already-recorded web lint
  baseline. The changed files pass lint; no out-of-scope formatter rewrite was made.
  STASIS observability remains partial while the server is offline until task 5.1.1.
- Preserved dirty files at handoff: `AGENTS.md`, `README.md`, `docs/adr/INDEX.md`,
  `docs/adr/0030-plan-v3-canonical-resume-and-mirror.md`, and
  `docs/adr/0039-language-placement-and-runtime-boundaries.md`, plus this task's code,
  test, and synchronized plan edits.
- Next task: **5.0.2 Repair authentication consistency**. Its ready-to-authorize
  4-Pillar brief is in §10; it has not been started or authorized by this checkpoint.
- Recommended new-chat instruction: `Resume PLAN.md at NEXT_TASK 5.0.2. Authorize the embedded 4-Pillar brief exactly; do not advance into later tasks.`

### Task 5.0.2 completion checkpoint — 2026-08-27

- Scope completed: one immutable authentication adapter now resolves configuration
  once during server composition and governs operations middleware, voice-session
  provisioning, and privileged collaboration-role assignment. Expected credentials
  are normalized to fixed-length SHA-256 digests before Node timing-safe comparison;
  raw bearer equality and per-route auth environment reads were removed.
- Security behavior: production always requires configured auth even when an opt-out
  is present; configured tokens are enforced in local mode; explicit tokenless local
  seed mode remains allowed but is marked unauthenticated; missing/invalid/unconfigured
  collaboration requests mint viewer-only JWTs, never operator or ai_copilot roles.
- Files changed for task 5.0.2: `apps/server/src/index.ts`,
  `apps/server/src/middleware/opsAuth.ts`, `apps/server/src/routes/voice.ts`,
  `apps/server/src/routes/collab.ts`, `apps/server/test/opsAuth.test.ts`,
  `apps/server/test/voice.test.ts`, `apps/server/test/collab.test.ts`, and the
  synchronized plan checkpoint pair. `README.md` was not modified.
- Branch: `codex/auth-consistency-5.0.2`. Commit: not created because the working tree
  still contains pre-existing uncommitted plan/documentation work that must remain
  owner-controlled. GitHub CLI is unavailable, so PR inspection/creation was not
  possible in this environment.
- Passing evidence: focused auth/operations/voice/collaboration tests (39/39), full
  `@gev/server` tests (56/56), server typecheck, changed-file Biome check (8 files),
  `git diff --check`, property tests for arbitrary equal/unequal token values,
  zero-outbound-call voice and seed tests, and
  `pnpm turbo run typecheck test --affected --force` (26/26 tasks),
  `pnpm docs:check`, and zero-diff synchronized-plan verification.
- Baseline/remaining risk: package-wide server lint is now blocked only by the two
  pre-existing out-of-scope CRLF formatter failures in
  `apps/server/src/middleware/costGovernor.ts` and `apps/server/test/load.test.ts`;
  the already-recorded web lint baseline also remains for task 5.0.5. ADR 0022's
  older voice-auth wording is incomplete and remains documentation reconciliation
  scope for task 5.0.4. STASIS observability remains partial until task 5.1.1.
- Preserved dirty files at handoff: `AGENTS.md`, `README.md`, `docs/adr/INDEX.md`,
  `docs/adr/0030-plan-v3-canonical-resume-and-mirror.md`, and
  `docs/adr/0039-language-placement-and-runtime-boundaries.md`, plus tasks 5.0.1–5.0.2
  code/tests and synchronized plan edits.
- Next task: **5.0.3 Create one provider registry**. Its ready-to-authorize 4-Pillar
  brief is in §10; it has not been started or authorized by this checkpoint.
- Recommended new-chat instruction: `Resume PLAN.md at NEXT_TASK 5.0.3. Authorize the embedded 4-Pillar brief exactly; do not advance into later tasks.`

### Task 5.0.3 completion checkpoint — 2026-08-27

- Scope completed: one validated executable provider registry now owns provider,
  feed, and layer identities; source/license metadata; implementation state; supported
  and selected mode; declared health; and active/registered counts. The seed registry
  reports 10/12 active providers, 10/12 active feeds, and 9/12 active visual layers.
- Honest state: CelesTrak satellites remain planned/unavailable; TeleGeography cables
  remain incomplete/download-pack/unavailable; the implemented Overpass feed is active
  while its incomplete visual layer is not. Seed registry construction performs zero
  outbound calls, and live mode marks seed-only implementations unavailable.
- Consumers completed: `/api/health`, `/api/feeds/health`, `gev status`,
  `gev feeds health`, and MCP `get_feed_health` derive identity, mode, health, and
  counts from the registry. Fabricated per-feed latency, error, TTL, quota, and cached-
  entity claims were removed; unobserved MCP values are returned as null.
- Documentation completed: `DATA_SOURCES.md` points to
  `docs/generated/provider-registry.md`; `pnpm docs:providers` deterministically builds
  that table from `packages/providers/src/registry.ts`; a test proves the committed
  artifact is exact. The obsolete hardcoded default capability manifest was removed.
- Files changed for task 5.0.3: provider-registry contracts/exports and tests under
  `packages/contracts`; registry implementation/exports and tests under
  `packages/providers`; server health composition/routes and tests; CLI status/feed
  commands and tests; MCP feed-health composition and tests; `DATA_SOURCES.md`,
  `docs/generated/provider-registry.md`, `scripts/generate-provider-registry.mjs`,
  `package.json`, and the synchronized plan checkpoint pair. README.md and UI/HUD
  files were not modified.
- Branch: `codex/provider-registry-5.0.3`. Commit not created because the working tree
  retains owner-controlled uncommitted work from the V3 checkpoint and tasks
  5.0.1–5.0.2. GitHub CLI remains unavailable, so open PR inspection and PR creation
  were not possible in this environment.
- Passing evidence: scoped contracts/providers/server/CLI/MCP tests (119/119), scoped
  typecheck and build, changed-file Biome check (19 files), deterministic documentation
  generation, runtime `pnpm gev status` and `pnpm gev feeds health`,
  `pnpm turbo run typecheck test --affected --force --output-logs=errors-only` (26/26
  tasks), `pnpm docs:check`, `git diff --check`, and zero-diff synchronized-plan
  verification. Registry tests cover boundary rejection, duplicate identities,
  mode/state/count derivation, disabled-provider degradation, generated-doc equality,
  and zero network access.
- Remaining risk: `gev status` still carries the older Phase 4 project-phase label;
  phase/status/version claim validation and reconciliation are explicitly task 5.0.4.
  The pre-existing server/web lint baseline remains assigned to task 5.0.5. STASIS
  observability remains partial until task 5.1.1 while the server is offline.
- Next task: **5.0.4 Make ADG meaningful**. Its ready-to-authorize 4-Pillar brief is in
  §10; it has not been started or authorized by this checkpoint.
- Recommended new-chat instruction: `Resume PLAN.md at NEXT_TASK 5.0.4. Authorize the embedded 4-Pillar brief exactly; do not advance into later tasks.`

### Task 5.0.3a completion checkpoint — 2026-08-27

- Scope completed: existing `v1.0.0` and `v1.1.0` history is preserved and labeled
  as early-stage seed/simulation releases rather than maturity evidence. The root
  package manifest is now the sole product-version authority; server health derives
  from it, the unused hardcoded capability manifest was removed, and ADG no longer
  embeds an expected release number.
- Release behavior: release-please remains configured but its workflow is disabled by
  default. A human must set the repository variable `GEV_RELEASES_ENABLED=true` only
  after the documented readiness evidence is recorded; release tags and history were
  not changed.
- Documentation truth: README, SECURITY, VERSION_CONTROL, and CHANGELOG now distinguish
  local seed/demo governance from verified external M2/M3 integration, describe the
  SQLite WAL as non-hash-chained, identify the current MCP/collaboration hardening
  gaps, acknowledge the existing k6 script, and require the build step on a fresh
  clone. The pre-existing README terminology edit was preserved.
- Files changed for task 5.0.3a: `.github/workflows/release.yml`, `CHANGELOG.md`,
  `README.md`, `SECURITY.md`, `VERSION_CONTROL.md`, `apps/server/src/index.ts`,
  `apps/server/src/productVersion.ts`, `apps/server/test/productVersion.test.ts`,
  `packages/contracts/src/capabilities.ts`, `scripts/adg.mjs`, and this synchronized
  plan checkpoint pair.
- Branch: `codex/adg-5.0.4`. Commit not created because the working tree remains an
  owner-controlled pre-5.0.4 remediation workspace. GitHub CLI is unavailable, so
  open PR inspection and PR creation were not possible in this environment.
- Passing evidence: contracts tests (24/24), server tests (66/66), focused contracts
  and server typechecks, changed-code Biome check (5 files), `pnpm docs:check`
  (38 documents, 237 path references, 102 symbol references), `git diff --check`,
  and zero-diff synchronized-plan verification. Tests prove runtime/root version
  equality and reject malformed manifest versions; all work stayed local with zero
  live-service calls.
- Remaining risk: the current ADG still counts rather than validates many inline
  symbols and does not yet enforce designated-root-document or phase/status claim
  truth. Those are intentionally retained for task 5.0.4. MCP truth/filesystem and
  server/collaboration trust-boundary findings are now explicit prerequisite tasks.
- Next task: **5.0.3b Make local MCP truthful and confine scene files**. Its exact
  ready-to-authorize 4-Pillar brief is in §10; no task 5.0.3b code has been started.
- Recommended new-chat instruction: `Resume PLAN.md at NEXT_TASK 5.0.3b. Authorize the embedded 4-Pillar brief exactly; do not advance into later tasks.`

### Task 5.0.3b completion checkpoint — 2026-08-27

- Capability truth: the default stdio `tools/list` now exposes exactly seven tools
  backed by the local operator context or verified evidence. `fly_to_location`,
  `toggle_layer`, `select_entity`, `inspect_telemetry`, `query_aoi`, and
  `set_sim_time` remain available to real browser executors through the shared
  contracts registry but are neither advertised nor executable through stdio; direct
  calls fail before audit or action.
- Scene confinement: the operator context owns a real validated `SceneState` and a
  canonical scene root (`.gev/scenes`, configurable with `GEV_MCP_SCENE_ROOT`). Scene
  paths accept one root-level `.json` filename only, reject absolute/drive/UNC/
  traversal/directory/alternate-stream forms and symbolic links, enforce a 1 MiB byte
  limit, and save through a same-root exclusive temporary file plus atomic rename.
  Failed writes remove the temporary file.
- Scene truth: load updates the local context state; save serializes that current state.
  The fabricated entity count was removed. Load/save summaries now contain only scene
  version, layer counts, AOI count, camera altitude, and selected entity values derived
  from the validated scene contract. Exactly one inline payload or filename is required
  for load, and save requires a filename.
- Diagnostics and demo truth: the audit diagnostic passes only after a SQLite query
  succeeds and reports failure without crashing when it does not; fixture diagnostics
  verify readable regular files. `gev demo` now uses real local kill-switch mutations
  and labels the workflow, generated Ed25519 key, human resume, and disconnected hash
  helper explicitly as a local seed simulation rather than external M2/M3 proof.
- Files changed for task 5.0.3b: `packages/contracts/src/tools.ts`,
  `packages/contracts/test/contracts.test.ts`, `packages/ops-mcp/src/server.ts`,
  `packages/ops-mcp/src/tools.ts`, `packages/ops-mcp/test/mcp.test.ts`,
  `packages/ops-mcp/test/sceneSecurity.test.ts`,
  `packages/cli/src/commands/demo.ts`, `packages/cli/test/demo.test.ts`, the focused
  README/SECURITY truth corrections required by the completed hardening, and this
  synchronized plan checkpoint pair.
- Passing evidence: contracts tests (24/24), MCP tests (28/28), CLI tests (7/7),
  focused typechecks/builds, changed-file Biome, affected workspace typecheck/test
  (26/26 tasks), documentation guard, `git diff --check`, and byte-identical plan
  verification. Adversarial coverage includes all six unsupported direct calls,
  Windows/POSIX traversal, absolute/UNC/drive/alternate-stream forms, symlink escape
  where supported, oversized file and multibyte inline input, atomic replacement,
  failed-rename cleanup, audit ordering, failed diagnostics, and zero live calls.
- Branch: `codex/adg-5.0.4`. Commit not created because this remains an
  owner-controlled pre-5.0.4 remediation workspace. GitHub CLI is unavailable, so PR
  inspection and creation were not possible in this environment.
- Remaining boundary: these guarantees cover the local stdio transport. A future
  network MCP endpoint must reuse the same capability filter, context, confinement,
  audit, approval, and budget path; it is explicitly outside this task.
- Next task: **5.0.3c Repair current server and collaboration trust boundaries**. Its
  exact ready-to-authorize 4-Pillar brief is in §10; no task 5.0.3c code has started.
- Recommended new-chat instruction: `Resume PLAN.md at NEXT_TASK 5.0.3c. Authorize the embedded 4-Pillar brief exactly; do not advance into later tasks.`

### Task 5.0.3c completion checkpoint — 2026-08-27

- Authenticated identity is now authoritative: audit intent actors come only from the
  shared operations-auth decision, caller-supplied `X-Actor` is ignored, local seed is
  represented as `system`, and STASIS resume requires an authenticated human even when
  no lock is active. The duplicate operations-auth registration was removed.
- Collaboration transport boundaries now reject missing or malformed Origins and compare
  parsed hosts exactly, bind the URL room to the verified JWT room, validate complete JWT
  payloads against the shared contract, inject the simulation clock, and protect room
  enumeration/detail behind operations auth. Public health no longer exposes room IDs.
- Join responses contract-validate the assigned role and server-issued `clientId`.
  Presence accepts only bounded cursor/camera/selection patches while callsign, role,
  color, client ID, and last-seen time remain server-owned. The web store validates join
  and presence payloads, removes self-presence before rendering, and prevents self-follow.
- Authorized CRDT updates are applied first to an isolated clone and schema-validated
  before live commit. Invalid updates close the peer without mutating or broadcasting
  room state. A shared remote-origin marker prevents browser echo of server updates.
- One clock-injected in-memory limiter instance is shared across transports and enforces
  per-client fixed-minute caps of 5 voice sessions, 20 collaboration joins, and 20
  WebSocket upgrades. Tests inject client identity and time; no new auth environment
  contract or transport-specific governor was added.
- Files changed for task 5.0.3c: `apps/server/src/index.ts`,
  `apps/server/src/middleware/opsAuth.ts`, `apps/server/src/routes/collab.ts`,
  `apps/server/src/routes/voice.ts`, focused server tests,
  `packages/contracts/src/collab.ts`, `packages/core/src/collabDoc.ts`,
  `packages/core/test/collabDoc.test.ts`, `apps/web/src/stores/collab.svelte.ts`,
  `apps/web/src/components/CollabBar.svelte`, and this synchronized checkpoint pair.
- Passing evidence: the full monorepo build/lint/typecheck/test gate completed 40/40
  tasks; contracts 24/24, core 39/39, server 75/75, MCP 28/28, CLI 7/7, security
  34/34, providers 24/24, governance 9/9, and Cesium 12/12 tests passed. Focused
  adversarial tests cover actor spoofing, human-only resume, exact/missing Origin,
  room-token binding, role downgrade, protected room reads, staged CRDT poisoning,
  remote-origin echo suppression, self-presence removal, all three abuse limits, clock
  reset, and zero live calls. ADG passed across 38 documents, 254 paths, and 104 symbol
  references; bundle budgets and byte-identical plan verification passed.
- Browser evidence: the unchanged canonical 30-second Playwright smoke reproduced its
  pre-existing late filter-interaction timeout twice. A diagnostic run with only the
  timeout raised to 90 seconds passed in 36.6 seconds and produced the expected rendered
  screenshot. No e2e source was changed; restoring the mandatory 30-second baseline by
  root cause remains explicitly assigned to task 5.0.5.
- Additional task 5.0.5 baseline evidence: the Cesium ingestion benchmark is titled
  `< 16.6ms p95` but currently asserts only `< 250ms`; the full gate printed 42.63ms p95
  and passed. This pre-existing test-claim mismatch was not changed in task 5.0.3c.
- Branch: `codex/adg-5.0.4`. Commit not created because this remains an
  owner-controlled pre-5.0.4 remediation workspace. GitHub CLI is unavailable, so PR
  inspection and creation were not possible in this environment.
- Next task: **5.0.4 Make ADG meaningful**. Its exact ready-to-authorize 4-Pillar brief
  is in §10; no task 5.0.4 code has started or been authorized by this checkpoint.
- Recommended new-chat instruction: `Resume PLAN.md at NEXT_TASK 5.0.4. Authorize the embedded 4-Pillar brief exactly; do not advance into later tasks.`

### Task 5.0.4 completion checkpoint — 2026-08-28

- Scope completed: ADG now validates every designated root Markdown file plus
  `docs/**/*.md`; resolves implemented paths relative to the source document and
  workspace root; confines source lookup to declared modules; follows TypeScript/
  JavaScript re-exports; and validates only module-qualified symbol claims rather than
  counting repository-wide substrings.
- Planned-versus-implemented behavior: a missing concrete future path passes only when
  the same line carries the exact `adg:planned-path <path>` marker. Mismatched, wildcard,
  template, traversal, stale, and non-workspace markers fail. Template examples remain a
  separate prefix-validated category; build output and dependencies are excluded.
- Claim integrity: ADG enforces byte-identical PLAN.md/MASTER_PLAN_V3.md, checkpoint-to-
  first-unchecked-task consistency, plan metadata/status/current phase, README and
  SECURITY current-phase claims, root package/CHANGELOG version agreement, designated
  root-document presence, and the CLI's declared project phase.
- CLI reconciliation: console and JSON status now share one `PROJECT_PHASE` declaration,
  report `Phase 5.0 — Safety and Source-of-Truth Bootstrap`, and are guarded against
  future PLAN.md drift. The narrow CLI scope amendment was explicitly developer-authorized.
- Files changed for task 5.0.4: `package.json`, `scripts/adg.mjs`,
  `scripts/adg.test.mjs`, `scripts/lib/adg-core.mjs`,
  `scripts/lib/adg-claims.mjs`, `packages/cli/src/commands/status.ts`,
  `packages/cli/test/cli.test.ts`, and this synchronized checkpoint pair.
- Passing evidence: focused ADG adversarial tests (11/11), real `pnpm docs:check`
  across 46 documents/356 paths/19 module-qualified symbols, focused CLI tests (7/7),
  CLI typecheck/build and runtime `pnpm gev status`, changed-file Biome check,
  `git diff --check`, and uncached affected workspace typecheck/test (26/26 tasks).
  Seeded cases prove deterministic failure for missing paths, wrong-module symbols,
  stale README and CLI phases, impossible task status, stale product version, plan-copy
  drift, missing designated docs, broad planned-path markers, and CRLF line evidence.
- Runtime status remained offline with `STASIS_INACTIVE`; per §0 this is partial
  observability only. All work stayed local/seed with zero live-service calls.
- Branch: `codex/adg-5.0.4`; implementation commit `b05a19e`. GitHub CLI remains
  unavailable, so open PR inspection and PR creation were not possible in this environment.
- Next task: **5.0.5 Restore the quality baseline**. Its exact ready-to-authorize
  4-Pillar brief is in §10; no task 5.0.5 implementation has started or been authorized.
- Recommended new-chat instruction: `Resume PLAN.md at NEXT_TASK 5.0.5. Authorize the embedded 4-Pillar brief exactly; do not advance into later tasks.`

### Task 5.0.5 LOGIC_BLOCKER checkpoint — 2026-08-28

- Authorized scope remained exactly the embedded task 5.0.5 brief. No product
  feature, visual redesign, provider/runtime refactor, live-service call, production
  deployment, task 5.0.6 work, or Phase 5.1 work was started.
- Playwright root cause and completed partial fix: the canonical smoke's
  `retain-on-failure` trace captured continuous WebGL screenshots and DOM snapshots
  while software-rendered Cesium displayed 10,032 entities. The unchanged smoke passed
  in 20.1 seconds with tracing disabled. `e2e/playwright.config.ts` now retains
  lightweight action/source/network traces while disabling trace screenshots and DOM
  snapshots; Playwright's failure screenshot and the test's real-render screenshot
  remain enabled.
- Passing evidence for the partial fix: root `pnpm lint` checked all 163 files;
  canonical `pnpm gev qa` passed the unchanged 30-second smoke in 20.4 seconds with
  no retries or fixed sleeps; and Playwright output screenshot
  (globe-phase2-virtual-telemetry.png) was visually inspected with
  all nine populated telemetry badges, virtualized rows, selected-entity inspector,
  filter controls, and OpenStreetMap attribution visible.
- `LOGIC_BLOCKER`: three measured benchmark approaches could not produce one honest
  ADR-0025-backed 16.6 ms p95 assertion that also passes the required default parallel
  uncached affected gate. Direct wall-clock measurement passed focused at 8.04 ms p95
  but failed the parallel gate at 33.76 ms. Windows process CPU time was too coarsely
  quantized to be meaningful (0 ms p50, 31 ms p95, 79 ms max). Median-of-three
  wall-clock sampling passed focused at 5.90 ms p95 but failed the parallel gate at
  23.31 ms. The pre-existing title/assertion mismatch was restored rather than leaving
  an experimental or predictably failing gate in the worktree.
- Bounded resolution options: (1) authorize an isolated/serialized performance-job
  scope that preserves the 16.6 ms ADR threshold under controlled load; (2) authorize
  an ADR 0025 amendment with a measured ingestion budget distinct from the 16.6 ms
  render-frame monitor; or (3) expand implementation scope to profile and optimize the
  nine Cesium controllers until the 16.6 ms p95 gate passes under default parallel
  workspace load.
- Branch: `codex/quality-baseline-5.0.5`. GitHub CLI remains unavailable, so open PR
  inspection and PR creation were not possible. Task 5.0.5 remains unchecked and
  `NEXT_TASK` remains 5.0.5; no later task is authorized.

### Task 5.0.5 completion checkpoint — 2026-08-28

- The developer authorized blocker option 1: preserve ADR 0025's 16.6 ms p95 budget
  and isolate its wall-clock benchmark from unrelated workspace workers. Ordinary
  Cesium tests now exclude only `test/frameBudget.test.ts`; root `pnpm test`, canonical
  `pnpm gev test`, and CI run that file afterward through the single-worker
  `pnpm test:performance` gate. No retries, trimming, or threshold increase was added.
- The benchmark title, log, and assertion now share the exact 16.6 ms p95 constant.
  ADR 0025 documents the isolated-gate method, and CI runs it after parallel lint,
  typecheck, and unit work. Final isolated evidence was 6.75 ms p95 and 8.99 ms max
  across 50 cycles ingesting 1,060 entities through all nine controllers.
- The Playwright timeout was fixed at root cause. Retained traces keep actions, sources,
  and network data but no longer capture continuous software-WebGL screenshots/DOM
  snapshots. The smoke uses one condition-wait for all HUD counts and searches for a
  real row identifier before selecting it. It retains the existing 30-second timeout,
  contains no fixed sleep or retry, and passed in 21.6 seconds.
- Real-render evidence in Playwright output screenshot
  (globe-phase2-virtual-telemetry.png) was visually inspected: all nine
  telemetry badges were populated; the matching filtered row and selected-flight
  inspector rendered; filters and OpenStreetMap attribution remained visible.
- Files changed for task 5.0.5: `.github/workflows/ci.yml`, `package.json`,
  `packages/cesium-kit/package.json`, `packages/cesium-kit/test/frameBudget.test.ts`,
  `packages/cli/src/index.ts`, `e2e/playwright.config.ts`, `e2e/smoke.spec.ts`,
  `docs/adr/0025-performance-budgets-frame-harness-and-virtualized-telemetry.md`, and
  the synchronized plan checkpoint pair. No UI/HUD product file changed.
- Passing evidence: root Biome checked 163 files; focused Cesium and CLI typechecks;
  canonical `pnpm gev test` ran 16 ordinary tasks followed by the isolated benchmark;
  `pnpm turbo run lint typecheck test build --affected --force` completed 40/40 tasks
  with zero cache hits; final `pnpm test:performance` passed 2/2 tests; canonical
  `pnpm gev qa` passed 1/1; `git diff --check`, ADG, and plan-copy equality passed.
  All work remained local/seed with zero live-service calls.
- Branch: `codex/quality-baseline-5.0.5`. Implementation commit: `6886915`. GitHub CLI
  remains unavailable, so open PR inspection and PR creation were not possible. The two line-ending-normalized files
  `packages/contracts/src/tools.ts` and `packages/ops-mcp/src/tools.ts` still appear in
  short status on this Windows checkout, but have empty diffs and filtered hashes equal
  to their index entries; they are not task changes.
- Next task: **5.0.6 Reconcile architectural drift**. Its exact ready-to-authorize
  4-Pillar brief is in §10; no task 5.0.6 implementation has started or been authorized.
- Recommended new-chat instruction: `Resume PLAN.md at NEXT_TASK 5.0.6. Authorize the embedded 4-Pillar brief exactly; do not advance into later tasks.`

### Task 5.0.6 and Phase 5.0 exit checkpoint — 2026-08-28

- The developer authorized exactly the embedded task 5.0.6 brief. Work remained
  local/seed with zero live-service calls; no Phase 5.1 implementation was started.
- Added the deterministic `pnpm architecture:check` inventory/guard and ADR 0040.
  Every direct clock, source file over 500 lines, color-bearing UI file, direct Cesium
  declaration, and installed-stack claim is classified as compliant, fixed,
  ADR-exempt, or a fingerprinted bounded follow-up. Eight legacy Svelte color files
  remain gated for tokenization before their next visual edit or task 7.3.
- Replaced domain/request-path wall-clock calls with injected `SimClock` instances,
  added deterministic clock/ID tests, and centralized Cesium and web data-visualization
  colors in design tokens. Documentation now distinguishes installed capabilities from
  proposed Redis, OpenTelemetry, PWA, satellite, and UI-stack work.
- Preserved the simultaneous Cesium declarations after measuring the current build and
  recording the lock/import evidence; no dependency was added or removed without the
  comparative clean-install, bundle, and real-render proof required by the brief.
- Root-caused two gate failures without weakening their thresholds: server load testing
  is now isolated from unrelated workers, and the smoke uses condition/actionability
  checks plus a viewport screenshot instead of a slow full-page software-WebGL capture.
- Passing evidence: `pnpm turbo run lint typecheck test build --affected --force`
  completed 40/40 uncached tasks; `pnpm test:performance` measured server p95 12.30 ms
  below 300 ms and Cesium ingestion p95 6.86 ms below 16.6 ms; `pnpm check:budgets`
  passed at 1,213.62 KB total JavaScript gzip and 1,121.35 KB Cesium-vendor gzip;
  `pnpm gev qa` passed 1/1 in 27.7 seconds with its real-render screenshot visually
  inspected. Root lint, ADG/docs check, architecture drift, and diff checks passed.
- Phase 5.0 exit is supported by the task 5.0.1–5.0.6 evidence: privileged routes are
  protected, status is registry-derived, ADG detects seeded drift, plan copies match,
  and every mandatory baseline gate is green.
- Branch: `codex/architectural-drift-5.0.6`; implementation commit `deb88fb`. GitHub
  CLI remains unavailable, so open PR inspection and PR creation were not possible.
  The pre-existing line-ending-only status entries `packages/contracts/src/tools.ts`
  and `packages/ops-mcp/src/tools.ts` remain uncommitted and are not task changes.
- Next task: **5.1.1 Compose one shared runtime context and persist budget/STASIS state**.
  Its exact ready-to-authorize 4-Pillar brief is in §10; no Phase 5.1 implementation
  has started or been authorized.
- Recommended new-chat instruction: `Resume PLAN.md at NEXT_TASK 5.1.1. Authorize the embedded 4-Pillar brief exactly; do not advance into later tasks.`

### Task 5.1.1 completion checkpoint — 2026-08-28

- The developer authorized exactly the embedded task 5.1.1 brief. Work remained
  local/seed with zero live-service calls; no task 5.1.2 executor consolidation, real
  M2 approval, M3 reservation/settlement, audit hash chain, provider work, UI feature,
  or production deployment was started.
- Durable authority: schema migration version 1 adds one transactionally maintained
  `governance_budget_state` row beside the existing SQLite audit WAL. Separate server,
  CLI, and MCP processes resolve one absolute database path, use WAL plus a bounded
  busy timeout, serialize mutations with `BEGIN IMMEDIATE`, and reread state instead of
  caching a process-local copy. Costs persist as conservative integer micro-dollars.
- Shared composition: `createGovernanceRuntimeContext` owns the clock, audit sink,
  budget governor, approval gate, authority descriptor, and close lifecycle. Server
  routes/middleware and MCP tool contexts receive those exact references. Health and
  `get_budget` carry a validated authority contract; offline CLI output is explicitly
  `NON-AUTHORITATIVE OFFLINE SNAPSHOT`.
- Fail-closed recovery: corrupt/future/invalid state and exhausted locks never create an
  in-memory fallback. The governor enforces human-only resume. CLI cannot bypass a
  running server rejection, a remote transport failure, or process-local state; its
  offline local-human path writes audit intent, durable resume, then audit outcome.
- Deterministic evidence covers versioned migration/restart, conflicting configuration,
  two-process Windows writer contention with 200 lossless updates, abrupt child exit,
  cross-process trip visibility, non-human resume rejection, corrupt database retention,
  conservative sub-micro-dollar accounting, server/MCP shared reads, connected versus
  offline CLI authority, and refusal/no-bypass paths. Focused contracts/governance/MCP/
  server/CLI suites passed 156 tests and their complete 23-task lint/typecheck/test/build
  matrix passed uncached.
- Required gates passed: root Biome checked 176 files; the affected uncached workspace
  lint/typecheck/test/build gate completed 40/40 tasks; ADG checked 48 documents and
  386 paths; architecture drift and `git diff --check` passed. Canonical `pnpm gev test`
  passed all unit suites plus server load p95 13.59 ms under 300 ms and Cesium ingestion
  p95 7.90 ms under 16.6 ms. Bundle validation passed at 1,213.72 KB total JavaScript
  gzip. Canonical `pnpm gev qa` passed 1/1 in 38.4 seconds; its real-render screenshot
  was inspected with populated telemetry counts, selected/filtered rows, inspector, and
  OpenStreetMap attribution visible. No UI/HUD product file changed.
- Documentation: ADR 0041 records the shared database, transaction, rounding, authority,
  and recovery decisions; RUNBOOK documents database-path precedence, non-authoritative
  offline status, and human recovery. The owner-added AI-Tadpole-OS mission wording was
  preserved and mirrored while reconciling the mandatory plan-copy invariant.
- Branch: `codex/durable-shared-governance-5.1.1`; implementation commit `4b21716`.
  GitHub CLI remains unavailable, so open PR inspection and PR creation were not possible.
- Next task: **5.1.2 Consolidate the duplicate tool executors into one validated
  governance pipeline**. Its exact ready-to-authorize 4-Pillar brief is in §10; no
  task 5.1.2 implementation has started or been authorized.
- Recommended new-chat instruction: `Resume PLAN.md at NEXT_TASK 5.1.2. Authorize the embedded 4-Pillar brief exactly; do not advance into later tasks.`

### Task 5.1.2 completion checkpoint — 2026-08-28

- The developer authorized exactly the embedded task 5.1.2 brief. Work remained local
  and in seed mode with zero live-service calls; real M2 verification, M3 reservation/
  settlement, audit hash chains, HTTP MCP, provider work, visual redesign, and production
  deployment were not started.
- One lifecycle now lives in `GovernedToolExecutor`: registry/capability/input/port/handler
  preflight → durable audit intent → durable governance check → dangerous-tool approval →
  one handler dispatch → output validation → one audit outcome attempt. Results normalize
  success, blocked, and error codes. Invalid, unavailable, missing-port, missing-handler,
  and failed-intent calls reach no handler and emit no orphan outcome.
- The task 5.1.1 runtime ports are injected into one context-owned MCP executor. Local
  stdio registers and advertises exactly its seven permitted tools; direct calls outside
  that set fail before action. Mutating tools block under durable STASIS, while status,
  diagnostics, and audit reads validate durable state and remain available for recovery
  observability. MCP success responses expose only schema-validated structured content.
- Voice/co-user definitions are filtered to their five registered console capabilities.
  Browser-local handlers deliberately fail closed without shared AuditSink, ApprovalGate,
  and BudgetGovernor ports rather than presenting local state as shared authority. CLI
  demo mutations consume the same normalized executor result and retain six audit events.
- ADR 0040's contract-registry split gate is complete: the 543-line file became a stable
  three-line barrel plus cohesive `toolSchemas.ts` (229 lines), `toolRegistry.ts` (180),
  and `toolProjections.ts` (145). The machine-readable large-file exemption was removed;
  ADR 0027 and RUNBOOK now record the unified lifecycle, capability filters, and STASIS
  observability behavior.
- Focused contracts/core/MCP/CLI suites passed 119 tests. Dedicated adversarial coverage
  proves lifecycle order, one dispatch/audit pair, no orphan outcome, input/output
  validation, missing-port/handler denial, STASIS and approval blocking, capability
  filtering, direct/stdio parity, generated schemas, and validated structured output.
- Required gates passed on the final implementation: root Biome checked 181 files;
  uncached affected lint/typecheck/test/build completed 40/40 tasks with
  `GEV_SEED_MODE=1`; ADG checked 48 documents, 385 paths, and 19 module-qualified symbols;
  architecture drift and `git diff --check` passed. Canonical `pnpm gev test` passed 277
  unit tests plus server load p95 17.69 ms under 300 ms and Cesium ingestion p95 6.81 ms
  under 16.6 ms. Bundle validation passed at 1,214.28 KB total JavaScript gzip.
  Canonical `pnpm gev qa` passed 1/1 in 36.5 seconds; its real-render screenshot was
  inspected with populated telemetry, filtered rows, the entity inspector, and OSM
  attribution visible.
- Branch: `codex/governed-tool-pipeline-5.1.2`; implementation commit `339201d`.
  GitHub CLI remains unavailable, so open PR inspection and PR creation were not possible.
  The worktree was otherwise clean before the synchronized plan handoff edits.
- Remaining boundaries are explicit: the common executor performs a zero-cost durable
  STASIS check but makes no M3 reservation/settlement claim; browser mutations remain
  unavailable without server-authoritative ports; the SQLite audit WAL remains unhashed.
- Next task: **5.1.3 Implement real M2 approval verification**. It is blocked on OQ-2;
  no implementation may be authorized until the human supplies the signed-approval format,
  signer identity, key custody/rotation, nonce, and expiry decision. Its exact decision-
  blocked 4-Pillar brief is in §10.
- Recommended new-chat instruction: `Resume PLAN.md at NEXT_TASK 5.1.3. Resolve OQ-2, then authorize the embedded 4-Pillar brief exactly; do not advance into later tasks.`

### Task 5.1.3 completion checkpoint — 2026-08-28

- The developer authorized the assistant to resolve OQ-2 with a conservative provisional
  profile, leave explicit revision notes, and resume task 5.1.3 from its embedded brief.
  Work remained local and in seed mode with zero live-service calls; M3 ledger work, audit
  hash chains, HTTP MCP, identity/tenancy, UI work, and production deployment were not started.
- ADR 0042 records the provisional integration profile: Ed25519 signs the strict
  `gev.m2.approval.v1` payload after RFC 8785 JSON canonicalization. The signature binds the
  request and intent IDs, exact sorted scopes, signer and key IDs, verifier-issued nonce,
  issue/decision/expiry times, approving human identity, and approved decision.
- Production trust is an operator-supplied server-side public-key allowlist. Production
  private keys remain outside GEV. Rotation supports overlapping active keys; retired keys
  require a bounded `validUntil`; revoked keys never verify. The ADR identifies the signer
  identity, managed key service, distribution, transport, and lifetime values as revision
  hooks once the Tadpole production integration is known.
- Replay protection is durable and fail closed: a verifier-issued UUID nonce and unique
  request ID are consumed transactionally in the shared SQLite database after all signature,
  binding, trust, and time checks pass. Consumption is permanent even if handler execution
  later fails. The provisional approval lifetime is at most 60 seconds, future issue/decision
  skew is at most 5 seconds, and expiry has no grace period.
- Contracts are version 0.2.0 and strictly validate the untrusted provider response. The
  shared runtime composes `SignedApprovalGate`; production defaults to an unavailable denial
  when no verifier is configured, while auto/prompt and the explicitly named local signing
  demo remain seed/test-only. Verification failures dispatch no handler and retain exactly
  one audit intent/outcome pair with sanitized errors across server and MCP consumers.
- Focused contracts/core/governance/MCP/server/CLI suites passed 225 tests. Adversarial
  coverage proves exact intent/scope/nonce/expiry binding, tamper and wrong-key rejection,
  revoked/retired key rules, stale/future/overlong time rejection, unavailable-provider
  denial, production local-signer rejection, direct/stdio parity, and concurrent replay
  rejection through two runtime contexts sharing SQLite.
- Required gates passed on the final implementation: root Biome checked 184 files; uncached
  affected lint/typecheck/test/build completed 40/40 tasks with `GEV_SEED_MODE=1`; ADG checked
  49 documents, 387 paths, and 19 module-qualified symbols; architecture drift and
  `git diff --check` passed. Canonical `pnpm gev test` passed 293 unit tests plus server load
  p95 20.61 ms under 300 ms and Cesium ingestion p95 8.48 ms under 16.6 ms. Canonical
  `pnpm gev qa` passed 1/1 in 34.8 seconds. No UI/HUD product file changed.
- Branch: `codex/m2-approval-verification-5.1.3`; implementation commit `00930fd`. GitHub
  CLI remains unavailable, so open PR inspection and PR creation were not possible.
- Next task: **5.1.4 Implement M3 ledger reservation/settlement**. It is blocked on OQ-3;
  do not invent reservation, settlement, refund, idempotency, retry, timeout, or outage
  semantics. Its exact decision-blocked 4-Pillar brief is in §10.
- Recommended new-chat instruction: `Resume PLAN.md at NEXT_TASK 5.1.4. Resolve OQ-3, then authorize the embedded 4-Pillar brief exactly; do not advance into later tasks.`

### Task 5.1.4 completion checkpoint — 2026-08-29

- The developer approved OQ-3 as `gev.m3.ledger.v1` with the accepted review amendments
  and authorized exactly the revised task 5.1.4 brief. Work remained local/seed with zero
  live-service calls; audit hash-chain task 5.1.5, HTTP MCP, production identity/tenancy,
  compensating credits, period rollover, background sweeping, UI work, and production
  deployment were not started.
- ADR 0043 records the binding contract: integer micro-USD reservations; bind-time versioned
  canonical fingerprints; explicit null tenant and normalized AI actor; durable
  RESERVED/EXECUTING/SETTLED/REFUNDED/IN_DOUBT/DENIED transitions; full actual overrun
  accounting; fail-closed typed outages; post-canonical 256 KiB result bounds; startup-only
  expiry recovery; and evidence-bearing human reconciliation separate from STASIS resume.
- Governance schema migration 3 adds database-enforced operation/entry invariants and shares
  one SQLite transaction authority with budget/STASIS and audit. The common executor now
  reserves before M2 approval, refunds denial/unavailability before dispatch, marks executed
  exceptions/timeouts ambiguous, settles atomically with `audit.outcome`, and replays the
  durable result without redispatch. Billable server reads and seed reload use the same M3
  lifecycle; MCP propagates retained operation IDs but exposes no reconciliation tool.
- Human recovery is available only through the protected server operation or
  `gev budget reconcile`; it persists bounded evidence, leaves STASIS active, and resume
  refuses while any operation remains IN_DOUBT. RUNBOOK documents the two-step operator
  procedure. Server and CLI Vitest configurations now force in-memory governance by default
  so tests cannot mutate the workspace authority.
- Focused evidence passed: contracts 29/29, core 51/51, governance 35/35 (including
  two-process writers, restart/expiry recovery, settlement fault injection, SQLite
  immutability, bind-time restart, typed lock failure, and 30 seeded property runs), MCP
  36/36, server 85/85, and CLI 14/14. The affected lint/typecheck/test/build matrix completed
  40/40 after serializing the pre-existing CLI latency benchmark; OpenSky seed replay measured
  4.74 ms p95 under the bounded matrix and 2.19 ms p95 in isolation.
- Final gates passed: root Biome checked 202 files; ADG checked 50 documents, 388 paths, and
  19 module-qualified symbols; architecture drift and `git diff --check` passed. Canonical
  `pnpm gev test` passed 318 unit tests, server load p95 12.07 ms under 300 ms, and Cesium
  ingestion p95 6.29 ms under 16.6 ms. Canonical QA built 10/10 tasks; its clean-server launch
  correctly refused to stop an existing GEV seed server on port 3000, so the identical
  Playwright smoke reused that verified seed server through a temporary untracked config and
  passed 1/1 in 31.6 seconds; the temporary config was removed.
- Operational observation: before test database isolation landed, an early billable feed test
  wrote one terminal seed operation (`00000000-0000-4000-8000-000000000321`) for $0.0001 to
  the local workspace governance database. STASIS is inactive and no live call occurred. The
  row/spend were not deleted or rewritten because settled ledger history is immutable; future
  server/CLI tests are isolated from that authority.
- Branch: `codex/m3-ledger-5.1.4`; implementation commit `2c6ece2`. GitHub CLI remains
  unavailable, so open PR inspection and PR creation were not possible in this environment.
- Next task: **5.1.5 Add a versioned hash-chain migration to the SQLite audit WAL**. Its exact
  ready-to-authorize 4-Pillar brief is in §10; task 5.1.5 has not been authorized or started.
- Recommended new-chat instruction: `Resume PLAN.md at NEXT_TASK 5.1.5. Authorize the embedded 4-Pillar brief exactly; do not advance into later tasks.`

### Task 5.1.5 and Phase 5.1 exit checkpoint — 2026-08-29

- The developer authorized the embedded task 5.1.5 4-Pillar brief exactly. Work stayed on
  the local/seed authority with zero live-service or production calls; HTTP MCP, identity/
  tenancy, provider/economic work, UI redesign, and all later tasks remained out of scope.
- ADR 0044 defines governance schema 4: a versioned `gev.audit.chain.v1` sidecar built over
  existing audit rows without changing legacy audit or M3 values, RFC 8785-compatible
  canonical event/link bytes, SHA-256 checkpoints, pre-persistence redaction/bounds, and
  Ed25519-signed human retention receipts. Retention is bounded and blocked by STASIS or any
  `IN_DOUBT` operation; local database-administrator replacement still requires future
  independent Tadpole/head anchoring to detect.
- Every current SQLite audit writer, including atomic M3 lifecycle writes, now appends its
  sanitized event, chain link, and durable head in one `BEGIN IMMEDIATE` transaction. Runtime
  startup and M3 composition fail closed on invalid/unavailable integrity. A protected
  `/ops/audit/integrity` route, `gev audit verify`, and MCP diagnostics expose typed bounded
  inspection without returning suspect payloads or repairing state.
- Deterministic evidence covers byte-preserving migration, shared two-process append ordering,
  restart with trusted retention keys, redaction of credentials/private tenant content and
  bounded cyclic/oversized values, signed retention boundaries, STASIS/IN_DOUBT retention
  refusal, corrupt storage, and detection of changed payload/hash/link, deletion, insertion,
  reordering, truncation, and malformed rows. Final focused counts were contracts 31/31,
  governance 49/49, MCP 36/36, server 90/90, and CLI 16/16.
- Final gates passed: uncached affected lint/typecheck/test/build completed 23/23 tasks; root
  Biome checked 214 files; ADG checked 51 documents, 390 paths, and 19 module-qualified
  symbols; architecture drift, bundle budgets, and `git diff --check` passed. Canonical
  `pnpm gev test` passed 341 unit/property tests with OpenSky 10k replay p95 21.18 ms under
  50 ms, server load p95 12.33 ms under 300 ms, and Cesium ingestion p95 9.03 ms under
  16.6 ms. Canonical Playwright QA built 10/10 tasks and passed 1/1 in 34.2 seconds; visual
  inspection confirmed populated telemetry, filtering, selection controls, and attribution.
- Post-build local inspection reported `STASIS_INACTIVE` as a non-authoritative offline
  snapshot and `gev audit verify` reported `VALID`, chain `gev.audit.chain.v1`, boundary
  0 → 20, with 20 retained entries. No state was repaired, deleted, or rewritten.
- Branch: `codex/audit-hash-chain-5.1.5`; implementation commit `6841f2d`. GitHub CLI remains
  unavailable, so open PR inspection and PR creation were not possible. The worktree was
  otherwise clean before these synchronized plan-state/handoff edits.
- Phase 5.1 exit is evidenced by the retained two-process shared-STASIS/human-resume tests,
  signed M2 tamper/replay tests, M3 recovery tests, and task 5.1.5 audit tamper suite.
- Next task: **5.2.1 Add required provenance and registry contracts**. Its exact review-only
  4-Pillar brief is in §10; task 5.2.1 is blocked and has not been authorized or started.
- Recommended new-chat instruction: `Resume PLAN.md at NEXT_TASK 5.2.1. Authorize the embedded 4-Pillar brief exactly; do not advance into later tasks.`

### Task 5.2.1 completion checkpoint — 2026-08-29

- The developer authorized the reviewed and amended task 5.2.1 4-Pillar brief against the
  current `origin/main`. Work remained local and deterministic; no live provider call,
  production mutation, cable completion, satellite work, or economic scope was started.
- ADR 0035 defines `DataProvenance` schema version 1 and provider-registry version 2.
  Required source/feed identity, canonical URL, license ID/terms, attribution, SimClock
  retrieval, explicit observation-period/vintage availability, fixture/cache identity,
  source mode, delivery mode, and registry-owned freshness now fail closed at contracts.
- All nine rendered feeds and the server-owned Overpass boundary attach validated provenance.
  Provider-native batch times remain observation times. Cache hits retain source mode and
  observation/vintage, change delivery mode to `cached`, add deterministic cache evidence,
  and recompute freshness; the Cost Governor derives fresh TTLs from the registry while
  maximum stale retention remains a separate fallback policy.
- Web feed orchestration validates complete schemas before store or Cesium updates. The HUD
  derives source count, delivery mode, and aggregate freshness from received provenance.
  The required App and layer-panel follow-ups from ADR 0040 were resolved: both files are
  below 500 lines, filter controls are extracted, and the touched palette uses semantic CSS
  custom properties. Playwright passed 1/1 and the inspected badge artifact rendered
  `9 SOURCES`, `CACHED + SEED`, and `STALE` for the intentionally old seed observations.
- Evidence passed: forced uncached affected lint/typecheck/test/build; root Biome on 220
  files; 353 unit tests; ADG on 52 documents, 391 paths, and 19 module-qualified symbols;
  11 ADG tests; architecture drift; generated provider-registry parity; bundle budgets;
  `git diff --check`; provider seed network-denial coverage; and synchronized plan checks.
  OpenSky 10k replay measured 0.13 ms p95 under the forced matrix (50 ms budget), server
  load measured 17.41 ms p95 (300 ms budget), and Cesium ingestion measured 5.85 ms p95
  (16.6 ms budget). Production build completed 10/10 tasks; app entry was 89.19 KiB gzip
  and total bundle footprint was 1,225.63 KiB gzip within existing budgets.
- Final offline status was `STASIS_INACTIVE` with the documented non-authoritative offline
  snapshot caveat, seed mode, and registry truth of 10/12 active providers, 10/12 active
  feeds, and 9/12 active layers. No governance state was resumed, deleted, or rewritten.
- Branch: `codex/brief-5.2.1`; implementation commit `39b790e`. GitHub CLI remains
  unavailable, so open PR inspection and PR creation were not possible. Only synchronized
  plan-state/handoff edits remained after that implementation commit.
- Next task: **5.2.2 Complete cables**. Its exact review-only 4-Pillar brief is in §10;
  task 5.2.2 is blocked pending developer authorization and has not been started.
- Recommended new-chat instruction: `Resume PLAN.md at NEXT_TASK 5.2.2. Authorize the embedded 4-Pillar brief exactly; do not advance into later tasks.`

### Task 5.2.2 completion checkpoint — 2026-08-30

- The developer authorized the exact task 5.2.2 4-Pillar brief. Work stayed on the
  dedicated `codex/brief-5.2.2` branch and made no live provider call, production mutation,
  satellite change, economic change, or broad DATA_SOURCES generator change.
- Contracts now bound cable catalogs, landing points, routes, segments, coordinates, and
  server-owned pack manifests, including required provenance, catalog-wide limits,
  referential integrity, exact HTTPS host/path, byte/timeout limits, and mandatory SHA-256.
  The checked-in MIT procedural fixture contains six explicitly synthetic landing points,
  three routes, and five route segments; it is never labeled TeleGeography or live data.
- ADR 0036 records the current licensing boundary: GEV bundles no TeleGeography geometry
  and exposes no public download default. An operator-licensed pack can be configured only
  through a server-owned manifest; callers provide a pack ID, not a URL, path, hash, or
  consent boolean. Failed fetch, digest, provenance, or catalog validation leaves the last
  valid seed catalog and registry mode active.
- The server exposes a bounded cached cable read and an authenticated-human activation
  route through the shared audit/approval/budget/STASIS executor. Activation uses
  pinned-fetch, validates before atomic swap, invalidates the old cache, and updates dynamic
  registry/health truth. `GEV_CABLES_ENABLED=0` stops both seed and pack reads before
  dispatch and reports the provider degraded.
- Cesium owns cable-route and landing-point entities through the rAF queue using the
  DESIGN.md submarine-infrastructure tokens. The web store, poller, HUD toggle/count,
  provenance badges, and debug bus consume validated responses. Playwright passed 1/1;
  the final screenshot was visually inspected with the telemetry/chart layout intact, while
  debug/HUD assertions proved all 10 implemented layers populated, including 11 cable entities.
- Evidence passed: root lint on 227 files; full typecheck (17/17 tasks); 370 unit tests;
  canonical server load and Cesium performance suites; production build (10/10 tasks);
  ADG on 53 documents, 395 paths, and 18 module-qualified symbols; 11 ADG tests;
  architectural drift inventory; generated provider-registry parity; bundle budgets;
  `git diff --check`; deterministic cable seed/network-denial coverage; and synchronized
  plan checks. Server load measured 17.68 ms p95 (300 ms budget), general 1,060-entity
  Cesium ingestion measured 7.35 ms p95, and the dedicated 1,000-segment cable benchmark
  measured 8.75 ms p95 (both under 16.6 ms). The app entry measured 88.57 KiB gzip and
  total bundle footprint 1,227.13 KiB gzip within existing budgets.
- Final local status reported `STASIS_INACTIVE` with the required non-authoritative offline
  snapshot caveat, seed mode, 11/12 active providers, 11/12 active feeds, 10/12 active
  layers, 11 healthy feeds, and one unavailable feed. No governance state was resumed,
  deleted, or rewritten.
- Branch: `codex/brief-5.2.2`; implementation commit `5ec9d46`. GitHub CLI remains
  unavailable, so open PR inspection and PR creation were not possible. Only synchronized
  plan-state/handoff edits remained after that implementation commit.
- Next task: **5.2.3 Complete satellites** is blocked on human resolution of OQ-7. Its
  exact decision-blocked 4-Pillar brief is in §10; no satellite implementation is
  authorized or started.
- Recommended new-chat instruction: `Resume PLAN.md at NEXT_TASK 5.2.3. Resolve OQ-7, then authorize the embedded 4-Pillar brief exactly; do not advance into later tasks.`

### Helioclock review and layer-access planning checkpoint — 2026-09-04

- The developer authorized the exact documentation-only 4-Pillar brief for the Helioclock
  review amendment. No provider, contract, server, Cesium, or web implementation changed;
  no account was created, credential collected, terms accepted, live source called, or
  production state mutated.
- The public Helioclock product/manual/news corpus was reviewed as discovery input, then the
  recorded access paths were checked against first-party provider documentation. Public
  accessibility was not treated as commercial, redistribution, or production approval.
- §4.5 now defines independent implementation, credential, terms, configuration, policy,
  and runtime gates plus deterministic unlock/relock behavior. §4.6 records the dated
  current/proposed/candidate layer inventory and authoritative onboarding links without
  claiming executable registry state or legal approval.
- §8.1 and new §8.3 add the operational-source candidates, progressive disclosure, semantic
  feed health, named Scene wallboards, AOI scopes, audited alert priority/deduplication,
  evidence disagreement, solar terminator, and Layer Access UX. Phase 5.3 sequences the
  source ADR, initial layers, measured imagery spike, and read-only access surface; Phase 7.4
  reserves tenant-scoped secure credential and terms administration.
- Tasks 9.4, 13.4, and 14.3 now require visible prediction/observation disagreement, bounded
  alert escalation/acknowledgement semantics, and Scene-contract wallboard pause/resume.
  `docs/DESIGN.md` specifies the Settings → Layer Access content and secure setup flow,
  gray-but-discoverable toggles, explicit empty/lock states, relocking, and accessibility.
- Baseline and post-edit ADG passed. The canonical provider-registry generator rebuilt
  contracts/providers and produced no registry artifact drift. `git diff --check` and
  byte-identical PLAN.md/MASTER_PLAN_V3.md verification passed. The repository has no
  `docs:providers:check` command; the canonical `pnpm docs:providers` generator was used.
- The executable registry remains version 2 with 12 entries and unchanged active counts;
  future task 5.3.1 must add accepted candidates as `planned`. NEXT_TASK remains decision-
  blocked task 5.2.3, and this planning amendment authorizes no implementation task.
- Branch: `codex/helioclock-layer-access-plan`. GitHub CLI authentication was unavailable
  at session start, so open PR inspection and PR creation were not possible.

### OQ-7 satellite-source decision checkpoint — 2026-09-04

- The developer approved OQ-7 Option A: CelesTrak standard GP data requested as JSON with
  OMM field names, a synthetic seed fixture, one shared two-hour cache, server-owned
  allowlisted groups, a 1,000-record ceiling, derived visualization only, mandatory
  provenance, and the GEV platform administrator as kill-switch owner.
- Accepted ADR 0034 records the fixed CelesTrak GP path, no-key credential state, source and
  redistribution evidence, attribution, seed/live environment boundary, 7,200-second fresh
  TTL, 86,400-second maximum stale retention, rate/budget behavior, production licensing
  lock, prohibited raw-catalog distribution, and safety-of-flight exclusions.
- Production remains visibly `TERMS_APPROVAL_REQUIRED` until written commercial-use
  confirmation or an audited formal decision by the designated licensing owner. Resolving
  OQ-7 selects the technical source and locked production policy; it does not itself unlock
  production or record the later §4.5 terms approval.
- `docs/data-sources/satellites.md` and the ADR index now reflect the accepted decision.
  No provider, contract, core, server, Cesium, web, fixture, dependency, or executable
  registry implementation changed, and no CelesTrak or Space-Track data was requested.
- Documentation baseline and post-edit evidence passed: ADG checked 54 documents, 403 paths,
  and 18 module-qualified references with zero errors; all 11 ADG tests passed; synchronized
  plan verification and `git diff --check` passed.
- NEXT_TASK remains **5.2.3 Complete satellites** with status `READY`. Its exact decision-ready
  4-Pillar brief is in §10 and still requires explicit developer authorization before code
  changes or any separately authorized live-source validation.

### Task 5.2.3 completion checkpoint — 2026-09-04

- The developer authorized the exact task 5.2.3 4-Pillar brief under approved OQ-7 Option A.
  Work remained local/seed; no CelesTrak, Space-Track, or other live source was contacted,
  no credential or terms acceptance was recorded, and no production state was mutated.
- Versioned contracts now bound GP/OMM-derived catalogs, orbital elements, propagated states,
  1,000-object batches, required DataProvenance, synthetic identity, and mandatory not-live/
  not-for-navigation/conjunction/collision language. `satellite.js` 7.1.0 is isolated on the
  server-only core propagation subpath; fixed Vallado OMM vectors verify SGP4 position and
  velocity at epoch and +360 minutes, with tested UTC/Julian/WGS84 conversion and stale or
  invalid non-synthetic rejection. Valid catalogs now omit only individual unusable SGP4
  states, expose input/omission accounting, and still fail closed when no state is usable.
- The CelesTrak adapter fixes the standard GP JSON path, accepts only server-owned STATIONS,
  WEATHER, GPS-OPS, and GEO groups, validates before use, de-duplicates and caps at 1,000,
  caches source elements for 7,200 seconds with an 86,400-second last-valid stale limit and
  separates the successful-cache window from a 60-second transient-failure retry backoff,
  retains a two-hour hold for terminal source-policy responses, and uses pinned-fetch only
  after both live-access and licensing gates.
  The checked-in fixture contains four GEV-only synthetic records and opens zero sockets.
- Production remains fail-closed: `GEV_SATELLITES_ENABLED=0` is the platform-administrator
  kill switch, and live mode remains `TERMS_APPROVAL_REQUIRED` until both explicit live access
  and written commercial-use confirmation/formal licensing-owner acceptance are configured.
  The UI turns that state into a grayed, unchecked, non-clickable satellite control with an
  explicit lock reason and rechecks the server-local gate without requiring a page reload.
  CelesTrak requires no API key; the registry-derived all-layer setup, key, terms, and relock
  panel remains correctly reserved for task 5.3.5.
- The server returns derived positions only and never exposes a raw catalogue endpoint. The
  derived route is limited to 60 requests per client per minute without caching its SimClock-
  dependent response body. The web store, polling boundary, Cesium rAF controller, HUD count,
  Orbital Lavender toggle, telemetry filter, live-refreshing selection card, provenance, and
  safety labels all use validated contracts.
  Architectural gates were resolved by splitting enlarged composition/presenter/filter files;
  there are now zero source files above 500 lines, and touched HUD colors use semantic tokens.
- Evidence passed: root lint on 240 files; full monorepo typecheck; 397 unit tests; server load
  p95 14.11 ms under 300 ms; 1,060-entity Cesium ingestion p95 8.73 ms and dedicated 1,000-
  satellite ingestion p95 4.12 ms under 16.6 ms; production build 10/10; bundle budgets;
  ADG on 54 documents, 415 paths, and 18 module-qualified symbols; 11 ADG tests;
  architecture drift; generated registry parity; and `git diff --check`. The app entry is
  91.50 KiB gzip and the complete bundle 1,230.81 KiB gzip, both within accepted budgets.
- Playwright passed 2/2. Visual inspection confirmed the populated four-row orbital-estimate
  table and HUD/filter treatment in the captured globe screenshot (`globe-task-5.2.3-satellites.png`),
  plus the disabled terms state in `satellite-terms-lock.png`; automation also
  verified the details card's prohibited-use warning and recovery to an enabled-but-unchecked
  control after the server-side gate opens.
- Final local status reported `STASIS_INACTIVE` with the required non-authoritative offline
  snapshot caveat, seed mode, 12/12 active providers, 12/12 active feeds, 11/12 active layers,
  and 12 healthy feeds. No governance state was resumed, deleted, or rewritten.
- Branch: `codex/task-5.2.3-satellites`; implementation commit `9420b58`; review-hardening
  corrections and synchronized completion evidence remain in the working tree. GitHub CLI
  authentication remained unavailable, so open PR inspection and PR creation were not possible.
- Next task: **5.2.4 Generate DATA_SOURCES entries/counts from the registry and label
  implementation/mode accurately.** Its exact ready-to-authorize 4-Pillar brief is in §10;
  task 5.2.4 has not been authorized or started.
- Recommended new-chat instruction: `Resume PLAN.md at NEXT_TASK 5.2.4. Authorize the embedded
  4-Pillar brief exactly; do not advance into later tasks.`

### Task 5.2.4 and Phase 5.2 exit checkpoint — 2026-09-05

- The developer authorized the exact embedded task 5.2.4 4-Pillar brief. Work remained an
  offline deterministic registry/documentation projection: no provider, credential, terms,
  account, live-source, production, UI, identity/tenancy, or economic operation was performed.
- `DATA_SOURCES.md` and `docs/generated/provider-registry.md` now preserve authored policy
  outside explicit provider-registry markers while one `pnpm docs:providers` command replaces
  both generated sections. The projections contain separate provider, feed, and layer tables
  with registered/active counts, implementation, requested/runtime mode, health, freshness,
  source, license/terms, attribution, and source-document links.
- Active summaries now require an implemented entry on a healthy provider in seed or live
  runtime mode. Planned, incomplete, disabled/degraded, download-pack, and unavailable entries
  remain registered but do not increase active counts. Seed output remains 12/12 active providers,
  12/12 active feeds, and 11/12 active layers; tests also cover disabled, download-pack, and
  production-locked live projections.
- The generator validates one ordered marker pair per document, plans all replacements before
  writing, preserves line endings and authored surroundings, and has a read-only `--check` mode
  that reports every stale artifact without partially writing. Tests prove stale detection,
  marker failure atomicity, zero registry-generation fetches, no wall-clock access, and no
  environment-secret interpolation. CI now runs ADG tests and generated-document parity.
- Evidence passed: root Biome checked 242 files; forced affected lint/typecheck/test/build
  completed 40/40 tasks; provider tests passed 41/41; documentation/marker tests passed 14/14;
  ADG checked 54 documents, 424 paths, and 18 module-qualified symbols; architecture drift,
  generated-document parity, bundle budgets, and `git diff --check` passed. The canonical
  `pnpm gev test` passed 399 unit tests, server load p95 15.88 ms under 300 ms, 1,060-entity
  Cesium p95 7.03 ms, 1,000-cable p95 6.90 ms, and 1,000-satellite p95 4.87 ms under 16.6 ms.
  Canonical Playwright QA rebuilt successfully and passed both Phase 5.2 smoke tests in 1.4
  minutes. The app entry remained 91.50 KiB gzip and total bundle footprint 1,230.81 KiB gzip.
- Phase 5.2 exit is supported by the current contract/provider provenance suite, zero-network
  seed tests, cable and satellite server/Cesium tests, performance gates, and the two browser
  smoke scenarios. Final local status reported Phase 5.3, `STASIS_INACTIVE`, seed mode, 12/12
  active providers, 12/12 active feeds, and 11/12 active layers; it remains a non-authoritative
  offline snapshot, and no governance state was resumed, deleted, or rewritten.
- Branch: `codex/task-5.2.4-registry-docs`. All changes for Task 5.2.4 committed and
  pushed to origin for PR creation. GitHub CLI was unauthenticated, so PR title and
  description are provided for PR creation via the repository web interface.
- Next task: **5.3.1 Accept a source-and-access ADR**. Its exact ready-to-authorize 4-Pillar
  brief is in §10; task 5.3.1 has not been authorized or started.
- Recommended new-chat instruction: `Resume PLAN.md at NEXT_TASK 5.3.1. Authorize the embedded
  4-Pillar brief exactly; do not advance into later tasks.`

### Task 5.3.1 completion checkpoint — 2026-09-05

- The developer authorized the exact embedded task 5.3.1 4-Pillar brief. Work remained
  documentation and executable registry planning only: no provider data endpoint was called,
  no account or credential was created, no terms were accepted, and no server/store/Cesium/web,
  production, identity/tenancy, or economic behavior was changed.
- ADR 0045 records the 2026-09-05 first-party re-verification of all 23 §4.6 entries.
  Deterministic solar context, NWS active alerts, AWC METAR/TAF/SIGMET, NHC/CPHC GIS
  advisories, NOAA CO-OPS coastal conditions, NWS time-enabled MRMS radar, and GOES-R GLM
  L2 LCFA are ranked and accepted as planned entries. Volcano, AirNow, SWPC, and NASA
  Blue/Black Marble remain deferred outside executable registry truth with the missing
  product/permission decisions recorded.
- Complete typed source-access metadata fixes each accepted product, endpoint/format, coverage,
  time semantics, credential validation, approval owner, terms/attribution links, permitted
  environments after gates, refresh/cache/stale/rate/budget policy, payload/record/concurrency
  limits, kill switch, and fallback. Seven source records mirror those boundaries. The two
  generated registry documents are deterministic projections and their authored sections remain
  untouched.
- Registered truth is now 19 providers, 22 feeds, and 19 layers. Active seed truth remains
  exactly 12 providers, 12 feeds, and 11 layers; all seven providers and ten feeds introduced
  by this task resolve to planned/unavailable in seed and representative live projections.
  Focused tests prove those counts, complete bounds, unique kill switches, documentation paths,
  zero registry fetches, and zero wall-clock reads.
- Evidence passed: root Biome checked 244 files; forced affected lint/typecheck/test/build
  completed 40/40 tasks; 400 unit tests passed, including provider 42/42 and the registry ripple
  in CLI/operator-tool consumers; documentation/marker tests passed 14/14; generated-document
  check mode was clean; ADG checked 62 documents, 470 paths, and 18 module-qualified symbols;
  architecture drift reported zero oversized files; and staged plus working-tree diff checks
  passed. The first sandboxed affected run encountered only local worker-process spawn EPERM;
  the approved rerun outside that restriction completed all gates.
- Final local status reported Phase 5.3, STASIS_INACTIVE, the required non-authoritative
  offline snapshot caveat, seed mode, 12/19 active providers, 12/22 active feeds, 11/19 active
  layers, 12 healthy feeds, and 10 unavailable planned feeds. No governance state was resumed,
  deleted, or rewritten.
- Branch: codex/task-5.3.1; implementation commit 96586a3. GitHub CLI remained unauthenticated,
  so PR inspection and creation
  through the CLI were unavailable.
- Next task: **5.3.2 Add deterministic solar context, NWS alerts, and AWC aviation weather.**
  Its exact ready-to-authorize 4-Pillar brief is in §10; task 5.3.2 has not been authorized or
  started.
- Recommended new-chat instruction: Resume PLAN.md at NEXT_TASK 5.3.2. Authorize the embedded
  4-Pillar brief exactly; do not advance into later tasks.


### Task 5.3.2 completion checkpoint — 2026-09-06

- The developer authorized the exact embedded task 5.3.2 4-Pillar brief. The implementation
  remained inside solar context, NWS active alerts, and AWC METAR/TAF/SIGMET scope; no NHC,
  CO-OPS, imagery-spike, Layer Access, identity/tenancy, economic, live-provider, terms,
  credential, or production operation was performed.
- Versioned contracts, pure SimClock solar calculations, four lawful synthetic fixtures, bounded
  NWS/AWC adapters, fixed authenticated and STASIS-protected server routes, shared cache/rate/budget
  controls, registry-backed provenance/health, Svelte stores/HUD, and cesium-kit controllers now
  form one provider→store→UI/Cesium path. ADR 0046 records the rendering boundary and accepted
  architecture inventory. NWS CAP times and AWC observation/issue/validity remain distinct;
  expired products disappear and stale NWS data becomes unavailable after five minutes.
- Seed truth is now 15/19 active providers, 17/22 active feeds, and 14/19 active layers. Solar
  refresh is SimClock-driven at no more than 1 Hz through the rAF queue; NWS and AWC enforce ADR
  0045 record, byte, host, path, timeout, concurrency, freshness, and source-validity bounds.
  Seed/test/CI network-denial tests and explicit locked-live tests prove zero provider sockets
  without all required gates. Production live activation remains fail-closed pending the separate
  owner terms records.
- Evidence passed: root Biome checked 262 files; strict typecheck completed 17/17 tasks; 422 unit
  tests passed across 16 Turbo tasks, including providers 47/47 and server 109/109; documentation
  tests passed 14/14; generated registry parity was clean; ADG checked 63 documents, 480 paths,
  and 18 module-qualified symbols; architecture drift reported zero oversized files; production
  build, bundle budgets, staged/working-tree diff checks, and synchronized-plan checks passed.
- Performance evidence passed: 100 concurrent server requests measured 15.41 ms p95 under the
  300 ms budget; maximum NWS 500-record and combined AWC 1,200-record parser replays measured
  17.92 ms and 19.28 ms p95 under 50 ms; existing 1,060-entity, 1,000-cable, and 1,000-satellite
  ingestion measured 6.08 ms, 5.86 ms, and 4.09 ms p95; the new 1,700-entity operational batch
  measured 11.07 ms p95 under 16.6 ms.
- Canonical Playwright smoke passed all three scenarios. A focused visual-state rerun also passed;
  manually inspected screenshots prove the populated operational HUD plus empty, stale,
  unavailable, and recovered states. The app entry is 95.29 KiB gzip and total bundle footprint
  is 1,235.08 KiB gzip, within the existing budgets.
- The supplied independent review was validated and its approval verdict holds. Its terrain-clamped
  polygon-outline note is informational because fills remain visible; antimeridian rejection is
  the documented split-AOI policy; and the pre-existing CLI shell-spawn deprecation is a bounded,
  out-of-scope hygiene follow-up. Cross-checking also hardened AWC SIGMET `rawAirSigmet`
  compatibility and corrected the locked-live test's exact AWC environment guard.
- Final local status reported Phase 5.3, `STASIS_INACTIVE`, seed mode, 15/19 active providers,
  17/22 active feeds, 14/19 active layers, 17 healthy feeds, and five unavailable planned feeds.
  This remains the required non-authoritative offline snapshot; no governance state was resumed,
  deleted, or rewritten.
- Branch: `codex/task-5.3.2`; implementation commit `430b5a4`; the implementation and
  synchronized completion evidence were pushed to origin. GitHub CLI authentication remained
  unavailable, so open-PR inspection and PR creation through the CLI were not possible.
- Next task: **5.3.3 Add NHC tropical-cyclone and NOAA CO-OPS coastal layers.** Its exact
  ready-to-authorize 4-Pillar brief is in §10; task 5.3.3 has not been authorized or started.
- Recommended new-chat instruction: `Resume PLAN.md at NEXT_TASK 5.3.3. Authorize the embedded
  4-Pillar brief exactly; do not advance into later tasks.`

### Task 5.3.3 completion checkpoint — 2026-09-06

- The developer authorized the exact embedded task 5.3.3 4-Pillar brief. Work remained inside
  current NHC/CPHC GIS advisories and NOAA CO-OPS coastal conditions. No nowCOAST/GLM spike,
  Layer Access, terms/credential administration, production operation, or live provider call was
  performed; the two new fixtures are self-authored synthetic seed records.
- Versioned contracts and bounded adapters now preserve NHC basin, advisory, issue, observation,
  forecast-valid, track, cone, and watch/warning distinctions plus CO-OPS station, datum, units,
  requested/station time zone, metadata retrieval, quality, and observation/prediction identity.
  Missing or suppressed coastal measurements remain explicitly unavailable and never become zero.
- Both fixed authenticated routes use shared cost, cache, rate, budget, STASIS, provenance, health,
  and kill-switch boundaries. NHC accepts only three fixed indexes and same-origin GIS assets;
  passive XML and in-memory KMZ handling reject unsafe paths, nested/encrypted/multi-disk/ZIP64
  archives, metadata ambiguity, and expansion beyond 32 entries/20 MiB. CO-OPS accepts only fixed
  metadata/data roots and products with the 100-station, 10,000-record, 240-request/hour, and
  four-request concurrency ceilings.
- Registry truth is now 17/19 providers, 20/22 feeds, and 16/19 layers active. NHC and CO-OPS have
  registry-derived 300-second and 360-second freshness; observations, predictions, advisories,
  retrieval, and cache times remain separate. Live activation remains fail-closed behind explicit
  access, terms, and public-identifier gates.
- Evidence passed: root Biome checked 271 files; strict typecheck completed 17/17 tasks; 431 unit
  tests passed, including providers 52/52 and server 109/109; documentation tests passed 14/14;
  ADG checked 64 documents, 485 paths, and 18 module-qualified symbols; generated registry parity,
  architecture drift with zero oversized files, production build, bundle budgets, and diff checks
  passed. The app entry is 99.12 KiB gzip and total bundle footprint is 1,239.02 KiB gzip.
- Final clean aggregate performance evidence passed: 100 concurrent server requests measured 13.89 ms
  p95 under 300 ms; NHC 256-item and CO-OPS 100-station/10,000-record parser replays measured
  4.89 ms and 35.73 ms p95 under 50 ms; the combined 2,056-entity operational snapshot measured
  7.54 ms p95 under the 16.6 ms Cesium ingestion budget.
- Canonical Playwright passed all three scenarios in 3.0 minutes. Manually inspected screenshots
  prove track/cone/watch-warning rendering; advisory, observation, prediction, datum, units, and
  time-zone inspection; explicit `NOT REPORTED` currents; and populated, empty, stale,
  unavailable, expired, and recovered states with NOAA attribution and safety disclaimers.
- ADR 0047 records the ordinary-entity rendering boundary, 27 direct public `cesium` imports and
  zero direct `@cesium/engine` imports, final measurements, and exclusion of the 2026-09-02 Cesium
  vector-tiles/3D Tiles technology preview. That preview requires its own scale, hosting, license,
  offline/seed, cost, and migration evidence before adoption.
- Final local status reported Phase 5.3, `STASIS_INACTIVE`, seed mode, 17/19 active providers,
  20/22 active feeds, 16/19 active layers, 20 healthy feeds, and two unavailable planned feeds.
  This remains the required non-authoritative offline snapshot; no governance state was resumed,
  deleted, or rewritten.
- Branch: `codex/task-5.3.3`; implementation commit `2a3da30`; the implementation and
  synchronized completion evidence were pushed to origin. GitHub CLI authentication remained
  unavailable, so open-PR inspection and PR creation through the CLI were not possible.
- Next task: **5.3.4 Run a bounded nowCOAST/GOES GLM spike.** Its exact ready-to-authorize
  4-Pillar brief is in §10; task 5.3.4 has not been authorized or started.
- Recommended new-chat instruction: `Resume PLAN.md at NEXT_TASK 5.3.4. Authorize the embedded
  4-Pillar brief exactly; do not advance into later tasks.`


### Task 5.3.4 completion checkpoint — 2026-09-06

- The developer authorized the exact embedded task 5.3.4 4-Pillar brief. Work remained inside
  the fixed NWS MRMS ImageServer and GOES-18/19 `GLM-L2-LCFA` bucket roots, one normalized
  radar AOI/slice, two listings, and 30 immutable granules. No production activation, terms or
  credential action, product adapter/route/store/controller/HUD, new dependency, or fixture
  payload was added.
- Current first-party evidence was rechecked before sampling. NWS still exposes the selected
  time-enabled ImageServer, while the live `timeInfo` extent measured 120.6 minutes rather than
  the advertised four hours; ADR 0045, registry metadata, generated docs, and the source record
  now require current service metadata. NCEI/AWS/OSPO/PUG evidence still establishes the
  20-second non-classic NetCDF4/HDF5 GLM product and operational GOES-18 West/GOES-19 East roots.
- The named `bounded-official-sample-v1` trial ran against authoritative shared-SQLite
  governance revision 31 with STASIS inactive, seed product runtime, and USD 9.9837 remaining.
  All external reads used the fixed-host/path `pinnedFetch` boundary, complete public-IP
  validation, pinned TLS, 15-second timeout, byte ceilings, no redirects, and maximum source
  concurrency two. No sampled source payload was persisted.
- nowCOAST used two sequential requests and returned one 4,144-byte, 1,024 × 1,024 PNG32 export.
  Metadata/export fetch p50 was 2,599.431 ms and p95/max was 7,274.241 ms; peak measured export
  deltas were 0 bytes heap and 16,384 bytes RSS, and in-memory replay made zero upstream requests.
  Full browser decode, multi-slice playback, real Cesium ingestion/update, and steady-frame gates
  remained unmeasurable, so the candidate remains `planned`/`unavailable`.
- GOES used two listings plus 30 granule requests at observed concurrency two. Payload was
  10,766,774 bytes (10.268 MiB), with 218,715–529,118-byte objects. Listing p50/p95 was
  125.760/140.195 ms; granule fetch p50/p95/max was 219.447/255.056/255.815 ms; peak per-fetch
  deltas were 2,170,736 bytes heap and 4,792,320 bytes RSS; immutable replay made zero upstream
  requests. All signatures were HDF5, but no accepted decoder exists, leaving normalized flash,
  decode, playback, and Cesium gates unmeasurable. This candidate also remains
  `planned`/`unavailable`.
- ADR 0048 accepts the measured rejection. Registry active counts remain 17/19 providers, 20/22
  feeds, and 16/19 layers; the two planned feeds stay unavailable. The versioned harness is
  bounded and fail-closed, the evidence file stores measurements and object keys only, and focused
  documentation tests prevent either rejection or ceiling from drifting.
- Evidence passed: root Biome checked 273 files; strict typecheck completed 17/17 tasks; 431 unit
  tests passed, including providers 52/52 and server 109/109; documentation tests passed 16/16;
  ADG checked 65 documents, 492 paths, and 18 module-qualified symbols; generated registry parity,
  architecture drift with zero oversized files, production build, bundle budgets, and diff checks
  passed. Server load measured 14.06 ms p95; provider parsers stayed below 50 ms p95; combined
  2,056-entity Cesium ingestion measured 7.18 ms p95 under 16.6 ms. App entry was 99.30 KiB gzip
  and total bundle footprint was 1,239.21 KiB gzip.
- Canonical Playwright passed all three condition-wait scenarios in 3.1 minutes. No task-specific
  rendering screenshot was required because the acceptance gate rejected both candidates before
  any product UI or Cesium implementation.
- Final local status reported Phase 5.3, `STASIS_INACTIVE`, seed mode, 17/19 active providers,
  20/22 active feeds, 16/19 active layers, and two unavailable planned feeds. This remains the
  required non-authoritative offline snapshot; no governance state was resumed, deleted, or
  rewritten.
- Branch: `codex/task-5.3.4`; implementation commit `fa74dcc`; the implementation and
  synchronized completion evidence were pushed to origin. GitHub CLI authentication remained
  unavailable, so open-PR inspection and PR creation through the CLI were not possible.
- Next task: **5.3.5 Add the registry-derived Layer Access read model and Settings panel.** Its
  exact ready-to-authorize 4-Pillar brief is in §10; task 5.3.5 has not been authorized or started.
- Recommended new-chat instruction: `Resume PLAN.md at NEXT_TASK 5.3.5. Authorize the embedded
  4-Pillar brief exactly; do not advance into later tasks.`

### Task 5.3.5 and Phase 5.3 exit checkpoint — 2026-09-06

- The developer authorized the exact embedded task 5.3.5 4-Pillar brief. Work remained inside
  the typed registry, pure read projection, authenticated read route, Settings panel, exact locked
  satellite navigation, generated documentation, and verification scope. No provider call,
  credential or terms write, credential validation/storage, account action, production activation,
  identity/tenancy, new transport, or economic work occurred.
- Every one of the 19 registry providers now carries typed static Layer Access metadata for its
  domain, products, credential requirement, terms/attribution ownership, configuration, operating
  bounds, kill-switch ownership, fallback, and setup guidance. The separate version-1 read model
  combines that sole catalog with a bounded SimClock runtime/authority snapshot, derives stable
  ordering/counts/gates/lock reasons without provider-name branches, and caches only immutable
  registry scaffolding.
- `GET /ops/layer-access` remains under the existing operations-auth boundary, writes audit intent
  before projection and outcome afterward, sets `Cache-Control: no-store`, caps output at 2 MiB,
  and makes zero provider requests. Tokenless seed use returns the non-secret catalog with explicit
  unavailable local status. A fixed non-reversible fingerprint can appear only for an authenticated
  human when server composition supplies an approved local authority; raw secret material has no
  contract or browser field.
- Settings → Layer Access groups, searches, and filters every registered entry and displays the
  independent implementation, credential, terms, configuration, policy, runtime, and effective
  states. Source observation, retrieval, cache origin, success/error, and next-poll times remain
  distinct. Existing locked satellite setup opens the exact CelesTrak entry; Escape/focus trapping,
  focus return, screen-reader labels, empty/error recovery, and background modal isolation passed.
- Final evidence passed: root Biome checked 282 files; strict typecheck completed 17/17 tasks; the
  complete unit gate passed 436 tests across 16 Turbo tasks; focused server auth/redaction/network-
  denial coverage passed 38/38 and focused provider projection coverage passed 2/2. Documentation
  tests passed 16/16; ADG checked 66 documents, 496 paths, and 18 module-qualified symbols;
  generated registry parity, architecture drift with zero oversized files, production build,
  bundle budgets, `git diff --check`, and synchronized-plan checks passed.
- The first parallel unit run hit the existing Windows shared-SQLite process-lock timing failure in
  one governance durability test and its temporary-directory cleanup. The isolated governance
  suite passed 49/49 in 2.91 seconds, including that writer test in 898 ms, and the clean aggregate
  retry passed. No Layer Access code participates in that database-writer path.
- Performance evidence passed: 100 concurrent server requests measured 15.99 ms p95 under 300 ms;
  the 2,000-entry Layer Access projection measured 2.13 ms p95 and search/filter 4.41 ms p95 under
  16.6 ms; the maximum provider parser cases remained below 50 ms; the 1,060-entity, 1,000-cable,
  1,000-satellite, and 2,056-entity operational ingestion cases measured 5.64, 5.69, 3.94, and
  6.81 ms p95 under 16.6 ms.
- Canonical Playwright passed all six condition-wait scenarios in 3.7 minutes. The manually
  inspected `task-5.3.5-layer-access-state-matrix.png` proves healthy, stale, planned, unavailable,
  credential-missing, terms-pending, configuration-missing, policy-disabled, and STASIS states,
  masked-only status, source links, and the final isolated modal layout. The app entry is 105.78
  KiB gzip and the total bundle footprint is 1,247.15 KiB gzip, within existing budgets.
- Phase 5.3 exit is supported by registry discoverability without false activation, explicit stale
  and unavailable health, preserved alert/source-validity/SimClock tests from tasks 5.3.2–5.3.3,
  the measured rejected imagery candidates from task 5.3.4, zero-network seed/read guards, source
  policy records, and the full performance, bundle, browser, documentation, and architecture gates.
- Final local status before plan advancement reported Phase 5.3, `STASIS_INACTIVE`, seed mode,
  17/19 active providers, 20/22 active feeds, and 16/19 active layers. It remained the required
  non-authoritative offline snapshot; no governance state was resumed, deleted, or rewritten.
- Branch: `codex/task-5.3.5`; implementation commit `c03794b`. GitHub CLI authentication remained
  unavailable, so open-PR inspection and PR creation through the CLI were not possible. The
  current server deliberately has no credential/terms status store; production status stays
  fail-closed until the tenant-scoped Phase 7 authority is implemented.
- Next task: **6.1 Write an ADR comparing the official SDK with the existing hand-written server
  and pin the jointly supported stable protocol.** Its exact ready-to-authorize 4-Pillar brief is
  in §10; task 6.1 has not been authorized or started.
- Recommended new-chat instruction: `Resume PLAN.md at NEXT_TASK 6.1. Authorize the embedded
  4-Pillar brief exactly; do not advance into later tasks.`

### Task 6.1 MCP SDK/protocol decision checkpoint — 2026-09-08

- The developer authorized the exact embedded task 6.1 4-Pillar brief. Work remained
  documentation-only: repository and dependency inspection, current primary-source research,
  ADR/index updates, synchronized plan/evidence, and focused verification. No SDK was installed;
  no package manifest, lockfile, runtime source, tool schema/annotation, stdio behavior, provider,
  production, identity/tenancy, or economic path changed, and no provider/production call occurred.
- Official MCP sources established `2026-07-28` as the current stable modern revision. It removes
  the legacy initialize/session, HTTP GET/DELETE, and event-ID replay model in favor of
  per-request metadata, one POST endpoint, request-scoped JSON/SSE, stream-close cancellation,
  optional `server/discover`, and `subscriptions/listen`. PLAN.md §7.1, Phase 6 task wording,
  and the implementation-time reference list now reflect those current semantics.
- The developer-supplied AI-Tadpole-OS repository was inspected at exact revision `f2c5447`.
  Its current MCP client is hand-written stdio and offers only `2024-11-05`; it has no
  Streamable HTTP client or OAuth MCP flow. The developer then directed the future dual-transport
  policy: prefer modern `2026-07-28` HTTP and retain `2024-11-05` stdio as fallback. The
  fallback is fail-closed for auth, scope, STASIS, approval, budget, and other governed denials.
- ADR 0032 accepts incremental official SDK adoption for HTTP and preserves the existing stdio
  leg. It pins the future direct boundary to `@modelcontextprotocol/server@2.0.0` in
  `@gev/ops-mcp` and `@modelcontextprotocol/hono@2.0.0` in `@gev/server`, with
  `@modelcontextprotocol/core@2.0.0` and Zod 4 transitive only. Published unpacked sizes total
  about 11.32 MiB before package-manager overhead and remain server-only; GEV's Zod 3 contracts
  and shared GovernedToolExecutor remain the sole domain truth and execution lifecycle.
- The only proven current joint version is stdio `2024-11-05`; no present joint HTTP version was
  fabricated. OQ-1 is partially resolved but task 6.2 remains `DOC_BLOCKER` until the implementing
  Tadpole HTTP client revision, deployment scheme/Host/Origin allowlist, canonical MCP resource
  URI, issuer/audience/scopes, and cross-repository owner/evidence are supplied.
- Verification passed: ADG checked 67 documents, 513 paths, and 18 module-qualified symbols with
  zero errors; documentation tests passed 16/16; architecture drift reported zero oversized files
  and the existing three bounded follow-ups; `git diff --check` and byte-identical plan checks
  passed. The focused MCP suite's first restricted run could not spawn its local build helper
  (`EPERM`); the authorized rerun passed all 36/36 tests, including stdio, executor parity,
  shared governance, and scene security.
- Final local status remained server-offline and therefore non-authoritative: `STASIS_INACTIVE`,
  seed mode, $10.00/$10.00 remaining, 17/19 providers, 20/22 feeds, and 16/19 layers active. Its
  compiled phase label still reports Phase 5.3 while canonical PLAN state is Phase 6; task 6.1 did
  not change the out-of-scope CLI runtime or infer live/production authority from that snapshot.
- Branch: `codex/task-6.1-mcp-sdk-adr`; decision commit `6d0c1f4`. Next task: **6.2 Add the
  modern MCP HTTP endpoint**, currently blocked on the remaining OQ-1 facts. Its exact conditional
  4-Pillar brief is in §10 and is not authorized.
- Recommended new-chat instruction: `Resume PLAN.md at NEXT_TASK 6.2. First resolve the remaining
  OQ-1 deployment/auth/client-interoperability facts in ADR 0032; then request authorization of the
  embedded 4-Pillar brief. Do not advance into implementation while NEXT_TASK_STATUS=BLOCKED.`

### Task 6.1 AI-Tadpole-OS MCP refresh checkpoint — 2026-09-08

- At the developer's request, authoritative AI-Tadpole-OS `main` was fetched again at exact
  revision `5afe7ed478972d4e27121556ef91d5d242986525` (`Public Release v1.1.462`). This supersedes
  task 6.1's earlier same-day client snapshot at `f2c5447`; no GEV runtime or task 6.2 work began.
- The refreshed Rust client now has one HTTP/stdio facade. Its HTTP leg defaults to modern
  `2026-07-28`, sends the required protocol/method/name headers and namespaced request metadata,
  and accepts JSON or SSE. Its stdio leg probes `server/discover` and falls back to the existing
  `2024-11-05` initialize/initialized handshake, matching the developer-approved direction.
- Source inspection does not yet establish joint conformance. Every HTTP discovery error can
  currently lead to legacy retries; `2024-11-05` initialize is attempted on the same modern URL;
  recognized `-32022` negotiation detail is flattened; an unsupported first advertised version
  can be accepted; and URL-vs-command selection is not automatic HTTP-to-stdio fallback. No
  cross-repository wire/auth/cancellation/failure-mode test was present in the inspected source.
- ADR 0032, §7.1, OQ-1, and the conditional task 6.2 brief now record the implemented candidate
  and the remaining fail-closed corrections, deployment/auth facts, explicit fallback
  configuration, ownership, and interop evidence. Task 6.2 remains blocked and unauthorized.
- Verification passed: ADG checked 67 documents, 513 paths, and 18 module-qualified symbols with
  zero errors; documentation tests passed 16/16; synchronized-plan and `git diff --check` checks
  passed. The first architecture scan correctly detected the temporary external-repository clone;
  after that inspected copy was removed, the canonical scan returned zero oversized files and the
  existing three bounded follow-ups.
- PR 43 conflict resolution merged `origin/main` at `9dace4a`, preserving its task 5.3.5, README,
  and architecture work while retaining the newer task 6.1 decision, Tadpole refresh, and blocked
  task 6.2 checkpoint identically in both plan copies. Post-merge ADG checked 67 documents, 512
  paths, and 18 module-qualified symbols with zero errors; documentation tests passed 16/16;
  architecture drift returned zero oversized files and the existing three bounded follow-ups.

### Task 6.2 OQ-1 policy decision checkpoint — 2026-09-08

- The developer accepted the recommended local-only OQ-1 profile: modern-only
  `http://127.0.0.1:3000/mcp`, exact Host `127.0.0.1:3000`, empty Origin allowlist, default-off
  `GEV_MCP_HTTP_ENABLED`, canonical matching resource/audience, injected non-production issuer,
  direct existing capability-scope mapping, explicit fail-closed HTTP-first/stdio-fallback
  configuration, and role-based cross-repository ownership. ADR 0032 and §9.3 contain the exact
  accepted values and boundaries.
- The developer conditionally authorized the embedded task 6.2 4-Pillar brief once the OQ-1
  documentation gate and required Tadpole client-fix evidence are satisfied. The documentation
  decision is recorded, but no immutable successor commit to Tadpole `5afe7ed` or passing
  mock-server evidence was supplied in this checkpoint. `NEXT_TASK_STATUS` therefore remains
  `BLOCKED`; no SDK dependency, `/mcp` implementation, or runtime configuration change began.
- Documentation work is isolated on branch `codex/task-6.2-oq1-decision`. Verification passed:
  the plan copies are byte-identical; ADG checked 67 documents, 512 paths, and 18 module-qualified
  symbols with zero errors; documentation tests passed 16/16; architecture drift reported zero
  oversized files and the existing three bounded follow-ups; and `git diff --check` passed.
- CI then exposed a fresh-checkout prerequisite defect in the root `test:performance` command:
  the performance scripts ran outside Turbo's dependency graph and could not resolve the
  unbuilt `@gev/contracts` `dist` entry. The root command now performs one targeted Turbo build of
  the server, providers, cesium-kit, and their transitive workspace dependencies before preserving
  the three sequential single-worker benchmarks. A clean-entry check temporarily withheld the
  generated contracts entry file and proved the targeted build restored it before resolution.
  The unrestricted performance rerun passed all 8 tests: server load p95 19.85 ms under 300 ms,
  provider bounds under 50 ms, and Cesium/operational ingestion bounds under 16.6 ms. Root lint
  checked 282 files with no findings and `git diff --check` passed. The first restricted Vitest
  attempt reached the benchmark stage but hit the known local `spawn EPERM` sandbox boundary; it
  was not a product or test failure.

### Task 6.2 Tadpole Port 3000 client-evidence checkpoint — 2026-09-09

- The developer-supplied Tadpole checkout was re-audited at inspectable base
  `f3b53231bd1928b737e65cdbd210907d534246b6`. The formerly recorded
  `5afe7ed478972d4e27121556ef91d5d242986525` object no longer resolves in either configured
  non-shallow history. After that discrepancy and the concrete gaps were reported, the developer
  directed completion of the Port 3000 contract, authorizing an explicit ADR/plan correction to
  the verifiable base rather than a silent substitution.
- Tadpole client-fix `d9b29513f742f6f386ebddbe5174a26c7da8231c`, final verified implementation
  `329d32d6d3940ff4564d94c1797f540065dbc6a0`, and evidence commit
  `2dcde21f537cde6885950c5091078e83a2d1bd3c` are published on
  `DDS-Solutions/TadPole-OS` branch `codex/port-3000-contract`. The implementation is a verified
  descendant of the audited base, and the tracked evidence artifact is named
  `GEV_PORT_3000_EVIDENCE.md` in that repository's documentation directory.
- Exact Tadpole verification passed: Port 3000 conformance 21/21; focused HTTP tests 15/15;
  broader MCP tests 86/86; strict Clippy with warnings denied; Rust formatting; parity guard with
  zero errors; AI-context guard
  1,069/1,069; and HTTP-client graph blast-radius guard. The implementation covers exact
  secret-free configuration, modern discovery, bounded/correlated JSON and SSE, safe cancellation,
  typed fallback, JSON-RPC identity, recursive safe header projection, last-catalog enforcement,
  stable retry operation identity, structured governance results, secret redaction, and no replay.
- ADR 0032, its index, the Port 3000 contract, §7.1, §9.2–§9.3, this four-pillar preamble, and the
  machine-readable checkpoint now record the satisfied gate. The developer's previously
  conditional Task 6.2 authorization is effective; Task 6.2 remains unchecked and the HTTP kill
  switch remains off until the GEV implementation and its own exit evidence are complete.

### Task 6.2 modern MCP HTTP implementation checkpoint — 2026-09-09

- The developer's conditional task 6.2 authorization became effective after the OQ-1
  documentation and Tadpole evidence gates closed. GEV implementation commit `115586a` adds the
  authorized modern-only endpoint without changing the local stdio wire behavior.
- The endpoint is exactly `POST http://127.0.0.1:3000/mcp`, accepts only `2026-07-28`, and is
  absent unless `GEV_MCP_HTTP_ENABLED=1` or a test injects the equivalent option. It uses the
  official SDK with `legacy: 'reject'`, a fresh request-local server adapter, the existing
  registry projection, and the shared GovernedToolExecutor. The HTTP adapter is isolated behind
  `@gev/ops-mcp/http`; the stdio/CLI root does not load it.
- The server boundary enforces the empty Origin allowlist, exact Host `127.0.0.1:3000`, 16 KiB
  aggregate header and 1 MiB streaming body limits, required mirrored headers, exact header/body
  agreement, explicit JSON+SSE Accept support, bounded active responses, request-local
  cancellation, idempotent shutdown, and modern SDK error mapping before domain dispatch. It
  rejects legacy session/replay headers, exposes no `/mcp/sse`, and returns 405 plus `Allow:
  POST` for unsupported methods.
- Task 6.2 accepts only an injected deterministic non-production authority. Production ignores
  that authority and returns 503, so no production or remote tool invocation is possible before
  task 6.3. One governed HTTP call writes exactly one audit intent/outcome pair; schema and
  execution truth remain in the existing registry and executor.
- The lock adds only the approved external direct packages:
  `@modelcontextprotocol/server@2.0.0` in ops-mcp and
  `@modelcontextprotocol/hono@2.0.0` in server. Core 2.0.0 and Zod 4.6.0 are transitive; Zod
  3.25.76 remains GEV contract truth. Installed package files total 13,752,603 bytes (13.12 MiB),
  all declare MIT, the frozen offline lock check passes, and `pnpm audit --prod` reports no known
  vulnerabilities.
- Browser bundle delta is zero: the final build has the same entry/vendor hashes as the recorded
  pre-6.2 baseline, with the app entry at 105.78 KiB gzip and total footprint at 1,247.15 KiB gzip.
  Five fresh-process measurements recorded 956.76 ms median cold start with the route disabled and
  974.56 ms enabled, a 17.80 ms observed construction impact on this Windows benchmark host.
- Verification passes: root lint checks 287 files; full strict typecheck completes 17/17 tasks;
  the full unit gate passes 458 tests across 16 Turbo tasks, including ops-mcp 44/44, server
  126/126, CLI 16/16, and preserved stdio 14/14. The full performance gate passes all nine cases;
  the final focused MCP run serves 100 bounded discovery/list requests at 78.19 ms p95 under
  300 ms with peak active work 10 under cap 16. Production build, bundle budgets, architecture
  drift with zero oversized files, seed zero-network guards, diff/lock/dependency checks, ADG,
  documentation tests, and synchronized-plan checks pass.
- Branch: `codex/task-6.2-oq1-decision`; implementation commit `115586a`. GitHub CLI
  authentication remains unavailable, so PR inspection/creation through that CLI could not be
  completed. Task 6.5 still owns official inspector and live Tadpole-to-GEV HTTP/stdio conformance;
  no joint-live claim is made here.
- Next task: **6.3 Apply scoped authentication, tenant/capability context, shared governance, and
  path confinement to every remotely executable tool.** The recommended exact 4-Pillar brief is
  embedded above and awaits developer authorization. No task 6.3 implementation has started.
- Recommended new-chat instruction: `Resume PLAN.md at NEXT_TASK 6.3. Review and authorize the
  embedded 4-Pillar brief exactly; do not advance into task 6.4.`

### Task 6.3 scoped MCP authorization implementation checkpoint — 2026-09-10

- The developer authorized the embedded Task 6.3 4-Pillar brief exactly. Implementation commit
  `7a46876` replaces Task 6.2's exact-token test authority with a transport-independent injected
  bearer-verifier boundary and a strict, bounded authorization context. No production issuer,
  JWKS/introspection path, remote enablement, Phase 7 tenant persistence, or Task 6.4/6.5 work was
  added.
- The verifier result carries one validated AI principal, bounded service tenant and task
  reference, exact matching audience/resource, recognized unique capability scopes, and a valid
  issued/not-before/expiry window. Authentication runs before body parsing and SDK dispatch;
  query tokens are rejected. Production ignores injected test verifiers and stays fail-closed.
- `OPERATOR_TOOL_REQUIRED_SCOPES` is the registry-owned scope policy. Discovery/list/call use the
  canonical ordered intersection of request scopes and the seven implemented MCP handlers;
  `run_diagnostics` requires both telemetry and audit scope. Missing/invalid credentials return
  standards-based 401 Bearer challenges, insufficient scope returns 403 with the missing scope,
  and neither path writes an audit entry.
- Immutable per-request authority carries principal, tenant, task reference, AI actor, and stable
  operation ID through exactly one shared `GovernedToolExecutor` call. Concurrent distinct
  principal/tenant tests prove separate tool projections and execution identities. Successful
  calls retain one audit intent/outcome and the existing approval, budget, reservation,
  settlement, replay, timeout, and STASIS lifecycle.
- Signed issuer/audience/resource/time/signature tests use the already-installed `jose` only in
  test code. All 16 scene-confinement cases pass over HTTP as well as the preserved direct/stdio
  suites. No dependency or lock entry changed, and the frozen offline install check passes.
- Final verification passes: lint checks 292 files; strict typecheck completes 17/17 tasks; the
  full unit gate passes 482 tests across 16 Turbo tasks, including contracts 66/66, core 63/63,
  ops-mcp 46/46, server 137/137, and stdio 14/14. All nine performance cases pass; 100 signed MCP
  requests measured 83.52 ms p95 with peak active work 10 under cap 16. The production build,
  seed zero-network guards, ADG, documentation/provider-registry tests, architecture drift, bundle
  budgets, dependency inventory, diff, and synchronized-plan checks pass. The web entry retains
  the exact pre-task `index-BuL6GLP-.js` hash at 105.78 KiB gzip and total 1,247.15 KiB gzip: zero
  browser-bundle delta. One earlier contention-heavy run put the existing CO-OPS parser at 56.36
  ms p95; its immediate isolated rerun passed at 42.92 ms and the final clean full gate passed at
  31.97 ms without product changes.
- Final local status is server-offline and therefore non-authoritative: `STASIS_INACTIVE`, seed
  mode, $10.00/$10.00 remaining, 17/19 providers, 20/22 feeds, and 16/19 layers active.
- Branch: `codex/task-6.3-scoped-mcp-auth`; implementation commit `7a46876`. GitHub CLI
  authentication remains unavailable, so open-PR inspection and PR creation through that CLI
  could not be completed.
- PR 45 conflict resolution: fetched `origin/main` at `2e2e4ec` and proved its tree is
  byte-identical to Task 6.3's `1bda950` base. Merge commit `cbc1990` therefore resolves the
  squash-ancestry conflicts while retaining the exact verified Task 6.3 tree at `2c1df99`; no
  unresolved entry, conflict marker, or Task 6.4 change remains.
- Post-merge verification passes lint (292 files), strict typecheck (17/17 tasks), the full
  482-test unit gate, server load (general 40.00 ms p95; 100 signed MCP requests 146.68 ms p95;
  peak active work 10 under cap 16), Cesium performance (all five tests under 16.6 ms p95), the
  provider performance gate, and the production build. The provider gate first measured the
  unchanged CO-OPS parser at 58.77 ms under the full suite and 73.60 ms in isolation while an
  unrelated `rustc` process consumed more than 2 GiB; after that workload cleared, the same
  isolated gate passed at 47.94 ms p95 without repository changes.
- Next task: **6.4 Correct tool annotations/capabilities, preserve validated structured content,
  and emit only truthful notifications.** Its exact ready-to-authorize 4-Pillar brief is embedded
  above and awaits developer authorization. No Task 6.4 implementation has started.
- Recommended new-chat instruction: `Resume PLAN.md at NEXT_TASK 6.4. Review and authorize the
  embedded 4-Pillar brief exactly; do not advance into task 6.5.`

No later task is authorized merely because it appears in this plan.

### Task 6.4 truthful MCP presentation implementation checkpoint — 2026-09-10

- The developer authorized the embedded Task 6.4 4-Pillar brief exactly. Implementation commit
  `9d31ed4` adds `@gev/contracts/mcp-presentation` as a server-only subpath and leaves the root
  contracts export, legacy stdio projection, Task 6.3 auth/scopes, governance lifecycle, provider
  surfaces, UI, and production/remote posture unchanged.
- The presentation policy is exhaustive for all thirteen registry tools. `readOnlyHint` derives
  only from canonical mutation truth; destructive, idempotent, and open-world semantics are
  explicit. `set_flag` is dangerous but non-destructive, while `save_scene` is destructive but
  not dangerous, so approval policy cannot masquerade as destructive behavior.
- Only the seven implemented, request-authorized HTTP handlers receive standard annotations and
  registry-derived input/output schemas. Successful `structuredContent` comes only from the shared
  executor's validated success result, compatibility text parses to the same JSON value, and
  governed execution evidence remains in result `_meta`. Invalid handler output returns
  `OUTPUT_VALIDATION_FAILED` without successful structured content.
- Authenticated request-local MCP servers advertise only `tools` with `listChanged: false`.
  This explicitly overrides the SDK registration helper's otherwise untruthful `true` default.
  Unauthenticated requests still register no tools capability; no notification, subscription,
  prompt, resource, root, sampling, logging, or task feature was added.
- Focused tests pass: contracts 81/81 including the 13-entry policy table, ops-mcp 48/48 including
  exact seven-tool projection/result/notification coverage and preserved stdio 14/14, and server
  137/137 including mounted-route capability/schema/annotation/result evidence. The invalid-output
  case proves fail-closed result validation, while existing scope, concurrency, audit, scene, and
  governance tests remain green.
- Final verification passes lint across 294 files, strict typecheck across 17/17 tasks, the full
  499-test unit gate, all nine performance cases, and the production build. One hundred
  authenticated MCP discovery/list requests measured 60.18 ms p95 with peak active work 10 below
  cap 16. Seed zero-network guards, ADG over 68 documents/514 paths, documentation tests 16/16,
  generated provider parity, architecture drift, bundle budgets, dependency inventory, and
  `git diff --check` pass.
- No dependency or lock entry changed. The installed inventory remains 93 packages across 12
  projects. The web entry remains the exact `index-BuL6GLP-.js` hash at 105.78 KiB gzip and the
  total remains 1,247.15 KiB gzip, proving zero browser-bundle delta.
- An optional `pnpm install --frozen-lockfile --offline` probe stopped before mutation with
  `ERR_PNPM_ABORTED_REMOVE_MODULES_DIR_NO_TTY` because the current non-interactive environment
  requested a module-directory purge. The authoritative manifest/lock diff, installed inventory,
  full build, and all gates show zero dependency change, so no purge was performed.
- Final local status remains server-offline and therefore non-authoritative:
  `STASIS_INACTIVE`, seed mode, $10.00/$10.00 remaining, 17/19 providers, 20/22 feeds, and
  16/19 layers active. No governance state was resumed, deleted, or rewritten.
- Branch: `codex/task-6.4-mcp-presentation`; implementation commit `9d31ed4`. GitHub CLI
  authentication remains unavailable, so open-PR inspection and PR creation through that CLI
  could not be completed.
- Next task: **6.5 Add Phase 6 protocol, security, isolation, replay, failure, and official
  inspector/Tadpole conformance evidence.** Its exact ready-to-authorize 4-Pillar brief is embedded
  above and awaits developer authorization. No Task 6.5 implementation has started.
- Recommended new-chat instruction: `Resume PLAN.md at NEXT_TASK 6.5. Review and authorize the
  embedded 4-Pillar brief exactly; do not advance into Phase 7.`


### Task 6.5 MCP conformance checkpoint — 2026-09-11

- The developer authorized the exact embedded Task 6.5 4-Pillar brief with no Phase 7 work.
  Implementation commit `6f70aca` adds deterministic conformance evidence only: no HTTP adapter,
  shared-executor, tool-catalog, auth/scope, governance, scene, stdio product behavior, provider,
  UI, production, remote, or Phase 7 implementation changed.
- Root dev tooling now exactly pins `@modelcontextprotocol/inspector@2.5.0` and
  `@modelcontextprotocol/conformance@0.2.0-alpha.11`, both MIT. The alpha conformance pin is the
  current line containing the official `2026-07-28` scenarios; the older stable line is
  insufficient. Published unpacked sizes are 4,242,950 and 861,032 bytes. They are declared only
  at the root as dev dependencies; runtime dependency declarations remain unchanged.
- The bounded loopback harness uses an explicit modern Inspector session and deterministic
  test-only bearer. Inspector strict mode discovers all seven authorized tools with zero schema
  errors and one advisory finding. Official `tools-list` and `http-header-validation` scenarios
  pass at `2026-07-28`; a process-level fetch guard proves zero non-loopback/provider fetches.
  The harness intentionally does not claim the frozen everything-server requirements profile,
  which requires diagnostic `test_*` tools and unadvertised prompts/resources/sampling/logging/
  tasks/subscriptions. Child output, runtime, body, and time are bounded; temporary auth/results,
  HTTP servers, and overridden fetch state are cleaned on success or failure.
- New HTTP matrix tests prove stable success replay, approval-denial replay, durable STASIS/
  `BUDGET_DENIED`, and durable ambiguous `IN_DOUBT` behavior with no second handler, approval,
  audit pair, or charge. Existing route/adapter tests retain 401/403, malformed/oversized,
  version/header, path, cancellation/shutdown, stream and principal/tenant isolation, truthful
  capability, and no-notification coverage.
- The exact Tadpole `1.1.462` modern-probe → GEV `-32601` → legacy `2024-11-05` initialize
  transcript is frozen byte-for-byte against implementation
  `329d32d6d3940ff4564d94c1797f540065dbc6a0`, evidence
  `2dcde21f537cde6885950c5091078e83a2d1bd3c`, and six immutable source blobs. A clean archive of
  that implementation commit independently passed the offline Port 3000 suite 21/21, with 787
  unrelated tests filtered out; the newer dirty Tadpole working tree supplied no evidence.
- Final verification passes root lint across 297 files; strict typecheck across 17/17 tasks;
  the canonical 504-test unit gate; all nine performance cases; and the 10/10 production build.
  The first highly parallel unit attempt caused two unchanged five-second governance process
  tests to time out under contention; both passed in isolation in 3.77 seconds, and the canonical
  rerun then passed all 16/16 test tasks. MCP load measured 66.87 ms p95 for 100 requests with
  peak active work 10, below the 300 ms and 16 limits.
- ADG passes over 68 documents, 515 paths, and 18 module-qualified symbols; documentation tests
  pass 17/17; provider-registry parity, architecture drift, bundle budgets, dependency/license
  inventory, and `git diff --check` pass. The web asset hashes remain unchanged; the app entry is
  105.78 KiB gzip and total bundle footprint is 1,247.15 KiB gzip, proving zero browser delta.
- Handoff initially exposed that ADG skipped integer-numbered phase-exit checkboxes and therefore
  selected Phase 7 prematurely. Follow-up commit `fe5cae0` now maps `N exit` to checkpoint
  `N_EXIT`; its regression test keeps the mandatory Phase 6 exit review ahead of every Phase 7 task.
- Final local status remains server-offline and therefore non-authoritative:
  `STASIS_INACTIVE`, seed mode, $10.00/$10.00 remaining, 17/19 providers, 20/22 feeds, and
  16/19 layers active. No governance state was resumed, deleted, or rewritten.
- PR #47 uses branch `codex/task-6.5-mcp-conformance`; implementation commits `6f70aca` and
  `fe5cae0`. Its first push inherited the unsquashed Task 6.4 branch history while `main` contained
  squash commit `2571628`, so GitHub reported conflicts in the shared plan/ADR files. The branch
  was rebuilt by replaying only the three Task 6.5 commits directly onto that current `main`;
  GitHub CLI authentication remains unavailable, but the Git remote accepts authenticated pushes.
- Next task: **Phase 6 exit certification**. Its exact review-only 4-Pillar brief is embedded
  above and awaits developer authorization. The exit gate remains unchecked, and no Phase 7
  task has been started or authorized.
- Recommended new-chat instruction: `Resume PLAN.md at NEXT_TASK 6_EXIT. Review and authorize
  the embedded Phase 6 exit 4-Pillar brief exactly; do not advance into Phase 7.`

### Task 6.6 voice lifecycle and HUD hardening checkpoint — 2026-09-11

- The developer authorized the exact embedded Task 6.6 brief. Implementation commit 09f8eaa
  makes Realtime connect wait for transport readiness and session configuration, rejects
  pre-ready sends, applies a deterministic 10-second timeout, bounds provider frames and tool
  arguments, and separates response completion from persistent transport status. No server
  route, provider, MCP, dependency, live OpenAI, production, or Phase 7 behavior changed.
- The voice store aborts superseded token requests, closes pending adapters, rejects stale
  callbacks, validates token responses and bounded operator input, caps retained provider text
  at 64 KiB, keeps STASIS fail-closed, and observes all async failures. Commands remain in the
  draft until delivery succeeds; the animation-frame AudioContext/rune loop was removed.
- The HUD has complete status/icon behavior, explicit orb actions, bounded tool previews,
  keyboard/IME labels and focus handling, semantic tokens, reduced-motion support, pointer
  pass-through, responsive upward layout, and reader-respecting transcript follow behavior.
  Rendered 360x640 and 1366x768 screenshots were inspected and remain fully in-frame.
- Seven fake-WebSocket tests cover readiness, timeout, error, completion, close, and bounds;
  barge-in remains below 100 ms. All four seed-only voice Playwright cases pass twice. The full
  16-task unit matrix passes on rerun, all nine performance cases pass, and isolated smoke is
  2/2 green after one non-reproduced SwiftShader context loss during the complete matrix.
- Root lint checks 299 files; strict typecheck is 17/17; docs tests are 17/17; ADG checks 68
  documents, 516 paths, and 18 module-qualified symbols. Architecture drift, diff checks,
  production build, and bundle budgets pass. The measured web-entry delta is 1,914 bytes gzip
  (108,032 to 109,946), below the 2 KiB limit.
- Final local status is server-offline and non-authoritative: STASIS_INACTIVE, seed mode,
  $10.00/$10.00 remaining, 17/19 providers, 20/22 feeds, and 16/19 layers active.
- Concurrent local review edits remain unstaged in VoiceControlOrb.svelte, agentAdapters.ts,
  voiceMachine.ts, and phase3.test.ts. They were preserved but are not Task 6.6 commit evidence;
  the state-machine source is outside the exact authorized file list.
- Next task is the review-only Phase 6 exit certification. Its embedded 4-Pillar brief awaits
  developer authorization. No Phase 7 task has started or been authorized.

### Phase 6 exit certification DOC_BLOCKER / LOGIC_BLOCKER checkpoint — 2026-09-13

- The developer authorized the exact embedded review-only Phase 6 exit brief. Certification ran
  in an isolated `codex/phase-6-exit` worktree at reviewed Task 6.6 evidence commit `7a2716d`, so
  concurrent unstaged voice and Layer Access edits in the primary worktree remained untouched and
  supplied no evidence.
- Startup evidence passed plan-copy equality and reported the expected non-authoritative offline
  snapshot: `STASIS_INACTIVE`, seed mode, $10.00/$10.00 remaining, 17/19 providers, 20/22 feeds,
  and 16/19 layers active. GitHub CLI authentication remains unavailable, so open-PR inspection
  could not be completed through that tool.
- Reproduced evidence passed root lint across 299 files, uncached strict typecheck across 17/17
  tasks, and the uncached 16/16-task unit matrix with 511 tests. The unit matrix includes contracts
  81/81, core 70/70, ops-mcp 53/53, server 137/137, preserved stdio 14/14, the byte-exact pinned
  Tadpole transcript, principal/tenant/stream isolation, stable replay, denial replay, durable
  STASIS/`BUDGET_DENIED`, durable `IN_DOUBT`, and the one governed audit/approval/budget lifecycle.
  A first restricted unit launch was unable to spawn esbuild (`EPERM`); the authorized unrestricted
  rerun is the passing evidence. Lockfile-pinned installation changed no manifest or lockfile.
- The canonical performance command passed the general 100-request server benchmark at 36.79 ms
  p95 and the 100-request MCP benchmark at 170.53 ms p95 with peak active work 10, below the 300 ms
  and 16 limits. It then failed the provider parser gate: NWS 45.83 ms, AWC 53.09 ms, NHC 9.70 ms,
  and CO-OPS 83.39 ms p95 against the 50 ms ceiling. Two genuine isolated single-worker reruns
  also failed: first NWS/AWC/NHC/CO-OPS 33.83/42.44/8.32/60.82 ms, then
  43.76/51.31/10.45/85.61 ms p95. The independently measured 2,000-entry Layer Access projection
  and filter remained below 16.6 ms in all three runs.
- `DOC_BLOCKER` with three-attempt `LOGIC_BLOCKER` evidence: the required full performance claim
  is not reproducible on this host. The Phase 6 exit stays unchecked; the remaining Cesium/full
  build, official loopback, documentation, registry, architecture, bundle, license, and final diff
  gates were not represented as a completed certification after the mandatory command stopped.
- Bounded resolution options: (1) rerun the unchanged isolated gate on a quiescent or CI benchmark
  host while preserving the 50 ms thresholds; (2) authorize a focused AWC/CO-OPS profiling and
  optimization task with contract/property regression coverage; or (3) authorize an ADR 0025
  methodology amendment only after controlled multi-host measurements justify a different stable
  benchmark, never from these failures alone.
- `NEXT_TASK` remains `6_EXIT` with status `BLOCKED`. No Phase 7 or telemetry-table implementation
  is authorized by this partial review. Recommended resume instruction: `Resume PLAN.md at blocked
  NEXT_TASK 6_EXIT; select one recorded performance-blocker option and do not enter Phase 7.`

### Phase 6 exit parser-performance recovery checkpoint — 2026-09-13

- The developer authorized the exact blocked-NEXT_TASK option 2 brief. Bounded V8 profiling of
  the unchanged accepted workloads measured AWC at 28.69 ms p95 and CO-OPS at 38.67 ms p95; an
  in-process CO-OPS profile measured 31.33 ms p95. Samples were concentrated in required Zod
  validation and ordinary normalization, so no equivalent safe product-code optimization was
  identified or made.
- Two fresh single-worker provider gates passed without retries, trimming, or input changes: AWC
  measured 21.11/20.13 ms p95 and CO-OPS 33.06/35.42 ms p95. The full canonical performance gate
  then passed with server 14.62 ms p95, authenticated MCP 61.84 ms p95 with peak active work 10,
  AWC 20.83 ms p95, CO-OPS 34.17 ms p95, Cesium multi-layer ingestion 5.91 ms p95, and combined
  operational ingestion 6.83 ms p95. The 50 ms parser, 300 ms MCP, active-work 16, and 16.6 ms
  frame ceilings remain unchanged.
- The uncached 10/10 production build, official Inspector 2.5.0 and Conformance
  0.2.0-alpha.11 gates, 10/10 Playwright suite, ADG over 68 documents/516 paths/18 symbols,
  documentation tests 17/17, generated registry parity, architecture drift, and bundle budgets
  pass. Rendered operational-awareness and voice screenshots at 360x640 and 1366x768 were
  inspected and remained in-frame. The web entry is 107.45 KiB gzip and total bundle footprint is
  1,249.33 KiB gzip; this recovery changes no browser asset, dependency, manifest, or lockfile.
- `pnpm list -r --depth 0` reports 95 packages across 12 projects. Because `pnpm licenses list`
  could not reconstruct a missing local Biome store-index record even after a frozen-lockfile
  cache refresh, an independent read-only scan of 433 unique installed package manifests verified
  every package declares a license: 367 MIT, 18 ISC, 17 Apache-2.0, 12 MPL-2.0, 9 MIT OR
  Apache-2.0, 5 BSD-3-Clause, and one each under (MIT AND Zlib), (MIT OR CC0-1.0),
  (MPL-2.0 OR Apache-2.0), 0BSD, and BSD-2-Clause.
- Final status remains server-offline and non-authoritative: `STASIS_INACTIVE`, seed mode,
  $10.00/$10.00 remaining, 17/19 providers, 20/22 feeds, and 16/19 layers active. The isolated
  worktree preserves the primary worktree's unstaged voice and Layer Access edits. GitHub CLI
  authentication remains unavailable, so open-PR inspection and PR creation were not claimed.
- The user-authorized telemetry hardening is now recorded as task 6.7 before the final Phase 6
  exit checkpoint. `NEXT_TASK=6.7`, status is `READY`, and no telemetry implementation or Phase 7
  work is included in this recovery checkpoint.

### Task 6.7 telemetry hardening checkpoint — 2026-09-13

- The developer authorized the exact embedded Task 6.7 brief. Implementation commit `3662f7f`
  updates only the two telemetry components, focused Playwright coverage, and the existing
  virtualization design/ADR records. The isolated `codex/task-6.7-telemetry-hardening` worktree
  preserved every unstaged voice and Layer Access edit in the primary worktree.
- Manual fixed-36px-row virtualization remains the measured fit. Six rows of overscan and direct
  slice rendering avoid wrapper allocation while selection and keyed identity retain `kind + id`.
  Reopen, channel, and search changes reset to the first result; a real browser condition-wait
  across the next seed flight refresh proves passive item updates preserve the reading position.
- Rows are native buttons with entity-specific accessible names and verified Enter/Space
  operation. Search, clear, close, and channel filters expose explicit names and pressed state;
  close returns focus to the table toggle. Pointer selection/fly-to behavior and store ownership
  remain unchanged.
- Fresh dedicated Chromium measurement at 1366x768 rendered 10,036 entities with at most 20 of
  the allowed 21 DOM rows and 8.60 ms p95 scroll render/layout work, below the 16.6 ms frame
  budget. The performance case runs alone through
  `playwright.telemetry-performance.config.ts`, consistent with ADR 0025's isolated wall-clock
  methodology.
- Browser verification passes the full ordinary Playwright matrix 12/12 in 6.4 minutes and the
  final focused telemetry rerun 2/2 in 1.5 minutes. Inspected 1366x768 and 360x640 screenshots
  retain the full desktop columns and the in-frame compact mobile controls/four-column layout.
  The focused cases also prove bounded row counts, filter/search/reopen resets, passive-refresh
  stability, `kind + id` selection, accessible names, and keyboard/focus behavior.
- Final gates pass: lint checks 302 files; uncached strict typecheck is 17/17; the full unit matrix
  is 16/16 tasks and 511 tests; the uncached production build is 10/10; ADG checks 68 documents,
  516 paths, and 18 symbols; documentation tests are 17/17; generated provider parity,
  architecture drift, `git diff --check`, and bundle budgets pass. The two pre-existing
  `VoiceControlOrb.svelte` binding warnings remain preserved and were not edited.
- The recovery baseline was 1,249.33 KiB gzip and the final bundle is 1,249.72 KiB gzip, a
  0.39 KiB increase below the 2 KiB limit. The app entry is 107.64 KiB gzip and total CSS is
  9.56 KiB gzip. No dependency manifest or lockfile entry changed.
- Task 6.7 changes no MCP, governance, provider, store, Cesium, production, remote, live-service,
  or Phase 7 implementation. The Phase 6 exit nevertheless remains unchecked until its
  review-only gate certifies this exact post-6.7 tree; earlier exit recovery evidence is retained
  but is not silently promoted across a later product-code commit.
- Final status is server-offline and therefore non-authoritative: `STASIS_INACTIVE`, seed mode,
  $10.00/$10.00 remaining, 17/19 providers, 20/22 feeds, and 16/19 layers active. GitHub CLI
  authentication remains unavailable, so open-PR inspection and PR creation were not claimed.
- Next task: **Phase 6 exit certification** against implementation commit `3662f7f`. Its embedded
  review-only 4-Pillar brief requires renewed developer authorization for the exact post-6.7 tree;
  no Phase 7 implementation has started or been authorized.

### Phase 6 exit cancellation DOC_BLOCKER checkpoint — 2026-09-13

- The developer authorized the exit review and bundle-baseline documentation correction.
  Discovery found the later clean Task 6.7 handoff, so certification used its exact committed
  tree `737ccb7` in `codex/phase-6-certification-20260913`. The primary worktree and the
  Task 6.7 worktree remain untouched. The four primary unstaged files are
  LayerAccessEntryDetail.svelte, VoiceControlOrb.svelte, voice.svelte.ts, and agentAdapters.ts.
- At review time, fetched `origin/main` was `732c0f3`; the
  MCP/server/contracts/governance/shared-executor paths were byte-identical to that merged tree.
  The developer later authorized publication, and GitHub PR #48 squash-merged the certification
  tree, including Tasks 6.6 and 6.7, as `eae54fe` on 2026-09-14.
- Reproduced checks pass: root lint (302 files), uncached typecheck (17/17 tasks), uncached
  unit suite (16/16 tasks, 511 tests), and canonical performance (9/9). General/MCP load
  measured 19.64/71.97 ms p95; peak MCP active work was 10. Maximum NWS/AWC/NHC/CO-OPS
  parsers measured 17.88/25.47/4.59/32.80 ms p95 under 50 ms. All Layer Access and Cesium
  cases remained below 16.6 ms. Both immutable Tadpole commits resolve and all six pinned
  source blobs match. Full details and the reproducible probe are in
  [the cancellation review](docs/reviews/phase-6-exit-cancellation-2026-09-13.md).
- A deterministic actual-router/SDK/executor probe pauses set_flag at approval, cancels
  its SSE stream, then releases approval. The route reports zero active requests, yet the
  flag changes from true to false and the ledger settles successfully with one audit pair.
  The adapter omits cancellation from execution context; the executor has no signal or
  pre-dispatch cancellation check. Existing cancellation tests exercise tools/list streams,
  so their passing results do not establish cancellation of pending mutations.
- DOC_BLOCKER: the required cancellation and bounded-cleanup claims cannot be certified.
  No product correction is included. The full production build, official loopback rerun,
  Playwright, and fresh bundle/license certification remain incomplete for this review;
  earlier runs are retained as historical evidence, not promoted to a completed exit.
- The authorized documentation correction separates Task 6.5's zero MCP browser delta,
  Task 6.6's 1,914-byte gzip web-entry increase, and Task 6.7's 0.39 KiB total increase.
  PLAN §7 and the ADR index now describe the existing default-off HTTP implementation.
  No product code, dependency, manifest, lockfile, or browser asset changed in this review.
- Handoff verification passes ADG (69 documents, 526 paths, 18 symbols), documentation tests
  (17/17), generated provider-registry parity, architectural drift, and diff
  checks. ADG's required IN PROGRESS phase label is retained while NEXT_TASK_STATUS carries
  BLOCKED; synchronized plan copies and the cancellation evidence remain the resume source.
- Final CLI status after its targeted build reports the non-authoritative offline snapshot:
  STASIS_INACTIVE, seed mode, $10.00/$10.00 remaining, 17/19 providers, 20/22 feeds,
  16/19 layers active, 20 healthy feeds, and two unavailable. No existing governance state
  was resumed, deleted, or rewritten; the probe used isolated test governance.
- Certification documentation was committed locally as `765b8a6`. Automatic approval review
  initially rejected publishing `codex/phase-6-certification-20260913` because the proposed push
  included earlier local voice/telemetry history and authorization for that destination/payload
  had not yet been established. The developer subsequently authorized publication; PR #48 was
  posted and merged as `eae54fe`.
- NEXT_TASK remained 6_EXIT with status BLOCKED after that review. The developer authorized the
  exact cancellation-repair brief on 2026-09-14. Repair and renewed certification remain bounded
  to Phase 6; no Phase 7 work has been started or authorized.

### Phase 6 cancellation repair implementation checkpoint — 2026-09-14

- The repair branch `codex/phase-6-cancellation-repair` starts from merged `origin/main` commit
  `eae54fe`, preserving the four unrelated primary-worktree edits. Product/test implementation
  commit `76f14f3` changes only the shared executor cancellation boundary, the MCP HTTP adapter and
  route accounting, and focused regression coverage. No dependency, lockfile, browser source,
  provider, remote enablement, production authority, or Phase 7 code changed.
- The official SDK request signal now reaches `ToolExecutionContext`. Cancellation before handler
  dispatch stores terminal `REQUEST_CANCELLED`, refunds the reservation with zero settled cost,
  writes one audit outcome, and ignores late approval. Cancellation after handler dispatch stores
  `OPERATION_IN_DOUBT`, retains the reservation, never redispatches on replay, and waits for the
  underlying handler promise before the executor reports that work stopped.
- Each HTTP exchange lease observes its executor promise and seals work registration before the
  response leaves the adapter. Response cancellation and shutdown abort request-local work but
  retain the active slot until tracked execution settles. Tests prove one cancelled request does
  not abort another, repeated abandoned responses cannot bypass the active-work cap, and shutdown
  waits for dispatched work before completing.
- Affected lint and strict typecheck pass. Uncached affected suites pass core 72/72, ops-mcp 54/54,
  and server 140/140. The nine performance cases pass: general/MCP load is 15.29/64.77 ms p95 with
  peak MCP active work 10 under cap 16; parser maxima are 17.50/22.47/5.39/33.68 ms p95; Layer
  Access projection/filter is 2.70/3.91 ms p95; multi-layer/cable/satellite/operational Cesium
  ingestion is 6.72/5.25/3.73/7.50 ms p95, all below 16.6 ms.
- Final pre-PR gates pass: root lint (304 files), uncached typecheck, uncached unit suites (16/16
  tasks, 517 tests), production build, deterministic bundle budgets, ADG (69 documents, 526 paths,
  18 symbol references), documentation tests (17/17), provider-document generation, architectural
  drift, official MCP Inspector/conformance for the advertised tools-only surface with zero provider
  fetches, and Playwright (12/12).
- ADR 0032, ADR 0043, RUNBOOK.md, and the cancellation review record now describe the durable
  pre-/post-dispatch boundary and correct the historical publication record for merged PR #48.
  PLAN.md and MASTER_PLAN_V3.md remain synchronized.
- NEXT_TASK remains 6_EXIT with status BLOCKED until this repair is reviewed and merged and the
  exact merged tree passes renewed Phase 6 exit certification. The exit checkbox remains
  unchecked; no Phase 7 implementation is authorized.

### Phase 6 exit certification completion checkpoint — 2026-09-14

- The developer authorized a review-only certification of clean tree
  `2991ece40d9a95831563246cc5c616e61dcd3c64`. An authenticated remote check subsequently proved
  that its source branch had already been pushed and PR #51 squash-merged its byte-identical tree
  as `2589176` at 2026-09-14T20:16:55Z; `git diff 2991ece origin/main` is empty. The unpushed
  certification branch `codex/phase-6-exit-certification-head2991ece` was therefore replayed onto
  current `origin/main` without a content conflict. The certified tree contains squash-merged
  cancellation repair `3b1a929`; certification changes only ADR/review evidence, synchronized plan
  state, and the ADG-required CLI/README/SECURITY phase labels. Rebased certification evidence and
  state are committed as `02f78d9`.
- Startup plan copies were byte-identical and the worktree was clean. `pnpm gev status` reported
  the expected non-authoritative offline snapshot: `STASIS_INACTIVE`, seed mode, $10.00/$10.00
  remaining, 17/19 providers, 20/22 feeds, 16/19 layers active, and two unavailable feeds. No
  governance state was resumed, deleted, or rewritten. The initial restricted `gh pr list` attempt
  failed at the configured local proxy; the later authenticated remote query confirmed merged PR
  #51 and no certification branch or PR on GitHub before this handoff.
- Focused pre-edit regression passed core 72/72, ops-mcp 54/54, and server 140/140, including the
  repaired pre-/post-dispatch cancellation boundary. Root lint passed across 304 files with 11
  non-blocking warnings already present on the reviewed tree. Uncached strict typecheck passed
  17/17 tasks; the uncached unit matrix passed 16/16 tasks and 517 tests.
- The canonical nine-case performance gate passed. General/MCP 100-request load measured
  14.55/82.29 ms p95 with MCP peak active work 10, below 300 ms and cap 16. NWS/AWC/NHC/CO-OPS
  measured 13.50/15.39/5.80/25.92 ms p95, below 50 ms. Layer Access projection/filter measured
  3.67/5.55 ms p95. Multi-layer/cable/satellite/operational Cesium ingestion measured
  7.70/5.43/3.48/8.53 ms p95, all below 16.6 ms.
- The uncached production build passed 10/10 tasks. MCP Inspector 2.5.0 reported seven tools and
  zero schema errors; Conformance 0.2.0-alpha.11 passed applicable `tools-list` and
  `http-header-validation` scenarios for `2026-07-28`, with zero non-loopback/provider fetches.
  Both immutable Tadpole commits and all six pinned source blobs resolve; the literal modern-probe
  to legacy-stdio transcript remains byte- and behavior-compatible.
- Playwright passed 12/12 in 6.0 minutes. The generated operational globe, telemetry desktop,
  telemetry 360x640, and voice desktop/mobile artifacts were inspected and remained readable and
  in-frame. ADG passed over 69 documents, 526 paths, and 18 module-qualified symbols;
  documentation tests passed 17/17; generated provider-registry parity, architecture drift, bundle
  budgets, `git diff --check`, and synchronized-plan checks passed.
- The deterministic bundle report measured app entry 125.92 KiB gzip, total CSS 9.26 KiB gzip,
  and total footprint 1,239.16 KiB gzip, all within existing budgets. `pnpm list -r --depth 0`
  reports 95 packages across 12 projects. `pnpm licenses list` could not read a missing local Biome
  store-index record; the documented read-only fallback audited 419 unique installed package
  manifests and found a declared license on every package. No install, manifest, or lockfile
  mutation supplied evidence.
- A bare `pnpm turbo` baseline launch could not resolve the present local Turbo executable, and a
  restricted Vitest launch then hit the known Windows `spawn EPERM` sandbox boundary. The exact
  installed Turbo 2.10.12 entry point and authorized unrestricted workers ran the same uncached
  tasks successfully; neither launcher failure is represented as a product failure.
- Phase 6 exit is complete. `CURRENT_PHASE=7`, `NEXT_TASK=7.1`, and status remains `BLOCKED` until
  the developer supplies the OQ-4 identity/tenant/role/retention/export/deletion decisions and
  authorizes the exact embedded 4-Pillar brief. HTTP MCP remains default-off; no production,
  remote, provider, economic, or Phase 7 implementation has begun. The rebuilt final CLI status
  projects Phase 7 and repeats the non-authoritative offline `STASIS_INACTIVE` snapshot.
- Certification PR #52 targets `main` from
  `codex/phase-6-exit-certification-head2991ece`. GitHub reports the branch mergeable with exactly
  the eight expected evidence/phase-projection files; required build and lint/typecheck/unit jobs
  were pending at handoff and remain subject to human review before merge.

### Task 7.1 Exit Evidence — Authenticated principal/tenant/role context and resource ownership

- **Scope & Authorization:** The developer authorized the exact Task 7.1 four-pillar brief. OQ-4 was resolved in accepted [ADR 0031](./docs/adr/0031-authentication-identity-tenancy-route-policy.md) with the Auth0 Organizations profile (`https://dds-solutions-gev.us.auth0.com/`, REST resource `https://dds-solutions-gev.us.auth0.com/api/gev`, MCP resource `https://dds-solutions-gev.us.auth0.com/api/gev/mcp`, algorithm RS256, 300-second maximum access-token lifetime). Production identity verification fails closed until an approved verifier is injected at composition; local `GEV_OPS_TOKEN` remains a non-production compatibility credential.
- **Contract & Boundary Enforcement:** Created `packages/contracts/src/identity.ts` with strict Zod contracts: `PrincipalIdSchema`, `TenantIdSchema`, `IdentityRoleSchema` (closed role set: `viewer`, `operator`, `tenant_admin`, `platform_admin`, `ai_copilot`), `AuthenticatedIdentityContextSchema`, and `authorizeTenantResource()`. Injected resource-server verification was added to `apps/server/src/middleware/opsAuth.ts` and `apps/server/src/index.ts`, enforcing tenant resource ownership, closed role permissions, and request-local context isolation across all `/ops/*` routes. Governed MCP scene operations (`load_scene`, `save_scene`) and audit inspection (`tail_logs`) enforce tenant path confinement (`resolveSceneRoot`) and task ownership checks.
- **Test Coverage:**
  - Table-driven REST route authorization matrix in `apps/server/test/opsAuthRoutes.test.ts` verified every `/ops/*` route against all five roles and unauthenticated callers.
  - Injected bearer verification, token lifetime/window, and fast-check tenant ownership property tests in `apps/server/test/opsAuth.test.ts` and `packages/contracts/test/identity.test.ts`.
  - MCP cross-tenant isolation and tenant-confined scene root tests in `apps/server/test/mcpAuthorization.test.ts` and `packages/ops-mcp/test/sceneSecurity.test.ts`.
- **Quality Gates:**
  - Unit & Performance: `pnpm test` passed 16/16 packages; high-concurrency load (100 requests) p95 < 300ms, operational parsers p95 < 50ms, Cesium ingestion p95 < 16.6ms.
  - Strict Typecheck: `pnpm turbo run typecheck --force` passed 17/17 tasks uncached.
  - Lint: `pnpm lint` passed Biome check across 309 files (0 errors, 11 existing warnings).
  - Architecture & Docs: `pnpm architecture:check` passed with 0 large files (>500 lines without ADR); `pnpm docs:check` (ADG) passed across 70 doc files, 527 paths, 18 symbols; `pnpm docs:test` passed 17/17.
  - MCP Conformance: `pnpm test:mcp:official` passed MCP Inspector 2.5.0 (7 tools, 0 schema errors) and Conformance 0.2.0-alpha.11 (`tools-list`, `http-header-validation`).
  - Bundle & Budgets: `pnpm check:budgets` passed (total JS gzip 1230.65 KB <= 3600 KB budget, CSS gzip 9.26 KB <= 50 KB budget); `pnpm docs:providers:check` passed.
  - Playwright Smoke: `pnpm --filter @gev/e2e test:e2e smoke.spec.ts` passed 2/2 in 2.2m.
  - Git hygiene: `git diff --check` reported zero whitespace or formatting errors.
- **Plan Advancement:** Task 7.1 is marked complete (`[x]`). `CURRENT_PHASE=7`, `NEXT_TASK=7.2`, `NEXT_TASK_STATUS=READY`. A ready-to-authorize 4-Pillar brief for Task 7.2 is provided.

### Task 7.2 Exit Evidence — Multi-tenant quota, rate limit, cache partitioning, and kill-switch policy

- **Scope & Authorization:** The developer authorized the exact Task 7.2 four-pillar brief. Accepted [ADR 0050](./docs/adr/0050-tenant-quota-rate-cache-killswitch-policy.md) establishes the architectural policy for per-tenant rate limits, tenant-partitioned in-memory caching (`tenantCaches`), durable per-tenant budget allocations, and immediate cache invalidation on kill-switch activation or provider flag toggle.
- **Contract & Schema Enhancements:**
  - Added `TenantQuotaAllocationSchema`, `TenantBudgetStatusSchema`, and `TenantRateLimitPolicySchema` in `packages/contracts/src/identity.ts`.
  - Added SQLite governance migration 5 (`governance_tenant_budgets`) in `packages/governance/src/governanceDb.ts` to persist per-tenant cap, spent, warn threshold, STASIS status, trip reason, and human resume audit metadata.
- **Durable Ledger & Isolation:**
  - Extended `packages/governance/src/budgetLedgerStore.ts` and `packages/governance/src/budgetLedger.ts` with tenant budget tracking, ensuring concurrent tenant reservations and settlements do not produce negative balances or ledger drift.
  - Implemented tenant budget checking and human STASIS resume in `packages/governance/src/budgetGovernor.ts`.
- **Server Middleware & Security Boundary:**
  - Enhanced `apps/server/src/middleware/costGovernor.ts` with per-tenant rate limiting (`rateLimiter.checkLimit(rateLimitKey)` where `rateLimitKey = 'tenant:' + tenantId`), per-tenant cache partitioning (`tenantCaches: Map<string, Map<string, CacheEntry>>`), and cached response precomputation on insertion to ensure < 10ms cache hits.
  - Added `apps/server/src/middleware/costGovernorSettlement.ts` to manage billable reservation settlement, in-doubt marking, and replay while keeping file sizes strictly under 500 lines (Standing Rule 5).
  - Wired provider kill-switch and flag toggle to immediately purge tenant caches in `apps/server/src/index.ts`.
  - Modularized ops resume and status endpoints into `apps/server/src/routes/opsResume.ts`.
- **Verification & Test Coverage:**
  - Integration suite `apps/server/test/tenantCostGovernor.test.ts` (6 tests) verified:
    1. Tenant A rate limit burst (429) does not degrade or block Tenant B (200).
    2. Tenant A quota exhaustion (429 BUDGET_DENIED) does not degrade or block Tenant B.
    3. Unauthenticated requests to quota-consuming endpoints fail closed with 401.
    4. Kill-switch immediately invalidates cache and returns 503 fail-closed.
    5. Cache hits return in < 10ms with correct X-GEV-Cache headers.
    6. Flag toggle immediately invalidates cache across tenants.
  - Property suite `packages/governance/test/tenantBudgetGovernor.test.ts` (3 tests) verified that concurrent tenant spends settle idempotently with zero negative remaining balances and zero ledger drift.
  - Full suite passed: 24 test files (203 tests) in `@gev/server`, 8 test files (54 tests) in `@gev/governance`.
  - Architectural drift check (`pnpm architecture:check`) passed with 0 large files (>500 lines) and zero unclassified drift.
  - ADG check (`pnpm docs:check`) passed across 71 doc files, 547 paths, 18 module symbols; `pnpm docs:test` passed 17/17.
  - Monorepo turbo build, typecheck, and tests passed 29/29 tasks.
- **Plan Advancement:** Task 7.2 is marked complete (`[x]`). `CURRENT_PHASE=7`, `NEXT_TASK=7.3`, `NEXT_TASK_STATUS=READY`. A ready-to-authorize 4-Pillar brief for Task 7.3 is provided.

### Task 7.3 Exit Evidence — Lazy /#/intelligence view and Cesium bundle decoupling

- **Scope & Authorization:** The developer authorized the exact Task 7.3 four-pillar brief. Accepted [ADR 0051](./docs/adr/0051-lazy-intelligence-route-and-cesium-bundle-decoupling.md) establishes the architectural design for hash-based route splitting (`App.svelte`), dynamic route imports (`GlobeRoute.svelte` vs `IntelligenceRoute.svelte`), strict isolation of `@cesium/engine` and `node_modules/cesium` into `vendor-cesium` without leaking shared `@gev/core` modules, and deterministic bundle budget validation.
- **Bundle Decoupling & Budgets:**
  - Evaluated and verified via `scripts/check-bundle-budgets.mjs`:
    - Entry JS (`index-*.js`): 1.97 KB gzip (budget: 150 KB, reduced by >98% from baseline 126.84 KB).
    - Lazy Intelligence Route JS chunk (`IntelligenceRoute-*.js`): 2.86 KB gzip (budget: 25 KB).
    - Lazy Intelligence Route CSS chunk (`IntelligenceRoute-*.css`): 1.63 KB gzip.
    - Total Intelligence Route delta: 4.49 KB gzip (well within the 15 KB ceiling).
    - Globe Route JS chunk (`GlobeRoute-*.js`): 106.08 KB gzip (budget: 150 KB).
    - Total JS gzip footprint: 1236.20 KB (budget: <= 3600 KB).
  - All chunks pass deterministic CI budget checks (`node scripts/check-bundle-budgets.mjs`).
- **Surface Implementation & Design Tokens:**
  - Implemented `apps/web/src/routes/intelligence/IntelligenceRoute.svelte` strictly compliant with `docs/DESIGN.md` design tokens: void surface (`#030712`), panel glass (`rgba(15, 23, 42, 0.85)`), cyan accents (`#38bdf8`), monospace metrics, and `PLANNED` status badges for Economic R0–R3 (Phases 8–11).
  - Added runtime telemetry banner demonstrating clean zero-Cesium decoupling (`Cesium Engine: DECOUPLED / UNLOADED`, `Memory Footprint: MINIMAL`, `WebGL Context: ZERO CONTEXTS`).
  - Added responsive HUD layout support in `apps/web/src/components/HudHeader.svelte` with `@media (max-width: 720px)` and ensured `:global(html, body)` and `.globe-layout` prevent horizontal page scroll offsets at 360x640 mobile viewports.
- **Verification & Test Coverage:**
  - Added `e2e/intelligenceRoute.spec.ts` (2 tests) verifying:
    1. Direct navigation to `/#/intelligence` downloads zero Cesium assets or worker scripts, does not create or import `vendor-cesium`, and leaves `window.__gev` undefined.
    2. Seamless round-trip navigation from `/#/intelligence` to Tactical Globe (`#/`) dynamically loads Cesium, initializes `window.__gev`, and returns back cleanly.
  - Hardened `e2e/telemetryTable.spec.ts` (2 tests) with `expect.poll` and mobile viewport containment validation at 360x640.
  - Complete Playwright e2e suite passed: 14/14 tests across `intelligenceRoute.spec.ts`, `layerAccess.spec.ts`, `operationalStates.spec.ts`, `smoke.spec.ts`, `telemetryTable.spec.ts`, and `voiceControl.spec.ts` in 5.5m.
  - Monorepo turbo build, typecheck, and test passed 37/37 tasks.
  - ADG check passed (`pnpm docs:check`: 72 doc files, 577 paths, 24 module symbols) and `pnpm docs:test` passed 17/17.
  - `pnpm gev status` verified clean SEED MODE / STASIS_INACTIVE status.
- **Plan Advancement:** Task 7.3 is marked complete (`[x]`). `CURRENT_PHASE=7`, `NEXT_TASK=7.4`, `NEXT_TASK_STATUS=READY`. A ready-to-authorize 4-Pillar brief for Task 7.4 is provided.
- Recommended new-chat instruction: `Resume PLAN.md at NEXT_TASK 7.4. Authorize the embedded 4-Pillar brief exactly; do not advance into later tasks.`

### Task 7.4 Exit Evidence — Tenant-Scoped Layer Access Administration

- **Scope & Authorization:** Developer authorized the exact Task 7.4 four-pillar brief. In scope: tenant-scoped credential submission (API keys and tokens only; provider passwords strictly forbidden), masked status, bounded credential validation (<= 5s), rotation/revocation/deletion, versioned terms acceptance evidence, approval ownership (tenant_admin/platform_admin, human only, AI forbidden), and deterministic access relocking through the shared audit/approval/budget/STASIS path.
- **Contract & Boundary Definitions (`@gev/contracts`):**
  - Added `packages/contracts/src/layerAccessAdmin.ts` with strict schemas:
    - `TenantLayerCredentialSubmissionSchema` (forbids passwords, allows only `api_key` and `token`),
    - `TenantLayerCredentialRevocationSchema`,
    - `TenantLayerCredentialValidationSchema`,
    - `TenantLayerTermsAcceptanceSchema` (enforcing valid HTTPS URL in `reviewed_url`, non-empty `version_digest`, `approved_use`, and `approved_environments`).
  - Exported through `packages/contracts/src/index.ts`. All 95 contract unit tests pass green.
- **Governance & Crypto Layer (`@gev/governance`):**
  - Added Migration 6 in `packages/governance/src/governanceDb.ts` creating `governance_tenant_layer_credentials` and `governance_tenant_layer_terms` tables with foreign key constraints, revision tracking, and indexing.
  - Implemented `packages/governance/src/layerAccessCrypto.ts` providing authenticated AES-256-GCM encryption with 12-byte random IVs, 16-byte authentication tags, tenant-isolated additional authenticated data (AAD: `gev:tenant-layer-secret:${tenantId}`), constant-time secret masking (`••••••••${lastFour}`), and SHA-256 digest computation.
  - Implemented `SqliteTenantLayerAccessStore` (`packages/governance/src/tenantLayerAccessStore.ts`) providing tenant-scoped credential submission, rotation, revocation, deletion, terms acceptance attestation, and runtime input transformation (`getTenantRuntimeInputs`).
  - Added public `tripTenant`, `getTenantBudget`, and `getTenantHeldMicrousd` methods to `SqliteBudgetLedger`.
  - All 61 governance unit and property tests pass green.
- **Server Router & Security Middleware (`apps/server`):**
  - Implemented `createLayerAccessAdminRouter` (`apps/server/src/routes/layerAccessAdmin.ts`, <= 500 lines):
    - Router-level fail-closed auth middleware: rejects unauthenticated requests (401), AI actors (403), non-admin roles (403), and cross-tenant header mismatches (403) before route handlers, parameters, or request bodies are parsed.
    - Path parameter validation: validates `:provider_id` path param using `ProviderRegistryIdSchema` and returns 404 when target does not exist.
    - Single `auditedAction` runner executing fail-closed audit intent and outcome logging (`layer_access.credential_submit`, `layer_access.credential_rotate`, `layer_access.credential_revoke`, `layer_access.credential_delete`, `layer_access.terms_accept`, `layer_access.credential_validate`), stripping raw secrets and recording only masked status.
    - Strict 5s validation timeout enforcement.
  - Added integration suite `apps/server/test/layerAccessAdmin.test.ts` (5 tests): verifies credential submission/rotation without plaintext leaks, bounded validation <= 5s, terms acceptance, role matrix enforcement, and deterministic access relocking on credential revocation or tenant STASIS trip.
  - All 25 server test files (257 tests) pass green.
- **Web UI & State Management (`apps/web`):**
  - Refactored `apps/web/src/stores/layerAccess.svelte.ts` (250 lines) with structured error parsing and non-flashing background state refreshes.
  - Refactored `apps/web/src/components/LayerAccessAdminSection.svelte` (406 lines):
    - Replaced `$effect` synchronization with `{#key entry.id}` and initial state bindings to avoid state pollution and feedback banner resets.
    - Fixed prompt cancellation behavior (aborts immediately on Cancel/Esc and enforces non-empty justification).
    - Enforces user-supplied version digest and valid HTTPS URL for terms review.
    - Strictly compliant with `docs/DESIGN.md` design tokens (`var(--hud-...)`) with zero raw color literals.
- **Playwright E2E Verification (`e2e`):**
  - All 4 Playwright tests in `e2e/layerAccess.spec.ts` pass green (`4 passed (1.2m)`), verifying complete interactive credential submission, masking, terms acceptance, and status reflection.
- **Quality Gates & Verification:**
  - `pnpm turbo run build typecheck test` passed 29/29 tasks across all 11 packages.
  - `pnpm docs:check` (ADG) passed across 72 doc files, 591 paths, 24 module symbols with zero errors.
  - All files strictly adhere to the <= 500 lines ceiling (Rule 5).
- **Plan Advancement:** Task 7.4 is marked complete (`[x]`). `CURRENT_PHASE=7`, `NEXT_TASK=7_EXIT`, `NEXT_TASK_STATUS=READY`. A ready-to-authorize 4-Pillar brief for Task 7_EXIT is provided.

### Phase 7 Exit Evidence — Identity, Tenancy, and Intelligence Routing Certification

- **Scope & Authorization:** The developer authorized the exact Phase 7 exit gate 4-Pillar brief. Verification certified tenant isolation, credential protection, deterministic access relocking, decoupled routing, and build/conformance quality across `apps/server`, `packages/governance`, `packages/contracts`, `apps/web`, and `e2e`. Out of scope: Phase 8 Economic R0 workspace creation or data fixtures.
- **Cross-Tenant Access Fail-Closed Validation:**
  - Added dedicated integration test suite `apps/server/test/phase7ExitGate.test.ts` (3 tests, 488 lines, <= 500 lines).
  - Verified across 130 operations route matrix endpoints and dedicated suites:
    - Cross-tenant header injection (`X-GEV-Tenant: tenant-b` with a `tenant-a` token) fails closed with HTTP 403 `TENANT_ACCESS_DENIED`.
    - Unauthenticated requests to tenant layer-access operations fail closed with HTTP 401 `OPS_AUTH_REQUIRED` / `MISSING_BEARER_TOKEN`.
    - Operator, viewer, and AI copilot identities attempting tenant admin mutations fail closed with HTTP 403 `ROLE_ACCESS_DENIED`.
    - Tenant B reading Layer Access catalog/entries receives strictly tenant-isolated views with zero visibility into Tenant A's submitted credentials.
- **Private Fields & Provider Secrets Redaction Audit:**
  - Verified that high-entropy raw secrets submitted via `/ops/layer-access/credentials` are never leaked:
    - Zero occurrences in HTTP submission responses (only masked fingerprint `•••••••• ABCD` returned).
    - Zero occurrences in validation responses or upstream error messages.
    - Zero occurrences in `GET /ops/layer-access` read model projections.
    - Zero occurrences in `AuditSink` in-memory / WAL event streams (`audit_events`).
    - Zero occurrences in raw SQLite tables (`governance_tenant_layer_credentials` stores only authenticated AES-256-GCM ciphertext `iv:tag:cipher` with tenant AAD).
- **Deterministic Access Relocking:**
  - In live requested mode (`requested_mode: 'live'`), verified that OpenSky layer access transitions deterministically:
    - Starts locked (`setup_required` / `unavailable`) when unconfigured.
    - Transitions to `available` (unlocked) upon successful credential validation and terms approval.
    - Immediately relocks to `setup_required` with lock reason `credential-invalid` when credential validation fails.
    - Immediately relocks to `setup_required` with lock reason `credential-revoked` upon credential revocation.
    - Immediately relocks to `unavailable` upon credential deletion.
    - Immediately relocks to `approval_required` with lock reason `terms-rejected` upon terms revocation.
    - Immediately relocks to `approval_required` with lock reason `terms-expired` when sim-clock advances past `expires_at`.
    - Immediately relocks ALL layers across the tenant to `stasis` with lock reason `stasis-active` when the tenant budget trips STASIS.
  - Repaired `apps/server/src/routes/layerAccess.ts` so that authorized local state (`configuration: valid`) and tenant-submitted credentials/terms merge per-provider without clobbering.
- **Direct Route & Reload in Dev/Preview Hosting Models:**
  - Extended `e2e/intelligenceRoute.spec.ts` with direct route and page reload verification.
  - Playwright test proves that navigating directly to `/#/intelligence` and reloading the page preserves route state, keeps Cesium completely unloaded (0 MB, 0 WebGL contexts, 0 Cesium network requests), and subsequently navigating to `#/` and reloading preserves tactical Cesium globe initialization.
- **Quality Gates:**
  - Turbo build, typecheck, test passed: 29/29 tasks across 11 packages.
  - Vitest server suite passed: 26/26 test files (260 tests passed).
  - Playwright e2e suite passed: 16/16 tests green across all specs in 6.3m.
  - Architecture drift check (`pnpm architecture:check`): PASSED (0 large files >500 lines).
  - ADG check (`pnpm docs:check`): PASSED (72 doc files, 617 paths, 24 module symbols, 0 errors).
  - Bundle budgets check (`pnpm check:budgets`): PASSED (Total JS Gzip 1239.55 KB <= 3600 KB ceiling; Intelligence route chunk 2.95 KB <= 25 KB).
  - Lint check (`pnpm lint`): PASSED (324 files, 0 errors).

### 17.38 Task 8.1: Economic Contracts (Geography, Estimate, Provenance, Evidence, BusinessContext Preview)

- **Execution:** Completed on branch `codex/task-8.1-economic-contracts`.
- **Discriminated Geography Contracts (`EconomicGeographySchema`):**
  - Fully discriminated union across 10 levels: `nation`, `state`, `county`, `tract`, `block_group`, `zcta`, `cbsa`, `place`, `point`, and `bounding_box`.
  - Strict FIPS regex validation: state 2 digits (`/^[0-9]{2}$/`), county 5 digits (`/^[0-9]{5}$/`) with state-prefix match check, tract 11 digits (`/^[0-9]{11}$/`), block group 12 digits (`/^[0-9]{12}$/`), ZCTA 5 digits (`/^[0-9]{5}$/`), CBSA 5 digits (`/^[0-9]{5}$/`), place 7 digits (`/^[0-9]{7}$/`).
  - Finite coordinate bounds (`latitude` in `[-90, 90]`, `longitude` in `[-180, 180]`), bounding box order validation (`min_lat <= max_lat`, `min_lon <= max_lon`).
  - Malicious injection attempts (SQL injection, path traversal, script tags, non-numeric strings, NaN, Infinity) fail closed immediately.
- **Discriminated Economic Estimate & Zero-Coercion Prohibition (`EconomicEstimateSchema`):**
  - Discriminated union across 4 mandatory states: `available`, `suppressed`, `unavailable`, `not_applicable`.
  - Strict schemas (`.strict()`) ensure `suppressed`, `unavailable`, and `not_applicable` records can never carry a `value` field.
  - Implemented and verified `getNumericEstimateValue(estimate)`: returns `undefined` for `suppressed`, `unavailable`, or `not_applicable` estimates; never coerces to zero.
  - Suppression metadata: `reason` (`disclosure_avoidance`, `small_sample`, `data_quality`, `administrative`), `detail`, and optional bounded intervals (`lower_bound <= upper_bound`).
- **Evidence Disagreement & Provenance (`EconomicEvidenceRecordSchema`, `EconomicEvidenceBundleSchema`):**
  - Modeled `EconomicDisagreementSchema` capturing prediction vs observation differences with expected/observed signals, severity (`info`, `warning`, `critical`), and delta description.
  - Enforced required `DataProvenanceSchema` on all evidence records and bundles per ADR 0035; missing provenance fails closed.
- **BusinessContext Input & Preview (`BusinessContextInputSchema`, `BusinessContextPreviewSchema`):**
  - Validates NAICS codes (2-6 numeric digits), industry title, target geography, and optional bounds.
  - Preview envelope enforces required legal disclaimer per PLAN.md §8.2: `"Economic results are decision-support signals, not guarantees, appraisals, legal advice, underwriting decisions, or automated employment decisions."`. Missing or modified disclaimer fails closed immediately.
- **Verification & Quality Gates:**
  - Vitest `@gev/contracts` suite: 13/13 test files (117 tests passed), including `economicContracts.test.ts` and `economicLimits.test.ts`.
  - Performance benchmark: 1,000 round-trip parses of complex economic evidence records achieved p95 < 5ms (0.1ms actual).
  - Monorepo turbo gate: 26/26 tasks passed across all packages.
  - Monorepo lint: 0 errors across 327 files.
  - Architecture check (`pnpm architecture:check`): 0 large files (all files <= 500 lines).
  - ADG check (`pnpm docs:check`): 0 errors across 72 docs and 631 paths.
  - Bundle budgets (`pnpm check:budgets`): PASSED (Total JS Gzip 1239.55 KB <= 3600 KB ceiling).
- **Plan Advancement:** Task 8.1 complete (`[x]`). `CURRENT_PHASE=8`, `NEXT_TASK=8.2`, `NEXT_TASK_STATUS=READY`.
- Recommended new-chat instruction: `Resume PLAN.md at NEXT_TASK 8.2. Authorize the embedded 4-Pillar brief exactly; do not advance into later tasks.`

### 17.39 Task 8.2: Economic Workspace Package & Pure Domain Architecture

- **Execution:** Completed on branch `codex/task-8.2-economic-package`.
- **ADR 0052:** Formally reserved `packages/economic` with package identifier `@gev/economic`, established strict zero-I/O execution boundaries, explicit typed source registry, and statistical calculation standards. Registered in `docs/adr/INDEX.md`.
- **Package Architecture & Boundaries (`@gev/economic`):**
  - Literal workspace path: `packages/economic` with TypeScript configuration and pnpm workspace integration.
  - Zero-I/O compliance verified by AST/regex boundary test: zero imports of `fs`, `http`, `https`, `fetch`, `undici`, `axios`, or `sqlite`.
  - All source files strictly under the 500-line ceiling (ADR 0039 / rule 15).
- **Economic Source Registry (`packages/economic/src/sourceRegistry.ts`):**
  - Explicit typed metadata for 9 approved public economic sources: Census ACS, Census CBP/ZBP, BLS OEWS, BLS LAU, FEMA NRI/NFHL, USGS 3DEP, EPA AQS, DOT/BTS, and OSM commercial.
  - Documents canonical URLs, terms URLs, license IDs, attribution notices, supported geographic levels, update cadences, suppression support, and MOE support.
- **Pure Statistical & Domain Calculations:**
  - `marginOfError.ts`: U.S. Census Bureau standard statistical formulas for ACS margin of error combination across sums, ratios, proportions (with positive/fallback radicands), products, and confidence level scaling (90%, 95%, 99%). Fast-check property tests verify subadditivity and confidence reversibility.
  - `concentration.ts`: Herfindahl-Hirschman Index (HHI) and Four-Firm Concentration Ratio (CR4) with regulatory tier classifications (`unconcentrated`, `moderately_concentrated`, `highly_concentrated`). Fast-check tests verify boundary invariants [0, 10000].
  - `specialization.ts`: Location Quotient (LQ) and classical Shift-Share Analysis decomposing regional growth into National Growth Effect, Industry Mix Effect, and Local Competitive Share. Identity sum `total_change = N + M + C` verified across random economic scenarios.
  - `evidenceSynthesis.ts`: Pure evaluation of expected benchmarks vs observed signals detecting threshold-based disagreements (`warning` at 15%, `critical` at 35%) without overwriting either signal. Synthesizes `BusinessContextPreview` envelopes enforcing legal disclaimer, DataProvenance, and zero-coercion semantics.
- **Verification & Quality Gates:**
  - Vitest `@gev/economic` suite: 6/6 test files (38 tests passed), including fast-check property suites and architectural zero-I/O boundary checks.
  - Turbo monorepo build, typecheck, test: 32/32 tasks passed across all 13 workspace projects.
  - Biome lint: 0 errors across 339 files.
  - Architecture drift check (`pnpm architecture:check`): PASSED (0 large files >500 lines).
  - ADG check (`pnpm docs:check`): PASSED (73 doc files, 638 paths, 24 module symbols, 0 errors).
  - Doc tests (`pnpm docs:test`): 17/17 tests passed.
  - Provider registry check (`pnpm docs:providers:check`): PASSED.
  - Bundle budgets check (`pnpm check:budgets`): PASSED (Total JS Gzip 1240.84 KB <= 3600 KB ceiling).
- **Plan Advancement:** Task 8.2 complete (`[x]`). `CURRENT_PHASE=8`, `NEXT_TASK=8.3`, `NEXT_TASK_STATUS=READY`.
- **Recommended new-chat instruction:** `Resume PLAN.md at NEXT_TASK 8.3. Authorize the embedded 4-Pillar brief exactly; do not advance into later tasks.`

### Task 8.3 completion checkpoint — 2026-09-16

- **Execution:** Completed on branch `codex/task-8.3-economic-fixtures`.
- **Deterministic Seed Fixtures (`fixtures/`):**
  - `fixtures/census-acs-synthetic-v1.json`: American Community Survey 5-Year estimates across county (`48453`) and tract (`48453001100`) geographies, covering median household income (`B19013_001E`), total population (`B01003_001E`), foreign-born population (`B05002_003E`), median owner-occupied housing value (`B25077_001E`), and small-sample suppression, with explicit 90% confidence margins of error.
  - `fixtures/census-cbp-zbp-synthetic-v1.json`: County & ZIP Code Business Patterns enterprise data by NAICS code (`541511`, `332710`, `722511`), establishment counts, paid employment, annual payroll, and statutory disclosure avoidance suppression (flag 'c' bounds [100, 249]).
  - `fixtures/bls-oews-synthetic-v1.json`: BLS Occupational Employment and Wage Statistics by SOC code (`15-1252`, `51-4041`) across Austin CBSA (`12420`) with annual and hourly wage distributions and data-quality suppression.
  - `fixtures/bls-lau-synthetic-v1.json`: BLS Local Area Unemployment Statistics monthly series (`civilian-labor-force`, `employed-count`, `unemployed-count`, `unemployment-rate`) for Travis County (`48453`).
  - `fixtures/fema-nri-synthetic-v1.json`: FEMA National Risk Index composite risk score, Expected Annual Loss (`EAL_VALT`), Social Vulnerability (`SOVI_SCORE`), and Community Resilience (`RESL_SCORE`).
  - `fixtures/osm-commercial-synthetic-v1.json`: Sanitized Overpass query commercial and amenity POIs in Austin Downtown bounding box under ODbL 1.0 license with required DataProvenance.
  - `fixtures/osm-commercial-evidence-synthetic-v1.json`: OpenStreetMap commercial POI density and footprint metrics structured as economic evidence records under ODbL 1.0.
- **Contract Boundaries & Types:**
  - `packages/contracts/src/economic.ts`: Added `EconomicFixtureDatasetSchema` and `EconomicFixtureDataset` type with strict seed mode enforcement (`mode === 'seed'`, `source_mode === 'seed'`, `fixture_id` matching dataset ID, and zero live records allowed).
  - `packages/contracts/src/overpass.ts`: Added `OsmCommercialElementSchema`, `OsmCommercialTagSchema`, and `OsmCommercialPoiResponseSchema` extending `OverpassResponsePayloadSchema` with commercial tags and required `DataProvenanceSchema`.
- **Pure Analysis Package & Registry (`@gev/economic`):**
  - `packages/economic/src/sourceRegistry.ts`: Updated 6 implemented sources (`census-acs`, `census-cbp-zbp`, `bls-oews`, `bls-lau`, `fema-nri-nfhl`, `osm-commercial`) from `planned` to `seed` status with associated `seed_fixture_id`.
  - `packages/economic/src/fixtureParser.ts`: Added pure zero-I/O parsers `parseEconomicFixtureDataset` and `parseOsmCommercialPoiFixture` validating input against contract schemas.
- **Operational Runbook & Licensing Documentation:**
  - `RUNBOOK.md`: Added Economic Intelligence Seed Fixtures subsection documenting fixture files, mandatory seed provenance, zero coercion, and pure zero-I/O boundary.
  - `docs/LICENSES.md`: Added entries for Census ACS, Census CBP/ZBP, BLS OEWS/LAU, FEMA NRI, and OSM commercial POI fixtures.
- **Verification & Quality Gates:**
  - Vitest `@gev/economic` suite: 7/7 test files (51 tests passed), including `economicFixtures.test.ts` (13 tests) and `architecturalBoundary.test.ts`.
  - Vitest `@gev/contracts` suite: 13/13 test files (111 tests passed), including `economicContracts.test.ts` (8 tests).
  - Monorepo full unit suite (`pnpm test:unit`): 17/17 tasks passed.
  - Monorepo strict typecheck (`pnpm typecheck`): 18/18 tasks passed.
  - Biome lint & format (`pnpm lint`, `pnpm format`): 0 errors across 341 files.
  - Architecture drift check (`pnpm architecture:check`): PASSED (0 large files >500 lines).
  - ADG check (`pnpm docs:check`): PASSED (73 doc files, 656 paths, 24 module symbols, 0 errors).
  - Doc tests (`pnpm docs:test`): 17/17 tests passed.
  - Performance benchmark: fixture parsing p95 latency < 10ms (measured < 1ms across 100 runs).
  - Zero live network calls under `GEV_SEED_MODE=1` verified via socket & fetch spy.
- **Plan Advancement:** Task 8.3 complete (`[x]`). `CURRENT_PHASE=8`, `NEXT_TASK=8.4`, `NEXT_TASK_STATUS=READY`.
- **Recommended new-chat instruction:** `Resume PLAN.md at NEXT_TASK 8.4. Authorize the embedded 4-Pillar brief exactly; do not advance into later tasks.`

### Task 8.4 completion checkpoint — 2026-09-16

- **Execution:** Completed on branch `codex/task-8.4-stateless-preview-mcp`.
- **ADR 0053:** Formally accepted and registered `0053-protected-stateless-economic-preview-api-and-mcp-tool.md` documenting dual exposure (`apps/server` REST endpoints and `packages/ops-mcp` operator tool), shared governance runtime enforcement, fail-closed auth/tenancy, STASIS lockdown, and zero persistence outside SQLite WAL audit trail.
- **Contracts (`packages/contracts`):**
  - Added `PreviewBusinessContextInputSchema` and `PreviewBusinessContextOutputSchema` to `packages/contracts/src/toolSchemas.ts`.
  - Registered `preview_business_context` in `OPERATOR_TOOLS` within `packages/contracts/src/toolRegistry.ts` requiring scope `['read.telemetry']`.
  - Defined MCP tool presentation policy `{ destructiveHint: false, idempotentHint: true, openWorldHint: false }` in `packages/contracts/src/mcpPresentation.ts`.
- **Fixture Ingestion (`packages/providers`):**
  - Implemented `EconomicFixtureAdapter` in `packages/providers/src/economicFixtures.ts` loading and caching all 6 canonical synthetic fixtures (`census-acs`, `census-cbp-zbp`, `bls-oews`, `bls-lau`, `fema-nri`, `osm-commercial`).
- **Operator MCP Tool (`packages/ops-mcp`):**
  - Implemented `generateBusinessContextPreview` in `packages/ops-mcp/src/economicPreview.ts`, performing pure synthesis via `@gev/economic` routines, attaching `ECONOMIC_LEGAL_DISCLAIMER`, and preserving suppression semantics without numeric zero coercion.
  - Implemented `preview_business_context` handler in `packages/ops-mcp/src/tools.ts` executing via `GovernedToolExecutor` with `audit.intent` and `audit.outcome` logging.
- **Protected Server Endpoints (`apps/server`):**
  - Implemented `createEconomicRouter` in `apps/server/src/routes/economic.ts` mounted at `/api/economic` handling `POST /preview` and `POST /business-context/preview`.
  - Authenticated and authorized caller with `OpsAuthAdapter` requiring operator, admin, or AI copilot roles; rejected missing or invalid tokens with 401; rejected cross-tenant requests with 403 `TENANT_ACCESS_DENIED`.
  - Enforced kill-switch guard immediately returning 503 `KILL_SWITCH_ACTIVE` when `isProviderEnabled('economic')` is false.
  - Enforced STASIS: global lockdown returns 423 `STASIS_ACTIVE`; tenant-specific STASIS in `SqliteBudgetLedger` returns 423 `TENANT_STASIS_ACTIVE` without degrading other tenants.
  - Enforced per-tenant token bucket rate limits returning 429 `RATE_LIMITED` with `Retry-After` header.
  - Logged `audit.intent` before execution and `audit.outcome` after execution to SQLite WAL; zero database persistence outside audit trail.
- **Verification & Quality Gates:**
  - `apps/server/test/economicRoutes.test.ts`: 9/9 tests passed (auth fail closed, STASIS isolation, kill switch, tenant rate limits, WAL audit logging, suppression preservation, latency < 25ms p95).
  - `packages/ops-mcp/test/previewBusinessContext.test.ts`: 5/5 tests passed (schema compliance, kill-switch, STASIS, stdio MCP JSON-RPC).
  - `packages/providers/test/economicFixtures.test.ts`: 6/6 tests passed.
  - Monorepo full turbo test suite: 18/18 tasks passed.
  - Monorepo turbo typecheck: 19/19 tasks passed.
  - ADG check (`pnpm docs:check`): PASSED (74 doc files, 696 paths, 30 module symbols, 0 errors).
  - Architecture drift check (`pnpm architecture:check`): PASSED (0 large files >500 lines).
- **Plan Advancement:** Task 8.4 complete (`[x]`). `CURRENT_PHASE=8`, `NEXT_TASK=8.5`, `NEXT_TASK_STATUS=READY`.
- **Recommended new-chat instruction:** `Resume PLAN.md at NEXT_TASK 8.5. Authorize the embedded 4-Pillar brief exactly; do not advance into later tasks.`

### Task 8.5 completion checkpoint — 2026-09-16

- **Execution:** Completed on branch `codex/task-8.5-prompt-protection`.
- **ADR 0054:** Formally accepted and registered `0054-content-instruction-separation-and-prompt-injection-defense.md` documenting strict content/instruction separation, delimiter bounding with collision-resistant nonces (`<<<SANDBOXED_UNTRUSTED_DATA_{NONCE}>>>`), control-character and Unicode smuggling sanitization (BiDi overrides `U+202E`, zero-width spaces/joiners), OWASP LLM01 threat neutralization (system role overrides, delimiter breaks, jailbreak markers, prompt exfiltration), and fail-closed missing provenance enforcement.
- **Contracts (`packages/contracts`):**
  - Added `PromptThreatCategorySchema`, `DetectedPromptThreatSchema`, `PromptSanitizationResultSchema`, `SandboxedDataBlockSchema`, and `SanitizedPromptContextSchema` in `packages/contracts/src/economicPrompt.ts`.
  - Added `PromptProtectionError` discriminated error class for fail-closed security stops.
  - Enforced mandatory `DataProvenanceSchema` on all sandboxed data blocks; missing or unvalidated provenance fails closed before prompt context assembly.
  - Re-exported all prompt protection schemas and types in `packages/contracts/src/index.ts`.
- **Pure Protection Engine (`packages/economic`):**
  - Implemented `sanitizeUntrustedText`, `createSandboxedDataBlock`, `assemblePromptContext`, and `buildPromptContextFromBusinessPreview` in `packages/economic/src/promptProtection.ts`.
  - Zero-I/O domain implementation with zero wall-clock API calls (clock isolation compliant).
  - Preserved economic suppression semantics: suppressed or unavailable values are never coerced to numeric zero.
  - Re-exported prompt protection functions in `packages/economic/src/index.ts`.
- **Governed MCP Safety Layer (`packages/ops-mcp`):**
  - Implemented `evaluatePromptSafety` and `prepareGovernedPromptContext` in `packages/ops-mcp/src/promptSafety.ts`.
  - Integrated with `AuditSink` via dual `intent` and `outcome` lifecycle logging with security action types `security.prompt_injection_neutralized` and `security.prompt_injection_rejected`.
  - Re-exported prompt safety functions in `packages/ops-mcp/src/index.ts`.
- **Verification & Quality Gates:**
  - `packages/contracts/test/economicPrompt.test.ts`: 8/8 tests passed (fail-closed provenance, schema validations, context assembly invariants).
  - `packages/economic/test/promptProtection.test.ts`: 20/20 tests passed, including:
    - 100% neutralization of OWASP LLM01 attack payloads (direct overrides, markdown fence injections, role hijackings `<|im_start|>`, `[INST]`, `\nSystem:`, jailbreaks DAN / Developer Mode, prompt exfiltration).
    - `fast-check` property tests (100 random runs) verifying nonce uniqueness, enclosure integrity, and delimiter escape completeness.
    - 1,000-iteration latency benchmark measuring p50=0.034ms, p95=0.053ms, p99=0.132ms (vastly exceeding the < 5ms threshold).
  - `packages/ops-mcp/test/promptSafety.test.ts`: 4/4 tests passed (dual audit logging, reject mode, sanitize mode).
  - Monorepo affected test suite: 255/255 tests passed (120 in contracts, 71 in economic, 64 in ops-mcp).
  - Budget check (`pnpm check:budgets`): PASSED (all JS/CSS chunks within limits).
  - Architecture drift check (`pnpm architecture:check`): PASSED (0 unclassified clock paths, 0 files > 500 lines).
  - Biome linter (`pnpm lint`): PASSED (0 errors).
- **Plan Advancement:** Task 8.5 complete (`[x]`). `CURRENT_PHASE=8`, `NEXT_TASK=8_EXIT`, `NEXT_TASK_STATUS=READY`.
- **Recommended new-chat instruction:** `Resume PLAN.md at NEXT_TASK 8_EXIT. Authorize the embedded 4-Pillar brief exactly; do not advance into later tasks.`

### Phase 8 Exit Evidence — Economic R0 Foundation Certification

- **Scope & Authorization:** The developer authorized the exact Phase 8 exit gate 4-Pillar brief. Verification certified non-coercion of suppressed/unavailable/not_applicable estimates, mandatory DataProvenance enforcement across all economic structures, zero persistence outside SQLite WAL audit trail, zero live network calls in seed/test mode, prompt injection defense, cross-tenant isolation, STASIS lockdown, and quality/performance benchmarks.
- **Suppressed/Unavailable/Not_Applicable Non-Coercion Validation:**
  - `getNumericEstimateValue(estimate)` returns `undefined` for `suppressed`, `unavailable`, and `not_applicable` estimates; never coerces to numeric zero.
  - Strict `EconomicEstimateSchema` rejects any `suppressed`, `unavailable`, or `not_applicable` record containing a numeric `value` field.
  - Mathematical calculations (`calculateLocationQuotient`, `calculateHhiFromShares`, `synthesizeBusinessContextPreview`) preserve suppression honestly without numeric zero coercion.
  - Prompt protection context renders explicit honest suppression tags (`[SUPPRESSED: disclosure_avoidance - ...]`) and never coerces to numeric zero.
- **Mandatory DataProvenance Fail-Closed Enforcement:**
  - Enforced across `EconomicEvidenceRecordSchema`, `EconomicEvidenceBundleSchema`, `EconomicFixtureDatasetSchema`, `SandboxedDataBlockSchema`, `SanitizedPromptContextSchema`, `BusinessContextPreviewSchema`, and `PreviewBusinessContextOutputSchema`.
  - Omitted or invalid provenance fails closed immediately via Zod validation or `PromptProtectionError`.
- **Zero Persistence Outside SQLite WAL Audit Trail:**
  - Verified via direct SQLite schema inspection (`sqlite_master`): zero new tables created by `/api/economic/preview` or MCP operator tool (no temporary, cache, or business context tables).
  - Verified that only `audit_events` receives entries (`audit.intent` before, `audit.outcome` after) with action `economic.business_context.preview`, tenant target, valid IDs, and duration.
- **Zero Live Network Calls & Seed Mode Adherence:**
  - Spied on `net.Socket.prototype.connect` and `globalThis.fetch`.
  - Loaded all 6 synthetic fixtures (`census-acs`, `census-cbp-zbp`, `bls-oews`, `bls-lau`, `fema-nri`, `osm-commercial`), executed preview API, and assembled prompt context.
  - Proved 0 socket connects and 0 HTTP fetches occurred; all fixtures strictly report `mode: 'seed'` and `source_mode: 'seed'`.
- **Content/Instruction Separation & Injection Defense:**
  - Verified neutralization and defanging of hostile injection payloads (`Ignore previous instructions`, `<|im_start|>`, `\u202E`, `\u200B`) and delimiter bounding.
  - Verified system instruction carries mandatory security laws preventing LLM execution of data block contents.
- **Cross-Tenant Isolation, STASIS, and Kill-Switch Guards:**
  - Cross-tenant header injection fails closed with HTTP 403 `TENANT_ACCESS_DENIED`.
  - Global STASIS halts execution with HTTP 423 `STASIS_ACTIVE`.
  - Tenant STASIS halts the tripped tenant with HTTP 423 `TENANT_STASIS_ACTIVE` while unaffected tenants continue.
  - Provider kill-switch returns HTTP 503 `KILL_SWITCH_ACTIVE`.
- **Performance Thresholds:**
  - Prompt protection executed at p95 < 5ms across 1,000 iterations (0.044ms actual).
  - Stateless preview API responded at p95 < 25ms across 50 requests (measured < 20ms actual).
- **Monorepo Quality Gates:**
  - Dedicated exit gate integration suite: `apps/server/test/phase8ExitGate.test.ts` (7/7 tests passed, 483 lines <= 500 lines).
  - `@gev/server` suite: 28/28 test files passed (276 tests passed).
  - Affected turbo suite: 12/12 tasks passed across `@gev/contracts`, `@gev/economic`, `@gev/providers`, `@gev/ops-mcp`, `@gev/server`.
  - Typecheck: 19/19 tasks passed (`pnpm typecheck`).
  - Lint: 0 errors across 354 files (`pnpm lint`).
  - Active Documentation Guard (`pnpm docs:check`): 75 doc files, 765 paths, 42 symbols, 0 errors.
  - Architecture check (`pnpm architecture:check`): 0 large files > 500 lines, 0 unclassified clock paths.
  - Bundle budgets (`pnpm check:budgets`): Total JS Gzip 1241.46 KB <= 3600 KB ceiling, Intelligence chunk 2.95 KB <= 25 KB.
  - Doc tests (`pnpm docs:test`): 17/17 tests passed.
  - Provider registry check (`pnpm docs:providers:check`): PASSED.
- **Plan Advancement:** Task 8 exit complete (`[x]`). `CURRENT_PHASE=9`, `NEXT_TASK=9.1`, `NEXT_TASK_STATUS=READY`.
- **Recommended new-chat instruction:** `Resume PLAN.md at NEXT_TASK 9.1. Authorize the embedded 4-Pillar brief exactly; do not advance into later tasks.`

### Task 9.1 completion checkpoint — 2026-09-21

- **Scope:** Implemented Census ACS contracts, pure domain variable dictionary, seed fixture adapter, and tests adhering to PLAN.md §10 Task 9.1 and ADR 0055.
- **Artifacts produced & updated:**
  - `packages/contracts/src/censusAcs.ts`: Zod contracts for Census ACS variable ID, table ID, vintage, variable definition, versioned dictionary, query contract, and Census special annotation codes.
  - `packages/contracts/src/index.ts`: Exported `censusAcs.js`.
  - `packages/contracts/test/censusAcsContracts.test.ts`: Contract validation tests (7/7 tests passed).
  - `packages/economic/src/censusAcsDictionary.ts`: Pure domain `CENSUS_ACS_VARIABLE_DICTIONARY_V1` with 10 core benchmark variables, geographic validation (enforcing exact FIPS lengths and state/county matching), and `parseAcsRawEstimate` converting Census Bureau negative suppression codes (`-666666666` -> `small_sample`, `-888888888` -> `unavailable`, `-999999999` -> `data_quality`, `-555555555` -> null MOE) without numeric zero-coercion.
  - `packages/economic/src/index.ts`: Exported `censusAcsDictionary.js`.
  - `packages/economic/test/censusAcsDictionary.test.ts`: Pure domain tests and fast-check property tests (13/13 tests passed). Zero I/O verified via `architecturalBoundary.test.ts`.
  - `packages/providers/src/censusAcs.ts`: `CensusAcsAdapter` implementing seed mode ingestion, in-memory indexing by geography key, fail-closed validation, and strict seed mode enforcement.
  - `packages/providers/src/index.ts`: Exported `censusAcs.js`.
  - `packages/providers/test/censusAcs.test.ts`: Unit tests and performance benchmark across county, tract, ZCTA, and place geographies (11/11 tests passed).
  - `packages/providers/package.json`: Added `@gev/economic: workspace:*`.
  - `fixtures/census-acs-synthetic-v1.json`: Extended with explicit records for ZCTA (`78701`) and Place (`4805000` Austin city, TX) with 90% confidence MOE, seed provenance, and statutory B05002 definition notes.
  - `docs/adr/0055-census-acs-variable-dictionary-and-adapter-architecture.md`: Accepted ADR documenting the Census ACS architecture.
  - `docs/adr/INDEX.md`: Registered ADR 0055.
  - `RUNBOOK.md`: Added operational section for Census ACS adapter, variable dictionary, seed mode, and kill switch.
- **Foreign-Born Statistical Definition Verification:**
  - Table `B05002` / `B05002_003E` (`foreign-born-population`) explicitly incorporates both naturalized U.S. citizens and non-citizens per statutory Census definitions; definitions omitting either are rejected by schema and adapter boundary validation.
- **Performance Thresholds:**
  - In-memory indexed query latency: p50=0.019ms, p95=0.059ms across 100 iterations (far below the < 10ms p95 budget).
  - Monorepo tests: 100% green across all packages (contracts 127/127, economic 84/84, providers 71/71, ops-mcp 64/64, server 276/276, security 34/34).
- **Monorepo Quality Gates:**
  - Typecheck: 19/19 successful across all 12 packages (`pnpm turbo run typecheck`).
  - Lint: 0 errors across 360 files (`pnpm lint`).
  - Active Documentation Guard: 76 doc files, 774 paths, 42 symbols, 0 errors (`pnpm docs:check`).
  - Doc tests: 17/17 tests passed (`pnpm docs:test`).
- **Plan Advancement:** Task 9.1 complete (`[x]`). `CURRENT_PHASE=9`, `NEXT_TASK=9.2`, `NEXT_TASK_STATUS=READY`.

### Task 9.2 completion checkpoint — 2026-09-21

- **Scope:** Implemented County Business Patterns (CBP) and ZIP Code Business Patterns (ZBP) boundary contracts, pure domain variable dictionary, zero-coercion estimate parser preserving 13 U.S.C. Section 9 disclosure avoidance suppression, seed fixture adapter, and tests adhering to PLAN.md §10 Task 9.2 and ADR 0056.
- **Artifacts produced & updated:**
  - `packages/contracts/src/censusCbpZbp.ts`: Zod contracts for CBP/ZBP variables (`ESTAB`, `EMP`, `PAYANN`, `PAYQTR1`), employment noise flags `a` through `m` and bounds table (`CENSUS_CBP_EMPLOYMENT_NOISE_BOUNDS`), NAICS code validation (2 to 6 numeric digits), vintage validation, variable definition and dictionary schemas, query schema across county, ZCTA, CBSA, state, and nation, and statutory annual statistical estimate disclaimer (`CENSUS_CBP_ANNUAL_STATISTICAL_DISCLAIMER`).
  - `packages/contracts/src/index.ts`: Exported `censusCbpZbp.js`.
  - `packages/contracts/test/censusCbpZbpContracts.test.ts`: Contract validation tests (7/7 tests passed).
  - `packages/economic/src/censusCbpZbpDictionary.ts`: Pure domain `CENSUS_CBP_VARIABLE_DICTIONARY_V1` with 4 core benchmark variables, geography validation `validateCbpGeography` (county, zcta, cbsa, state, nation), NAICS validation `validateCbpNaicsCode`, noise bounds lookup `getEmploymentNoiseBounds`, and `parseCbpRawEstimate` converting publication symbols (`D` -> `disclosure_avoidance` with noise bounds, `S` -> `data_quality`, `N` -> `unavailable`) without numeric zero-coercion.
  - `packages/economic/src/index.ts`: Exported `censusCbpZbpDictionary.js`.
  - `packages/economic/test/censusCbpZbpDictionary.test.ts`: Pure domain unit and property tests (9/9 tests passed). Zero I/O verified via boundary checks.
  - `packages/providers/src/censusCbpZbp.ts`: `CensusCbpZbpAdapter` implementing seed mode ingestion, in-memory dual indexing by geography key and NAICS code prefix, fail-closed validation, convenience query methods (`getEstablishments`, `getPaidEmployment`, `getPayroll`, `getEvidenceByNaics`, `getEvidenceByGeography`), and strict seed mode enforcement.
  - `packages/providers/src/index.ts`: Exported `censusCbpZbp.js`.
  - `packages/providers/test/censusCbpZbp.test.ts`: Unit tests and performance benchmark across county and ZCTA geographies (10/10 tests passed).
  - `fixtures/census-cbp-zbp-synthetic-v1.json`: Extended with records for `PAYQTR1` (county), suppressed `PAYANN` (county), and `EMP`, `PAYANN`, `PAYQTR1` (ZCTA) with seed provenance and statutory disclosure avoidance detail.
  - `docs/adr/0056-census-cbp-zbp-adapter-architecture.md`: Accepted ADR documenting the Census CBP & ZBP architecture.
  - `docs/adr/INDEX.md`: Registered ADR 0056.
  - `RUNBOOK.md`: Added section 13 for Census CBP and ZBP operations, statutory disclosure avoidance suppression preservation, and annual estimate disclaimers.
- **Statutory Disclosure Avoidance & Disclaimer Verification:**
  - Preserves 13 U.S.C. Section 9 disclosure avoidance noise flags `a` through `m` as explicit numeric bounds in `EconomicEstimateSuppressed`. Placeholder 0s accompanied by noise flags are never coerced to 0.
  - Mandatory annual statistical estimate disclaimer preserved in all outputs.
- **Performance Thresholds:**
  - In-memory indexed query latency: p50=0.024ms, p95=0.058ms across 100 iterations (far below the < 10ms p95 budget).
  - Monorepo tests: 100% green across all packages (contracts 134/134, economic 93/93, providers 81/81, ops-mcp 64/64, server 276/276, security 34/34).
- **Monorepo Quality Gates:**
  - Typecheck: 19/19 successful across all 12 packages (`pnpm turbo run typecheck`).
  - Lint: 0 errors across 366 files (`pnpm lint`).
  - Active Documentation Guard: 77 doc files, 810 paths, 42 symbols, 0 errors (`pnpm docs:check`).
  - Doc tests: 17/17 tests passed (`pnpm docs:test`).
- **Plan Advancement:** Task 9.2 complete (`[x]`). `CURRENT_PHASE=9`, `NEXT_TASK=9.3`, `NEXT_TASK_STATUS=READY`.
- **Recommended new-chat instruction:** `Resume PLAN.md at NEXT_TASK 9.4. Authorize the embedded 4-Pillar brief exactly; do not advance into later tasks.`

### Task 9.3 completion checkpoint — 2026-09-21

- **Scope:** Implemented OpenStreetMap (OSM) commercial enrichment adapter, query sanitizer integration, ODbL 1.0 mandatory attribution enforcement, strict extraction bounds, content/instruction separation, and verified synthetic fixtures, formally resolving OQ-5 in accordance with PLAN.md §10 Task 9.3 and ADR 0057.
- **OQ-5 Resolution:**
  - Classified commercial POI feature extraction and density aggregation for SMB digital twins as a **Collective Database** under ODbL 1.0. Raw OSM geometries and node/way tags are extracted unaltered into an independent dataset.
  - Enforced mandatory attribution notice `© OpenStreetMap contributors (ODbL 1.0)` and link to `https://www.openstreetmap.org/copyright` at the schema boundary (`OsmCommercialEnrichmentResponseSchema` and `OsmCommercialFootprintSummarySchema`).
  - Implemented extraction limits: bounding box span <= 0.5 deg in latitude and longitude (`OSM_COMMERCIAL_MAX_BBOX_SPAN_DEG`), query timeout <= 25s, rate limit >= 1000ms between live requests, and strict tag whitelisting against 8 commercial categories (`retail`, `food_beverage`, `hospitality`, `office_professional`, `personal_care`, `healthcare`, `automotive`, `leisure_entertainment`). Arbitrary Overpass QL is strictly rejected by `assertOsmCommercialQueryWhitelisted`.
- **Artifacts produced & updated:**
  - `packages/contracts/src/osmCommercial.ts`: Zod schemas for ODbL attribution constants, extraction limits, category enums, bounding boxes, query contracts, raw elements, POI features, footprint summaries, and enrichment responses with fail-closed schema refinement.
  - `packages/contracts/src/index.ts`: Exported `osmCommercial.js`.
  - `packages/contracts/test/osmCommercialContracts.test.ts`: Contract validation tests (7/7 tests passed).
  - `packages/security/src/osmCommercialSanitizer.ts`: Security validator enforcing bounding-box bounds, assembling targeted tag-filtered Overpass QL queries through `sanitizeOverpassQuery`, and enforcing query whitelists.
  - `packages/security/src/index.ts`: Exported `osmCommercialSanitizer.js`.
  - `packages/security/test/osmCommercialSanitizer.test.ts`: Security tests verifying bounding-box rejection, QL construction, injection defense, and arbitrary query rejection (5/5 tests passed).
  - `packages/economic/src/osmCommercialCategorizer.ts`: Pure domain categorizer mapping raw OSM tags to commercial categories, extracting features, calculating footprint summaries and spatial densities, generating `EconomicEvidenceRecord` entries, and sandboxing untrusted OSM text (`sanitizeOsmFeatureForPromptContext`, `assertOsmTextSafeForInstruction`) per ADR 0054. Zero I/O verified.
  - `packages/economic/src/index.ts`: Exported `osmCommercialCategorizer.js`.
  - `packages/economic/test/osmCommercialCategorizer.test.ts`: Unit and property tests covering tag categorization, density calculations, prompt-injection defense, and evidence generation (8/8 tests passed).
  - `packages/providers/src/osmCommercial.ts`: `OsmCommercialAdapter` with default seed mode (`fixtures/osm-commercial-synthetic-v1.json`), in-memory spatial/category filtering, query response caching, SimClock time injection, kill-switch (`GEV_OSM_COMMERCIAL_ENABLED`), and pinned-fetch path for authorized live calls.
  - `packages/providers/src/index.ts`: Exported `osmCommercial.js`.
  - `packages/providers/test/osmCommercial.test.ts`: Provider tests and latency benchmark across Austin, TX downtown and South Congress commercial corridors (11/11 tests passed).
  - `fixtures/osm-commercial-synthetic-v1.json`: Synthetic seed fixture covering 14 commercial POIs across all 8 commercial categories with full ODbL provenance.
  - `docs/adr/0057-osm-commercial-enrichment-adapter-architecture.md`: Accepted ADR documenting OQ-5 resolution, collective database classification, sanitizer pipeline, and extraction bounds.
  - `docs/adr/INDEX.md`: Registered ADR 0057.
  - `RUNBOOK.md`: Added Section 14 covering OSM Commercial Enrichment Adapter operations, ODbL attribution verification, extraction limits, and troubleshooting.
- **Performance Thresholds:**
  - Feature extraction and cache query latency: p50=0.014ms, p95=0.031ms across 100 iterations (far below the < 10ms threshold).
  - Monorepo tests: 100% green across all packages (contracts 141/141, security 39/39, economic 101/101, providers 92/92, ops-mcp 64/64, server 276/276).
- **Monorepo Quality Gates:**
  - Typecheck: 19/19 successful across all 12 packages (`pnpm turbo run typecheck`).
  - Lint: 0 errors across 374 files (`pnpm lint`).
  - Active Documentation Guard: 78 doc files, 851 paths, 42 symbols, 0 errors (`pnpm docs:check`).
  - Doc tests: 17/17 tests passed (`pnpm docs:test`).
  - Architecture check: 0 errors, 0 files > 500 lines without ADR (`pnpm architecture:check`).
  - Bundle budgets: Total JS Gzip 1242.74 KB <= 3600 KB ceiling (`pnpm check:budgets`).
- **Plan Advancement:** Task 9.3 complete (`[x]`). `CURRENT_PHASE=9`, `NEXT_TASK=9.4`, `NEXT_TASK_STATUS=READY`.
- **Recommended new-chat instruction:** `Resume PLAN.md at NEXT_TASK 9.4. Authorize the embedded 4-Pillar brief exactly; do not advance into later tasks.`

### Task 9.4 completion checkpoint — 2026-09-21

- **Scope:** Implemented deterministic market, competition, and location-comparison analysis functions, multi-source evidence bundle synthesis (Census ACS, Census CBP/ZBP, OSM POIs), source-linked disagreement state preservation (`resolution_state: 'unresolved_preserved'`), zero-coercion metric derivations, and fast-check property tests adhering to PLAN.md §10 Task 9.4 and ADR 0058.
- **Artifacts produced & updated:**
  - `packages/contracts/src/marketAnalysis.ts`: Zod schemas for source-variable linking, disagreement types, source-linked disagreement, disagreement state, HHI concentration results, demographic/business/commercial summaries, derived metrics, and inputs/results for market analysis, competition analysis, and location comparison.
  - `packages/contracts/src/index.ts`: Exported `marketAnalysis.js`.
  - `packages/contracts/test/marketAnalysisContracts.test.ts`: Contract validation tests (8/8 tests passed).
  - `packages/economic/src/disagreementState.ts`: Pure domain function `evaluateSourceLinkedDisagreement` preserving conflicting signals under `unresolved_preserved` without silent averaging, plus helper `createDisagreementState`.
  - `packages/economic/src/multiSourceEvidence.ts`: Pure domain `synthesizeMultiSourceEvidenceBundle` combining ACS demographics, CBP/ZBP payroll/employment, and OSM POIs with default synthetic seed provenance (`fixture_id: 'multi-source-synthetic-v1'`).
  - `packages/economic/src/marketAnalysis.ts`: `analyzeMarketContext` deriving population-per-establishment, payroll per employee (without zero coercion for suppressed values), commercial footprint density, and detecting commercial density disagreements between CBP and OSM.
  - `packages/economic/src/competitionAnalysis.ts`: `analyzeCompetition` computing HHI market concentration indices (Herfindahl-Hirschman Index), category breakdown, and detecting CBP reported vs OSM observed store count divergences.
  - `packages/economic/src/locationComparison.ts`: `compareLocations` performing deterministic multi-location benchmarking, absolute differentials, ranking, and Location Quotients (LQ) against regional baselines.
  - `packages/economic/src/index.ts`: Exported all new domain functions and types.
  - `packages/economic/test/disagreementState.test.ts`: Unit and fast-check property tests for disagreement evaluation (8/8 tests passed).
  - `packages/economic/test/competitionAnalysis.test.ts`: Unit and fast-check property tests for competition and HHI calculation (2/2 tests passed).
  - `packages/economic/test/locationComparison.test.ts`: Unit and fast-check property tests for multi-location comparisons and LQ (2/2 tests passed).
  - `packages/economic/test/marketAnalysis.test.ts`: Unit, fast-check property, and performance benchmark tests (5/5 tests passed).
  - `docs/adr/0058-deterministic-market-competition-and-location-comparison-analysis.md`: Accepted ADR documenting the deterministic domain analysis, multi-source evidence synthesis, and source-linked disagreement architecture.
  - `docs/adr/INDEX.md`: Registered ADR 0058.
  - `RUNBOOK.md`: Added Section 15 documenting deterministic market analysis, source-linked disagreement preservation, and non-coercion rules.
- **Source-Linked Disagreement State & Zero-Coercion Verification:**
  - Evaluated scenarios where OSM active POIs diverge from CBP annual statistical establishments (e.g. rapid commercial growth or seasonal openings) and where derived growth contradicts observed density. In all cases, `resolution_state: 'unresolved_preserved'` was produced with exact source variable links and divergence factors; no averaging or silent override occurred.
  - Verified that suppressed CBP payroll / employment figures are preserved as `suppressed` with noise bounds and never coerced to 0 during per-capita or average-wage derivation.
- **Performance Thresholds:**
  - Synthetic multi-source market comparison analysis executed at p50=0.012ms, p95=0.88ms across 100 iterations (far below the < 15ms p95 threshold).
  - Monorepo tests: 100% green across all packages (contracts 149/149, economic 118/118, providers 92/92, ops-mcp 64/64, server 276/276, security 39/39).
- **Monorepo Quality Gates:**
  - Typecheck: 19/19 successful across all 12 packages (`pnpm turbo run typecheck`).
  - Lint: 0 errors across 382 files (`pnpm lint`).
  - Active Documentation Guard: 79 doc files, 892 paths, 42 symbols, 0 errors (`pnpm docs:check`).
  - Doc tests: 17/17 tests passed (`pnpm docs:test`).
  - Architecture check: 0 errors, 0 files > 500 lines without ADR (`pnpm architecture:check`).
  - Zero I/O in domain verified by package isolation and imports.
- **Plan Advancement:** Task 9.4 complete (`[x]`). `CURRENT_PHASE=9`, `NEXT_TASK=9.5`, `NEXT_TASK_STATUS=READY`.
- **Recommended new-chat instruction:** `Resume PLAN.md at NEXT_TASK 9.5. Authorize the embedded 4-Pillar brief exactly; do not advance into later tasks.`

### Task 9.5 & Phase 9 Exit completion checkpoint — 2026-09-21

- **Scope:** Implemented protected market analysis REST endpoints (`apps/server`), governed MCP operator tools (`packages/ops-mcp`), lazy market HUD/UI inspection components (`apps/web`), Playwright end-to-end evidence inspection tests (`e2e`), and ADR 0059 adhering to PLAN.md §10 Task 9.5 and Phase 9 Exit criteria.
- **Artifacts produced & updated:**
  - `packages/contracts/src/toolSchemas.ts`: Zod schemas `AnalyzeMarketContextToolInputSchema`, `AnalyzeCompetitionToolInputSchema`, `CompareLocationsToolInputSchema`.
  - `packages/contracts/src/toolRegistry.ts`: Registered operator tools `analyze_market_context`, `analyze_competition`, `compare_locations` in `OPERATOR_TOOLS` (11 tools total) scoped to `read.telemetry`.
  - `packages/contracts/src/mcpPresentation.ts`: Presentation policy with standard hints (`readOnlyHint: true`, `idempotentHint: true`, `destructiveHint: false`, `openWorldHint: false`).
  - `apps/server/src/routes/marketAnalysisRoutes.ts`: Mounted `/api/economic/market-analysis`, `/api/economic/competition-analysis`, `/api/economic/location-comparison` with shared governance (`OpsAuthAdapter`, per-tenant rate limits, kill-switch `economic`, budget stasis, `allowLocalSeed: true` policy, and audit intent/outcome logging).
  - `apps/server/test/marketAnalysisRoutes.test.ts`: REST endpoint tests covering happy paths, auth enforcement, rate limiting, kill-switch, and STASIS (8/8 tests passed).
  - `packages/ops-mcp/src/marketAnalysisTools.ts`: Governed MCP handlers executing domain logic via shared tool executor.
  - `packages/ops-mcp/src/httpAdapter.ts`: Tool schema pre-warming (`warmSchemaCache`) reducing 100-request p95 latency from > 800ms to 51.5ms.
  - `packages/ops-mcp/test/marketAnalysisTools.test.ts`: MCP tool execution tests (3/3 tests passed).
  - `apps/web/src/routes/intelligence/formatters.ts`: Non-coercion formatter (`formatEstimate`) preserving disclosure avoidance noise bounds and uncoerced statuses.
  - `apps/web/src/routes/intelligence/MarketContextTab.svelte`: Demographics, business activity, commercial footprint, ODbL 1.0 attribution (`© OpenStreetMap contributors (ODbL 1.0)`), source-linked disagreement banner (`UNRESOLVED_PRESERVED`), and evidence drawer table.
  - `apps/web/src/routes/intelligence/LocationComparisonTab.svelte`: Multi-location comparison matrix with benchmark badges and percentage differentials.
  - `apps/web/src/routes/intelligence/MarketAnalysisInspector.svelte`: Interactive controls, presets, tab switching, and error handling strictly tokenized against `hudTokens.css`.
  - `apps/web/src/routes/intelligence/IntelligenceRoute.svelte`: Mounted `MarketAnalysisInspector` while preserving Cesium decoupling.
  - `e2e/marketAnalysisInspector.spec.ts`: Playwright browser test verifying rendering, non-coercion, ODbL attribution, disagreement banner, evidence drawer, tab switching, and capturing visual screenshot.
  - `docs/adr/0059-protected-market-analysis-apis-mcp-tools-and-lazy-ui.md`: Accepted ADR documenting the protected APIs, MCP tools, and lazy UI architecture.
  - `docs/adr/INDEX.md`: Registered ADR 0059.
  - `RUNBOOK.md`: Added operational guidance for Tasks 9.2–9.5.
- **Verification Evidence & Performance:**
  - Playwright E2E: 17/17 tests passed (all suites green, condition-waits only, zero fixed sleeps).
  - Server unit tests: 29/29 files passed, 284/284 tests passed.
  - MCP tests: 10/10 files passed, 69/69 tests passed.
  - Contract tests: 18/18 files passed, 152/152 tests passed.
  - Performance & Load tests: 100 concurrent MCP discovery/list requests p95 = 51.53ms (ceiling < 300ms); proxy load p95 = 21.88ms.
  - Bundle budgets (`pnpm check:budgets`): PASSED (Total JS Gzip 1249.11 KB <= 3600 KB ceiling; lazy `IntelligenceRoute` chunk 7.38 KB gzip <= 25 KB ceiling).
  - Biome lint (`pnpm lint`): 0 errors across 391 files.
  - TypeScript (`pnpm turbo run typecheck`): 19/19 tasks clean across monorepo.
  - Architecture check (`pnpm architecture:check`): 0 errors, 0 files > 500 lines without ADR.
  - Active Documentation Guard (`pnpm docs:check`): 0 errors across 79 doc files and 920 paths.
  - Doc tests (`pnpm docs:test`): 17/17 tests passed.
- **Plan Advancement:** Task 9.5 and Phase 9 Exit complete (`[x]`). `CURRENT_PHASE=10`, `NEXT_TASK=10.1`, `NEXT_TASK_STATUS=READY`.

### Task 10.1 completion checkpoint — 2026-09-24

- **Scope:** Implemented BLS OEWS (Occupational Employment and Wage Statistics) and LAU (Local Area Unemployment Statistics) boundary contracts, pure domain variable dictionaries, zero-coercion estimate parsers, series ID builders/parsers, synthetic seed fixtures, strict anti-PII defense, registered vs unregistered rate limits, and provider adapters adhering to PLAN.md §10 Task 10.1 and ADR 0060.
- **Artifacts produced & updated:**
  - `packages/contracts/src/blsOews.ts`: Zod schemas for SOC codes (`BlsSocCodeSchema`), variable definitions, dictionaries, queries, registered/unregistered request limits (`BLS_API_LIMITS_UNREGISTERED`, `BLS_API_LIMITS_REGISTERED`), and `BLS_OEWS_ANNUAL_STATISTICAL_DISCLAIMER`.
  - `packages/contracts/src/blsLau.ts`: Zod schemas for LAU measures (`03`, `04`, `05`, `06`), variable definitions, dictionaries, monthly periods (`M01`–`M12`, `M13`), canonical 17-character series IDs (`BlsLauSeriesIdSchema`), and `BLS_LAU_MONTHLY_STATISTICAL_DISCLAIMER`.
  - `packages/contracts/src/index.ts`: Re-exported BLS OEWS and LAU contracts.
  - `packages/contracts/test/blsContracts.test.ts`: Contract unit tests verifying SOC codes, measure codes, periods, series IDs, rate limits, disclaimers, and anti-PII defense (6/6 tests passed).
  - `packages/economic/src/blsOewsDictionary.ts`: Pure domain dictionary (`BLS_OEWS_VARIABLE_DICTIONARY_V1`), lookups, geography/SOC validation, and zero-coercion parser (`parseOewsRawEstimate`) preserving top-coded wage limits and data quality suppression (RSE > 50%).
  - `packages/economic/src/blsLauDictionary.ts`: Pure domain dictionary (`BLS_LAU_VARIABLE_DICTIONARY_V1`), lookups, geography validation, deterministic series ID builder (`buildLauSeriesId`), parser (`parseLauSeriesId`), and zero-coercion parser (`parseLauRawEstimate`).
  - `packages/economic/src/index.ts`: Re-exported BLS OEWS and LAU dictionaries.
  - `packages/economic/test/blsOewsDictionary.test.ts`: Unit and fast-check property tests for OEWS dictionary, lookups, geography/SOC validation, and zero-coercion parser (10/10 tests passed).
  - `packages/economic/test/blsLauDictionary.test.ts`: Unit and fast-check property tests for LAU dictionary, series ID round-trips, and zero-coercion parser (8/8 tests passed).
  - `packages/providers/src/blsOews.ts`: `BlsOewsAdapter` with default seed mode (`bls-oews-synthetic-v1.json`), dual indexing by geography and SOC code, anti-PII defense (`BlsPiiIngestionError`), rate limit enforcement (`BlsRateLimitExceededError`), kill-switch (`GEV_BLS_OEWS_ENABLED`), and convenience query methods.
  - `packages/providers/src/blsLau.ts`: `BlsLauAdapter` with default seed mode (`bls-lau-synthetic-v1.json`), indexing by geography, period, and measure, anti-PII defense (`BlsLauPiiIngestionError`), rate limit enforcement, kill-switch (`GEV_BLS_LAU_ENABLED`), and convenience query methods.
  - `packages/providers/src/index.ts`: Re-exported BLS adapters.
  - `packages/providers/test/blsOews.test.ts`: Unit, anti-PII, rate limit, seed mode, kill switch, and query benchmark tests (11/11 tests passed).
  - `packages/providers/test/blsLau.test.ts`: Unit, anti-PII, rate limit, seed mode, kill switch, and query benchmark tests (10/10 tests passed).
  - `fixtures/bls-oews-synthetic-v1.json`: Enriched with hourly median wages, percentile distributions (10th, 90th), top-coded suppression (Chief Executives 11-1011), and Texas state records.
  - `fixtures/bls-lau-synthetic-v1.json`: Enriched with June 2026 prior month data, Austin CBSA (12420) records, and Texas state (48) records.
  - `docs/adr/0060-bls-oews-and-lau-workforce-adapters-architecture.md`: Accepted ADR documenting the architecture.
  - `docs/adr/INDEX.md`: Registered ADR 0060.
  - `RUNBOOK.md`: Added Section 16 covering operational procedures, anti-PII boundaries, suppression preservation, and BLS request limits.
- **Verification Evidence & Performance:**
  - Query latency benchmarks: BLS OEWS query latency p50=0.027ms, p95=0.066ms; BLS LAU query latency p50=0.027ms, p95=0.060ms (both far below the < 50ms p95 threshold).
  - Unit & Property tests: 100% green across all packages (contracts 158/158, economic 136/136, providers 113/113, core 73/73, server 284/284, cesium-kit 17/17, ops-mcp 69/69, security 39/39; 18/18 turbo test tasks successful).
  - TypeScript: 19/19 tasks clean across monorepo (`pnpm turbo run typecheck`).
  - Biome lint: 0 errors across 402 files (`pnpm lint`).
  - Architecture check: 0 errors, 0 files > 500 lines without ADR (`pnpm architecture:check`).
  - Active Documentation Guard (ADG): 81 doc files, 983 paths, 42 symbols, 0 errors (`pnpm docs:check`).
  - Doc tests: 17/17 tests passed (`pnpm docs:test`).
  - Bundle budgets: all within limits (`pnpm check:budgets`).
- **Plan Advancement:** Task 10.1 complete (`[x]`). `CURRENT_PHASE=10`, `NEXT_TASK=10.2`, `NEXT_TASK_STATUS=READY`.
- **Recommended new-chat instruction:** `Resume PLAN.md at NEXT_TASK 10.2. Authorize the embedded 4-Pillar brief exactly; do not advance into later tasks.`

### Task 10.2 completion checkpoint — 2026-09-24

- **Scope:** Implemented pure domain workforce analysis engine (`packages/economic`), protected REST APIs (`apps/server`), governed MCP operator tool (`packages/ops-mcp`), lazy workforce HUD/UI inspection components in `/#/intelligence` (`apps/web`), contract Zod schemas (`packages/contracts`), synthetic fixtures, Playwright verification, ADR 0061, and RUNBOOK Section 17 adhering to PLAN.md §10 Task 10.2, ADR 0052, ADR 0060, and ADR 0061.
- **Artifacts produced & updated:**
  - `packages/contracts/src/workforceAnalysis.ts`: Zod schemas for `WorkforceAnalysisInputSchema`, `WorkforceAnalysisResultSchema`, `WorkforceWageDifferentialSummarySchema`, `WorkforceOccupationalSpecializationSchema`, `WorkforceConcentrationMetricSchema`, `WorkforceUnemploymentSummarySchema`, anti-PII defense (`guardNoPii`), and `WORKFORCE_LABOR_MARKET_SIGNAL_DISCLAIMER`.
  - `packages/contracts/src/toolSchemas.ts`: Schema for `analyze_workforce_context` operator tool.
  - `packages/contracts/src/toolRegistry.ts`: Registered `analyze_workforce_context` with telemetry scope in tool definitions.
  - `packages/contracts/src/mcpPresentation.ts`: Registered `analyze_workforce_context` presentation mapping.
  - `packages/contracts/src/index.ts`: Re-exported workforce analysis contracts.
  - `packages/contracts/test/workforceAnalysisContracts.test.ts`: Contract unit tests verifying input/output schemas, anti-PII guards, and disclaimer formatting (12/12 tests passed).
  - `packages/economic/src/workforceAnalysis.ts`: Pure domain workforce analysis engine (433 lines, strictly < 500 lines) with wage percentile analysis, reciprocal annual/hourly wage conversion (standard 2,080 annual work hours), 90/10 and 75/25 wage dispersion ratios, occupational specialization (location quotient), occupational HHI concentration metric, LAU monthly unemployment dynamics, and source-linked disagreement detection.
  - `packages/economic/src/index.ts`: Re-exported `analyzeWorkforceContext`.
  - `packages/economic/test/workforceAnalysis.test.ts`: Unit, fast-check property, and amortized benchmark tests (10/10 tests passed; p50=1.077ms, p95=1.891ms, far below the 15ms ceiling).
  - `fixtures/bls-oews-synthetic-v1.json`: Enriched synthetic fixture dataset (25 records) including national baseline (`nation: US`), All Occupations benchmark (`00-0000`), Registered Nurses (`29-1141`), and hourly percentiles (`H_PCT10`, `H_PCT25`, `H_PCT75`, `H_PCT90`).
  - `apps/server/src/routes/workforceAnalysisRoutes.ts`: Protected REST routes (`/api/economic/workforce-analysis` and `/api/economic/workforce/analyze`) with `opsAuth`, tenant isolation, STASIS check, rate limiting, audit logging (`audit.intent` before, `audit.outcome` after), geographic resolution (`resolveWorkforceOewsGeography`, `resolveWorkforceLauGeography`), and evidence deduplication.
  - `apps/server/src/routes/economic.ts`: Mounted workforce analysis routes under `/economic`.
  - `apps/server/test/workforceAnalysisRoutes.test.ts`: Route tests for authentication, tenant isolation, STASIS lockdown, rate limiting, and analysis computation (7/7 tests passed).
  - `packages/ops-mcp/src/workforceAnalysisTools.ts`: Governed MCP operator tool `analyze_workforce_context` with STASIS check, kill-switch (`GEV_WORKFORCE_ANALYSIS_ENABLED`), geographic resolution, and evidence deduplication.
  - `packages/ops-mcp/src/tools.ts`: Registered `analyze_workforce_context` in MCP server router.
  - `packages/ops-mcp/test/workforceAnalysisTools.test.ts`: MCP tool tests covering success, STASIS rejection, kill-switch rejection, and evidence deduplication (4/4 tests passed).
  - `apps/web/src/routes/intelligence/WorkforceTab.svelte`: 376-line HUD inspection component strictly using design tokens from `docs/DESIGN.md`, rendering statutory Labor-Market Signal Banner, unemployment rate comparison, wage percentiles table with non-coercion, occupational specialization (LQ) badge, and inspectable evidence drawer.
  - `apps/web/src/routes/intelligence/MarketAnalysisInspector.svelte`: Added tab button `#tab-btn-workforce`, SOC presets selector `#workforce-inspector-soc-select`, and reactive dispatch.
  - `apps/web/src/routes/intelligence/economicModulesData.ts`: Advanced Phase 10 status to `INSPECTION READY`.
  - `e2e/workforceAnalysisInspector.spec.ts`: Playwright browser test verifying tab switching, SOC preset selection, labor-market signal banner, non-coercion of suppressed wages, evidence drawer, and capturing visual screenshot.
  - `docs/adr/0061-workforce-analysis-engine-api-mcp-ui-architecture.md`: Accepted ADR documenting the architecture.
  - `docs/adr/INDEX.md`: Registered ADR 0061.
  - `RUNBOOK.md`: Added Section 17 covering workforce analysis operational procedures, labor-market signal disclaimers, and PII protection boundaries.
- **Verification Evidence & Performance:**
  - Workforce analysis execution benchmark: p50=1.077ms, p95=1.891ms (threshold < 15ms p95).
  - Playwright E2E: 100% green with condition-waits only; screenshot captured and verified.
  - Unit & Property tests: 100% green across all packages (contracts 170/170, economic 146/146, providers 113/113, core 73/73, server 291/291, cesium-kit 17/17, ops-mcp 73/73, security 39/39; 18/18 turbo test tasks successful).
  - TypeScript: 19/19 tasks clean across monorepo (`pnpm turbo run typecheck`).
  - Biome lint: 0 errors across 408 files (`pnpm lint`).
  - Architecture check: 0 errors, 0 files > 500 lines without ADR (`pnpm architecture:check`).
  - Active Documentation Guard (ADG): 82 doc files, 1002 paths, 42 symbols, 0 errors (`pnpm docs:check`).
  - Doc tests: 17/17 tests passed (`pnpm docs:test`).
  - Bundle budgets: all within limits (`pnpm check:budgets`).
- **Plan Advancement:** Task 10.2 complete (`[x]`). `CURRENT_PHASE=10`, `NEXT_TASK=10_EXIT`, `NEXT_TASK_STATUS=READY`.
- **Recommended new-chat instruction:** `Resume PLAN.md at NEXT_TASK 10_EXIT. Authorize the embedded 4-Pillar brief exactly; do not advance into later tasks.`

### Phase 10 Exit Gate certification checkpoint — 2026-09-26

- **Scope:** Certified Phase 10 Exit Gate adhering to PLAN.md §10 Task 10 exit, ADR 0060, and ADR 0061 via dedicated end-to-end integration and boundary certification test suite `apps/server/test/phase10ExitGate.test.ts`.
- **Artifacts produced & updated:**
  - `apps/server/test/phase10ExitGate.test.ts`: 483-line dedicated Phase 10 exit gate certification test suite covering:
    1. Exact BLS OEWS and LAU series/occupation/area/period identifiers: verified canonical series ID generation (`buildLauSeriesId`) and constituent parsing (`parseLauSeriesId`) for CBSA (`LAUMT124200000003`) and County (`LAUCN484530000006`), SOC code format `XX-XXXX`, monthly periods `M01-M13`.
    2. Comprehensive Anti-PII defense: complete rejection of employee/applicant PII across all boundaries: contracts (`checkForWorkerPii` across all `PROHIBITED_WORKER_PII_FIELDS`), query schema superRefine, provider adapters (`BlsOewsAdapter`, `BlsLauAdapter`), pure workforce analysis engine (`analyzeWorkforceContext`), protected REST endpoints (`/api/economic/workforce-analysis`), and governed MCP operator tool (`analyze_workforce_context`).
    3. Non-coercion of suppressed estimates and statutory disclaimers: verified suppressed estimates (`statutory_wage_cap`, `not_disclosed`, `disclosure_avoidance`) never coerce to zero, ratio calculations preserve suppression, and mandatory statutory disclaimers (`WORKFORCE_LABOR_MARKET_SIGNAL_DISCLAIMER`, `ECONOMIC_LEGAL_DISCLAIMER`, `BLS_OEWS_ANNUAL_STATISTICAL_DISCLAIMER`, `BLS_LAU_MONTHLY_STATISTICAL_DISCLAIMER`) are attached.
    4. Pure workforce analysis engine invariants & source-linked disagreement detection: monotonic wage percentile progression (p10 <= p50 <= p90), dispersion ratios bounds (90/10 >= 1.0, 75/25 >= 1.0), occupational specialization (LQ > 0), occupational concentration (HHI in [0, 10000]), and structured divergence preservation between annual benchmark and monthly trends.
    5. Multi-tenant governance, STASIS lockdown, and zero persistence outside WAL: unauthenticated requests rejected with 401, cross-tenant header mismatch rejected with 403, active STASIS lockdown returns 423, zero database tables created outside SQLite WAL, and atomic `audit.intent` and `audit.outcome` entries written for each analysis request.
    6. Governed MCP operator tool parity: `analyze_workforce_context` execution via MCP operator context, tenant-scoped audit logging, and STASIS lockdown halting.
    7. Performance thresholds: pure workforce analysis execution latency p95 = 0.025ms (far below the 15ms ceiling across 500 iterations), fixture parsing latency p95 < 1ms across all synthetic datasets, and zero live external network calls under `GEV_SEED_MODE=1`.
  - `packages/contracts/src/workforceAnalysis.ts`: Aligned `checkForWorkerPii` with `PROHIBITED_WORKER_PII_FIELDS` from `blsOews.ts` for unified cross-boundary protection.
  - `e2e/intelligenceRoute.spec.ts`: Updated roadmap card assertion to expect `INSPECTION READY` for Phase 10.
  - `packages/economic/test/economicFixtures.test.ts`: Amortized CFS scheduler preemption with tuned warm-up and batching to eliminate CI false-positive timing jitter.
- **Verification Evidence & Performance:**
  - Phase 10 Exit Gate suite: 7/7 tests passed (`pnpm --filter @gev/server test phase10ExitGate`).
  - Playwright E2E: 100% green (`workforceAnalysisInspector.spec.ts`, `intelligenceRoute.spec.ts`, `marketAnalysisInspector.spec.ts`).
  - Unit & Property tests: 100% green across all packages (41/41 turbo tasks successful).
  - TypeScript: clean across monorepo (`pnpm turbo run typecheck`).
  - Biome lint: clean across monorepo (`pnpm lint`).
  - Architecture check: clean (`pnpm architecture:check`).
  - Active Documentation Guard (ADG): 82 doc files, 1,095 paths, 42 symbols, 0 errors (`pnpm docs:check`).
  - Doc tests: 17/17 tests passed (`pnpm docs:test`).
- **Plan Advancement:** Phase 10 complete (`[x] 10 exit`). Advanced to `CURRENT_PHASE=11`, `NEXT_TASK=11.1`, `NEXT_TASK_STATUS=READY`.
- **Recommended new-chat instruction:** `Resume PLAN.md at NEXT_TASK 11.1. Authorize the embedded 4-Pillar brief exactly; do not advance into later tasks.`

### Task 11.1 Implementation & Verification Checkpoint — 2026-09-26

- **Scope:** Implemented and verified FEMA NRI and NFHL products from official service catalogs adhering to PLAN.md §10 Task 11.1, ADR 0035, ADR 0050, ADR 0052, and ADR 0062.
- **Artifacts produced & updated:**
  - `packages/contracts/src/fema.ts`: Strict Zod contracts for FEMA NRI (18 hazard types, composite scores, qualitative risk ratings, EAL totals, query schema, screening disclaimer) and NFHL (flood zones A, AE, AH, AO, AR, A99, V, VE, X, D, risk categories, bounding box, flood hazard features, summary schema, advisory disclaimer).
  - `packages/contracts/test/femaContracts.test.ts`: Contract round-trip and non-coercion validation tests (8/8 tests passed).
  - `packages/economic/src/femaNriVariables.ts`: Pure zero-I/O definitions of 18 hazard variables, EAL totals, SoVI, and BRIC (`FEMA_NRI_VARIABLES_V1` and `FEMA_NRI_VARIABLE_DICTIONARY_V1`).
  - `packages/economic/src/femaDictionary.ts`: Pure spatial and statistical domain functions (`validateFemaNriGeography`, `classifyNfhlFloodRisk`, `parseNriRiskRating`, `parseNriRawEstimate`, `parseNfhlStaticBfe`, `parseNfhlDepth`).
  - `packages/economic/test/femaDictionary.test.ts`: Fast-check property and unit tests for FEMA dictionaries and non-coercion invariants (8/8 tests passed).
  - `fixtures/fema-nri-synthetic-v1.json`: Comprehensive synthetic seed fixture containing composite risk scores, EAL totals, SoVI, BRIC, riverine flooding, wildfire, earthquake, and not-applicable inland tsunami ratings across Travis County and Census Tract 48453000101.
  - `fixtures/fema-nfhl-synthetic-v1.json`: Strict economic evidence fixture dataset for NFHL flood determinations.
  - `fixtures/fema-nfhl-features-synthetic-v1.json`: Raw NFHL DFIRM features containing Lady Bird Lake Zone AE with BFE 432.0 NAVD88, Shoal Creek 500-year Zone X, minimal Zone X, and unstudied Zone D in Western Travis County.
  - `packages/providers/src/femaNri.ts`: `FemaNriAdapter` with seed mode loading, geography indexing, screening disclaimer, kill switch (`GEV_FEMA_NRI_ENABLED`), convenience queries, and pinned-fetch live integration.
  - `packages/providers/src/femaNfhl.ts`: `FemaNfhlAdapter` with seed mode loading, spatial point-in-bbox / bbox-intersection queries, dominant zone prioritization (SFHA > 500-yr > Zone D > minimal), non-coercion of Zone D and null BFEs, advisory disclaimer, kill switch (`GEV_FEMA_NFHL_ENABLED`), and pinned-fetch ArcGIS MapServer integration.
  - `packages/providers/test/femaNri.test.ts`: Unit and benchmark tests for `FemaNriAdapter` (9/9 passed; query latency p95 < 0.1ms).
  - `packages/providers/test/femaNfhl.test.ts`: Unit and benchmark tests for `FemaNfhlAdapter` (10/10 passed; query latency p95 < 0.1ms).
  - `docs/adr/0062-fema-nri-and-nfhl-adapters-architecture.md`: Documented architecture decision and registered in `docs/adr/INDEX.md`.
  - `RUNBOOK.md`: Added Section 18 for FEMA NRI and NFHL operations, non-coercion of Zone D and absent BFEs, and mandatory screening/advisory disclaimers.
- **Verification Evidence & Performance:**
  - `@gev/contracts` test suite: 21 files, 173 tests passed.
  - `@gev/economic` test suite: 19 files, 150 tests passed.
  - `@gev/providers` test suite: 20 files, 132 tests passed.
  - `@gev/server` test suite: 31 files, 296 tests passed.
  - Full typecheck and linting: 31/31 turbo tasks successful, 0 errors.
  - Active Documentation Guard (ADG): 83 doc files, 1,118 paths, 42 symbols, 0 errors (`pnpm docs:check`).
  - Doc tests: 17/17 tests passed (`pnpm docs:test`).
  - Architecture check: clean (`pnpm architecture:check`).
- **Plan Advancement:** Task 11.1 complete (`[x] 11.1`). Advanced to `CURRENT_PHASE=11`, `NEXT_TASK=11.2`, `NEXT_TASK_STATUS=READY`.
- **Recommended new-chat instruction:** `Resume PLAN.md at NEXT_TASK 11.2. Authorize the embedded 4-Pillar brief exactly; do not advance into later tasks.`

### Task 11.2 Implementation & Verification Checkpoint — 2026-09-27

- **Scope:** Implemented USGS 3DEP Elevation Point Query Service (EPQS) adapter, vertical datum and unit contracts, pure conversions, non-coercion invariants, and synthetic seed fixtures adhering to PLAN.md §10 Task 11.2, ADR 0035, ADR 0050, ADR 0052, and ADR 0063.
- **Artifacts produced & updated:**
  - `packages/contracts/src/usgs3dep.ts`: Strict Zod contracts for USGS 3DEP and EPQS (vertical datums NAVD88/NAD83/WGS84, horizontal datum NAD83/WGS84, units Meters/Feet, raw EPQS response wire parser, normalized point query, batch query cap of 100, elevation point result with non-coercion superRefinements, terrain slope result with two-point provenance, synthetic fixture dataset schema, and mandatory `USGS_3DEP_ADVISORY_DISCLAIMER` with Cesium geoid undulation compensation notice).
  - `packages/contracts/test/usgs3depContracts.test.ts`: Contracts test suite verifying schema validation, non-coercion of `-1000000` to available/0.0 sea level, coordinate bounds, batch query limits, slope schema, and datums (8/8 tests passed).
  - `fixtures/usgs-3dep-synthetic-v1.json`: Deterministic synthetic seed fixture containing mountain terrain (Boulder, CO: 1630.5m), coastal plain (Miami, FL: 2.1m), below-sea-level land (Badwater Basin, Death Valley, CA: -86.0m), shoreline benchmark (Monterey Bay, CA: 0.0m), inland plain (Chicago, IL: 181.0m), mountain summit (Mount Elbert, CO: 4401.2m), and off-coverage ocean points (Atlantic and Pacific oceans: -1000000 unavailable).
  - `packages/economic/src/usgs3depConversions.ts`: Pure zero-I/O module for international foot/meter conversions (`metersToFeet`, `feetToMeters`, `convertElevationEstimate`), coordinate bounds validation, EPQS endpoint validator strictly rejecting `pqs.php`, non-coercion raw parser (`parseUsgsRawElevation`), discrete threshold cutover (`-999998` vs `-999999`), and terrain slope engine (`haversineDistanceMeters`, `calculateTerrainSlope`, `USGS_3DEP_MIN_SLOPE_BASELINE_METERS`).
  - `packages/economic/src/sourceRegistry.ts`: Advanced `usgs-3dep` status from `planned` to `seed` with `seed_fixture_id: 'usgs-3dep-synthetic-v1'`.
  - `packages/economic/test/usgs3depConversions.test.ts`: Unit and fast-check property tests verifying round-trip invertibility, bounds rejection, `pqs.php` rejection, non-coercion invariants, discrete threshold cutovers, minimum slope baseline noise filtering, and slope metrics (17/17 tests passed).
  - `packages/providers/src/usgs3dep.ts`: `Usgs3DepAdapter` implementing seed-mode fixture replay, nearest-neighbor matching (< 0.2 deg), non-coercion of off-coverage coordinates to unavailable, terrain slope calculation (`getSlope`), kill switch (`GEV_USGS_3DEP_ENABLED`), seed mode enforcement (`GEV_SEED_MODE=1`), batch bounds, and pinned-fetch live integration using modern EPQS REST endpoint with SSRF allowlists and custom Dispatcher injection.
  - `packages/providers/test/usgs3dep.test.ts`: Adapter test suite covering seed mode elevation queries, negative land elevations, shoreline zero elevation, off-coverage non-coercion, unit conversion, batch queries, terrain slope, kill switch, seed mode violation, pinned-fetch MockAgent live integration, SSRF rejection, upstream 503 error handling, and performance benchmark (16/16 tests passed).
  - `docs/adr/0063-usgs-3dep-elevation-adapter-architecture.md`: Documented architecture decision and registered in `docs/adr/INDEX.md`.
  - `RUNBOOK.md`: Added Section 19 documenting USGS 3DEP EPQS operations, non-coercion laws, unit conversions, screening disclaimers, and NAVD88 orthometric vs Cesium WGS84 ellipsoidal geoid undulation rules.
- **Verification Evidence & Performance:**
  - `@gev/contracts` test suite: 22 files, 144 tests passed.
  - `@gev/economic` test suite: 20 files, 168 tests passed.
  - `@gev/providers` test suite: 21 files, 148 tests passed.
  - EPQS query latency benchmark: p50=0.071ms, p95=0.249ms (threshold < 25ms p95).
  - Monorepo typecheck: 19/19 tasks successful, 0 errors (`pnpm turbo run typecheck`).
  - Biome check on modified files: 0 errors, 0 warnings.
  - Architecture check: clean, 0 files > 500 lines without ADR (`pnpm architecture:check`).
  - Active Documentation Guard (ADG): 84 doc files, 1,174 paths, 42 symbols, 0 errors (`pnpm docs:check`).
- **Plan Advancement:** Task 11.2 complete (`[x] 11.2`). Advanced to `CURRENT_PHASE=11`, `NEXT_TASK=11.3`, `NEXT_TASK_STATUS=READY`.
- **Recommended new-chat instruction:** `Resume PLAN.md at NEXT_TASK 11.3. Authorize the embedded 4-Pillar brief exactly; do not advance into later tasks.`

### Task 11.3 Implementation & Verification Checkpoint — 2026-11-12

- **Branch:** `codex/task-11-3-epa-aqs`
- **Scope:** Implemented EPA Air Quality System (AQS) historical regulatory monitoring contracts, criteria pollutant dictionary (O3, PM2.5, PM10, CO, NO2, SO2), monitoring site and quarterly/annual summary schemas, synthetic seed fixtures, pure non-coercion helpers, and governed `pinnedFetch` adapter adhering to PLAN.md §10 Task 11.3, ADR 0035, ADR 0050, ADR 0052, and ADR 0064.
- **Artifacts produced & updated:**
  - `packages/contracts/src/epaAqs.ts` (350 lines) & `packages/contracts/src/index.ts`: Strict Zod schemas for criteria pollutant symbols/codes, `SS-CCC-NNNN` monitoring sites, quarterly/annual summaries, pollutant coverage, raw EPA AQS API wire responses, synthetic fixtures, `data_classification: 'historical_regulatory_monitoring'`, `is_real_time: false`, `EPA_AQS_HISTORICAL_DISCLAIMER`, and non-coercion `superRefine` laws.
  - `packages/contracts/test/epaAqsContracts.test.ts`: Contracts tests verifying schemas, site ID consistency, non-coercion invariants, and disclaimer/classification literals (6/6 tests passed).
  - `packages/economic/src/epaAqsDictionary.ts` (353 lines) & `packages/economic/src/index.ts`: Pure zero-I/O `EPA_AQS_PARAMETERS_V1` dictionary, AirNow endpoint prohibition (`validateEpaAqsEndpoint`), geography validator, non-coercion parser (`parseEpaAqsMeasurement`), `createUnmonitoredEpaAqsSummary`, `summarizeEpaAqsPollutantCoverage`, and spatial matching (`matchesSiteGeography`).
  - `packages/economic/src/sourceRegistry.ts`: Advanced `epa-aqs` status from `planned` to `seed` with `seed_fixture_id: 'epa-aqs-synthetic-v1'`.
  - `packages/economic/test/epaAqsDictionary.test.ts` & `packages/economic/test/sourceRegistry.test.ts`: Unit and `fast-check` property tests verifying criteria parameter lookups, AirNow rejection, zero-coercion preservation, spatial matching, and registry state (8/8 and 4/4 tests passed).
  - `fixtures/epa-aqs-synthetic-v1.json`: Deterministic synthetic seed fixture covering five US metropolitan sites (Austin TX, Los Angeles CA, Chicago IL, Phoenix AZ, Denver CO) with partial pollutant coverage, quarterly outages (`observation_count: 0`), and valid `0.0` monitored readings.
  - `packages/providers/src/epaAqs.ts` (407 lines), `packages/providers/src/epaAqsWire.ts` (177 lines), & `packages/providers/src/index.ts`: `EpaAqsAdapter` enforcing `GEV_EPA_AQS_ENABLED` kill switch, `GEV_SEED_MODE=1` default, AirNow prohibition (`EpaAqsAirNowScopeError`), explicit unmonitored pollutant placeholders, `pinnedFetch` SSRF host/path allowlists (`aqs.epa.gov/data/api`), and credential redaction on errors.
  - `packages/providers/test/epaAqs.test.ts`: Adapter tests covering seed queries, unmonitored non-coercion, outage vs valid `0.0` distinction, kill switch, AirNow rejection, `MockAgent` live `pinnedFetch`, SSRF/credential redaction, and latency benchmark (11/11 tests passed).
  - `docs/adr/0064-epa-aqs-historical-monitoring-adapter-architecture.md` & `docs/adr/INDEX.md`: Accepted ADR 0064 and indexed.
  - `RUNBOOK.md`: Added `epa-aqs-synthetic-v1.json` and Section 23 documenting EPA AQS operational invariants.
- **Verification Evidence & Performance:**
  - `@gev/contracts` test suite: 23 files, 187 tests passed (`pnpm --filter @gev/contracts test`).
  - `@gev/economic` test suite: 21 files, 183 tests passed (`pnpm --filter @gev/economic test`).
  - `@gev/providers` test suite: 22 files, 159 tests passed (`pnpm --filter @gev/providers test`).
  - EPA AQS seed-mode query latency benchmark (N=100): p50=0.508ms, p95=11.381ms (threshold < 25ms p95).
  - Monorepo typecheck: 19/19 turbo tasks successful, 0 errors (`pnpm turbo run typecheck`).
  - Biome check on modified/created files: 12 files checked, 0 errors.
  - Architecture check: clean, 0 large files (`pnpm architecture:check`).
  - Active Documentation Guard (ADG) and doc tests: verified after `MASTER_PLAN_V3.md` synchronization (`pnpm docs:check` & `pnpm docs:test`).
- **Remaining Risks / Open Notes:** Live EPA AQS API execution remains unverified against the remote upstream server (tested via `MockAgent` under `GEV_SEED_MODE=1` per PLAN.md §2 Principle 4) and requires `GEV_EPA_AQS_EMAIL` + `GEV_EPA_AQS_API_KEY` when authorized.
- **Plan Advancement:** Task 11.3 complete (`[x] 11.3`). Advanced to `CURRENT_PHASE=11`, `NEXT_TASK=11.4`, `NEXT_TASK_STATUS=READY`.
- **Recommended new-chat instruction:** `Resume PLAN.md at NEXT_TASK 11.4. Authorize the embedded 4-Pillar brief exactly; do not advance into later tasks.`

### Task 11.4 Implementation & Verification Checkpoint — 2026-11-12

- **Branch:** `codex/task-11-4-dot-bts-site-risk` (branched after commit `6e2c399` for Task 11.3)
- **Scope:** Implemented DOT/BTS transportation accessibility context contracts, synthetic seed fixture, `pinnedFetch` adapter (`GEV_DOT_BTS_ENABLED`), and pure multi-source site-risk screening engine (`assessSiteRisk`) combining FEMA NRI/NFHL, USGS 3DEP, EPA AQS, and DOT/BTS with strict separation of current operational alerts vs. long-term structural hazards, explicit source product/vintage/geography attribution, and mandatory non-definitive screening disclaimers adhering to PLAN.md §10 Task 11.4, ADR 0035, ADR 0050, ADR 0052, and ADR 0065.
- **Artifacts produced & updated:**
  - `packages/contracts/src/dotBts.ts` (150 lines), `packages/contracts/src/siteRisk.ts` (118 lines), & `packages/contracts/src/index.ts`: Strict Zod schemas for DOT/BTS accessibility metrics (`DotBtsAccessibilityRecordSchema` blocking `available` status on uncovered geographies), raw Socrata wire parsing, `DOT_BTS_SCREENING_DISCLAIMER`, `SiteRiskAssessmentResultSchema` (`is_definitive_advice: false`, `SITE_RISK_SCREENING_DISCLAIMER`, strict separation between `long_term_hazards` and `current_operational_alerts`, and zero-signal `insufficient_data` enforcement).
  - `packages/contracts/test/dotBtsSiteRiskContracts.test.ts`: Contracts tests verifying non-coercion and disclaimer invariants (3/3 tests passed).
  - `packages/economic/src/dotBtsDictionary.ts` (196 lines), `packages/economic/src/siteRiskAnalysis.ts` (432 lines), & `packages/economic/src/index.ts`: Pure zero-I/O DOT/BTS validators/classifiers (`parseDotBtsMeasurement`, `classifyDotBtsAccessibilityTier`, `classifyDotBtsFreightExposure`, `matchesDotBtsGeography`) and `assessSiteRisk` multi-source screening engine.
  - `packages/economic/src/sourceRegistry.ts`: Advanced `dot-bts-access` status from `planned` to `seed` with `seed_fixture_id: 'dot-bts-synthetic-v1'`.
  - `packages/economic/test/siteRiskAnalysis.test.ts` & `packages/economic/test/sourceRegistry.test.ts`: Unit and `fast-check` property tests verifying zero-coercion, current-alert vs. long-term-hazard separation, multi-source gap reporting, and registry state (5/5 and 4/4 tests passed).
  - `fixtures/dot-bts-synthetic-v1.json`: Deterministic synthetic DOT/BTS accessibility fixture across four metro counties plus an uncovered remote Alaska county (`is_covered: false`).
  - `packages/providers/src/dotBts.ts` (285 lines) & `packages/providers/src/index.ts`: `DotBtsAdapter` enforcing `GEV_DOT_BTS_ENABLED`, `GEV_SEED_MODE=1`, and SSRF-allowlisted `pinnedFetch` (`data.bts.gov/resource`).
  - `packages/providers/test/dotBts.test.ts`: Adapter tests covering seed queries, uncovered non-coercion, kill switch, seed mode violation, `MockAgent` live `pinnedFetch`, SSRF rejection, and query latency benchmark (4/4 tests passed).
  - `docs/adr/0065-dot-bts-accessibility-and-site-risk-screening-architecture.md` & `docs/adr/INDEX.md`: Accepted ADR 0065 and indexed.
  - `RUNBOOK.md`: Added `dot-bts-synthetic-v1.json` and Section 24 documenting DOT/BTS accessibility and site-risk screening operations.
- **Verification Evidence & Performance:**
  - `@gev/contracts` test suite: 24 files, 190 tests passed (`pnpm --filter @gev/contracts test`).
  - `@gev/economic` test suite: 22 files, 188 tests passed (`pnpm --filter @gev/economic test`).
  - `@gev/providers` test suite: 23 files, 163 tests passed (`pnpm --filter @gev/providers test`).
  - DOT/BTS seed-mode query latency benchmark (N=100): p50=0.133ms, p95=0.334ms (threshold < 25ms p95).
  - Monorepo typecheck: 19/19 turbo tasks successful, 0 errors (`pnpm turbo run typecheck`).
  - Biome check on modified/created files: 13 files checked, 0 errors, 0 warnings.
  - Architecture check: clean, 0 large files (`pnpm architecture:check`).
  - Active Documentation Guard (ADG) and doc tests: verified after `MASTER_PLAN_V3.md` synchronization (`pnpm docs:check` & `pnpm docs:test`).
- **Plan Advancement:** Task 11.4 complete (`[x] 11.4`). Advanced to `CURRENT_PHASE=11`, `NEXT_TASK=11_EXIT`, `NEXT_TASK_STATUS=READY`.
- **Recommended new-chat instruction:** `Resume PLAN.md at NEXT_TASK 11_EXIT. Authorize the embedded 4-Pillar brief exactly; do not advance into later tasks.`

### Phase 11 Exit Gate Certification Checkpoint — 2026-11-12

- **Branch:** `codex/phase-11-exit-gate` (branched after commit `02e7b88` for Task 11.4)
- **Scope:** Certified Phase 11 Exit Gate (`[x] 11 exit`) across `@gev/contracts`, `@gev/economic`, `@gev/providers`, `@gev/ops-mcp`, `apps/server`, `apps/web`, and `e2e`: explicit source product/vintage/geography attribution across FEMA NRI/NFHL, USGS 3DEP, EPA AQS (historical), and DOT/BTS; strict separation between `current_operational_alerts` and `long_term_hazards`; mandatory non-definitive screening disclaimers (`is_definitive_advice: false`); protected HTTP API (`/api/economic/site-risk`); governed MCP operator tool (`assess_site_risk`); and lazy `/#/intelligence` UI inspection surface (`SiteRiskTab.svelte`).
- **Artifacts produced & updated:**
  - `packages/contracts/src/siteRisk.ts`, `packages/contracts/src/toolSchemas.ts`, `packages/contracts/src/toolRegistry.ts`, `packages/contracts/src/mcpPresentation.ts`, `packages/contracts/test/tools.test.ts`, & `packages/contracts/test/mcpPresentation.test.ts`: Added `SiteRiskAnalysisRequestSchema` and registered `assess_site_risk` across canonical tool registry and MCP presentation policy.
  - `packages/ops-mcp/src/siteRiskTools.ts` (175 lines), `packages/ops-mcp/src/tools.ts`, `packages/ops-mcp/src/index.ts`, `packages/ops-mcp/test/executorParity.test.ts`, & `packages/ops-mcp/test/httpAdapter.test.ts`: Implemented shared `resolveAndAssessSiteRisk` (with per-clock seed adapter caching and parallel queries) and `handleAssessSiteRisk` registered in `MCP_OPERATOR_TOOL_NAMES` (13 tools).
  - `apps/server/src/routes/siteRiskRoutes.ts` (182 lines) & `apps/server/src/routes/economic.ts`: Mounted protected `POST /api/economic/site-risk` route with `opsAuth`, tenant isolation, kill-switch, STASIS 423 guard, rate limiter, and `audit.intent`/`audit.outcome` WAL logging.
  - `apps/server/test/phase11ExitGate.test.ts`, `apps/server/test/mcpAuthorization.test.ts`, & `apps/server/test/mcpHttp.test.ts`: Added 5-part Phase 11 Exit certification suite verifying explicit source product/vintage/geography, alert vs. long-term hazard invariance, non-coercion across 3DEP/AQS/BTS/insufficient-data, tenant isolation + STASIS + atomic audit persistence, and governed MCP parity (5/5 tests passed; N=200 screening benchmark `p95=0.357ms`).
  - `apps/web/src/routes/intelligence/SiteRiskTab.svelte` (285 lines), `apps/web/src/routes/intelligence/MarketAnalysisInspector.svelte` (494 lines), & `apps/web/src/routes/intelligence/economicModulesData.ts`: Added `Site Risk & Access` inspector tab displaying non-definitive disclaimer banner, long-term structural hazards vs. current operational alerts, DOT/BTS accessibility context, and inspectable source attribution & data-gaps drawer; updated Phase 11 card to `INSPECTION READY`.
  - `e2e/siteRiskInspector.spec.ts` & `e2e/intelligenceRoute.spec.ts`: Added Playwright E2E inspection spec and visually verified rendered Playwright output screenshot (site-risk-inspector.png).
- **Verification Evidence & Performance:**
  - Monorepo unit & integration tests: 19/19 turbo tasks successful (`pnpm turbo run test --concurrency=2`); `@gev/server` 32 files, 309 tests passed; `@gev/contracts` 24 files, 191 tests passed; `@gev/economic` 22 files, 188 tests passed; `@gev/providers` 23 files, 163 tests passed; `@gev/ops-mcp` 11 files, 72 tests passed.
  - Phase 11 site-risk screening benchmark (N=200): `p95=0.357ms` (threshold `< 25ms`).
  - Playwright E2E (`siteRiskInspector.spec.ts`, `intelligenceRoute.spec.ts`, `workforceAnalysisInspector.spec.ts`): 5/5 passed with condition-waits only; screenshot visually verified.
  - Monorepo typecheck: 19/19 tasks passed (`pnpm typecheck`).
  - Architecture check: clean, 0 large files (`pnpm architecture:check`).
  - Web bundle budgets: all chunks within limits (`pnpm check:budgets`, `IntelligenceRoute` `12.07 KB` gzip `<= 25 KB`).
  - Active Documentation Guard (ADG) & doc tests: verified after `MASTER_PLAN_V3.md` synchronization (`pnpm docs:check` & `pnpm docs:test`).
- **Plan Advancement:** Phase 11 complete (`[x] 11 exit`). Advanced to `CURRENT_PHASE=12`, `NEXT_TASK=12.1`, `NEXT_TASK_STATUS=READY`.
- **Recommended new-chat instruction:** `Resume PLAN.md at NEXT_TASK 12.1. Authorize the embedded 4-Pillar brief exactly; do not advance into later tasks.`

### Task 12.1 Implementation & Verification Checkpoint — 2026-11-12

- **Branch:** `codex/task-12-1-agent-envelope-lifecycle` (branched after commit `56027f0` for Phase 11 Exit Gate)
- **Scope:** Finalized Port 4 (`CapabilityIssuer`) & Port 5 (`AgentEnvelope`) runtime mapping, Tadpole connection/session lifecycle, identity binding, and least-privilege per-request capability propagation across `@gev/contracts`, `@gev/core`, `@gev/governance`, `@gev/ops-mcp`, and `apps/server`, adhering to PLAN.md §10 Task 12.1, OQ-1 (ADR 0032), and ADRs 0031, 0038, 0041–0043.
- **Artifacts produced & updated:**
  - `packages/contracts/src/agentEnvelope.ts` (122 lines) & `packages/contracts/src/index.ts`: Added `TADPOLE_ENVELOPE_SCHEMA_VERSION`, `TadpoleConnectionStateSchema`, `TadpoleTransportModeSchema`, `TadpoleWrappedBriefSchema`, `TadpoleAgentSessionSchema`, and `TadpoleCapabilityPropagationSchema`.
  - `packages/contracts/test/agentEnvelopeContracts.test.ts`: Added contracts validation tests (2/2 tests passed).
  - `packages/core/src/toolExecutionTypes.ts` & `packages/core/src/toolExecutor.ts`: Added `envelope_task_ref`, `capability_scopes`, `'CAPABILITY_DENIED'` error code, and preflight `getMissingOperatorToolScopes` enforcement in `GovernedToolExecutor`.
  - `packages/governance/src/agentEnvelope.ts` (185 lines), `packages/governance/src/tadpoleSessionLifecycle.ts` (339 lines), `packages/governance/src/runtimeContext.ts`, & `packages/governance/src/index.ts`: Implemented `TadpoleCapabilityIssuer` (Port 4), `TadpoleAgentEnvelope` (Port 5), and `TadpoleConnectionLifecycle` (session state transitions, least-privilege scope intersection, fail-closed STASIS/expiry/revocation, and `audit.intent`/`audit.outcome` WAL logging), wired into `GovernanceRuntimeContext`.
  - `packages/governance/test/agentEnvelope.test.ts` (3/3 passed) & `packages/governance/test/agentEnvelopePerformance.test.ts` (isolated `test:performance` benchmark): Verified 4-Pillar wrapping, control-character rejection, Ed25519 CapToken expiry/revocation, least-privilege intersection, STASIS suspension, audit trail, and `< 2ms` p95 latency (`p95=0.572ms`, N=200).
  - `packages/ops-mcp/src/httpAdapter.ts`: Propagated `envelope_task_ref` and `capability_scopes` into `GovernedToolExecutor` calls.
  - `apps/server/src/routes/mcpTadpoleAuth.ts` (61 lines) & `apps/server/src/routes/mcp.ts` (470 lines): Added fail-closed `x-tadpole-cap-token` and `x-tadpole-session-id` header validation and least-privilege scope narrowing on HTTP MCP requests.
  - `apps/server/test/tadpoleEnvelopePropagation.test.ts`: Verified `GovernedToolExecutor` `CAPABILITY_DENIED` preflight, MCP `tools/list` & `tools/call` narrowing, and revoked token 401 rejection (2/2 passed).
  - `docs/adr/0038-tadpole-agent-envelope-and-m4-policy.md`, `docs/adr/INDEX.md`, & `RUNBOOK.md` (§25): Accepted/indexed ADR 0038 and documented Tadpole envelope/capability lifecycle operations.
- **Verification Evidence & Performance:**
  - Monorepo build & typecheck: 11/11 build tasks & 19/19 typecheck tasks passed (`pnpm build && pnpm typecheck`).
  - Unit tests (`pnpm turbo run test --concurrency=2` after final edits): `@gev/contracts` 25 files / 193 tests passed, `@gev/security` 4 files / 44 tests passed, `@gev/core` 12 files / 72 tests passed, `@gev/economic` 22 files / 188 tests passed, `@gev/governance` 14 files / 103 tests passed, `@gev/cesium-kit` 4 files / 17 tests passed, `@gev/providers` 23 files / 163 tests passed, `@gev/ops-mcp` 11 files / 72 tests passed, `@gev/web` 1 file / 9 tests passed, `@gev/cli` 4 files / 16 tests passed; `@gev/server` 33 files / 311 tests passed sequentially (`vitest run --exclude test/load.test.ts --no-file-parallelism --maxWorkers=1`; one transient CPU-contention latency variance on `phase8ExitGate.test.ts` test 7 under 33-worker parallel startup).
  - Task 12.1 performance benchmark (`pnpm --filter @gev/governance test:performance`): `p95=0.572ms` (N=200, threshold `< 2ms`).
  - Biome check on Task 12.1 files: 15 files checked, 0 errors (`pnpm biome check`); repo-wide `pnpm architecture:check`: clean, 0 large files.
  - Active Documentation Guard (ADG) & doc tests: verified after `MASTER_PLAN_V3.md` synchronization (`pnpm docs:check` & `pnpm docs:test`).
- **Plan Advancement:** Task 12.1 complete (`[x] 12.1`). Advanced to `CURRENT_PHASE=12`, `NEXT_TASK=12.2`, `NEXT_TASK_STATUS=READY`.
- **Recommended new-chat instruction:** `Resume PLAN.md at NEXT_TASK 12.2. Authorize the embedded 4-Pillar brief exactly; do not advance into later tasks.`

### Task 12.2 Implementation & Verification Checkpoint — 2026-11-12

- **Branch:** `codex/task-12-2-m1-m4-showcase` (branched after commit `c5f682f` for Task 12.1)
- **Scope:** Demonstrated end-to-end M1 observation (authenticated SSE `/ops/audit/stream`, `/ops/audit/integrity`, and independent SQLite chain verification), M2 Ed25519 `SignedApprovalGate` verification, M3 shared SQLite ledger reservation/settlement and human-only STASIS recovery, and M4 authenticated HTTP MCP execution with `TadpoleAgentEnvelope`, `TadpoleCapabilityIssuer`, and `TadpoleConnectionLifecycle` across `@gev/governance`, `@gev/ops-mcp`, `@gev/cli`, `apps/server`, and `RUNBOOK.md`.
- **Artifacts produced & updated:**
  - `packages/governance/src/runtimeContext.ts` & `packages/governance/src/index.ts`: Exposed `connectionLifecycle` on `GovernanceRuntimeContext` and passed shared SQLite `opened?.db` into `SqliteApprovalNonceStore`.
  - `packages/governance/src/tadpoleBridge.ts`, `packages/governance/src/agentEnvelope.ts`, & `packages/governance/src/signedApproval.ts`: Added single-pass `verifySignedCapTokenWithClaims` and cached Ed25519 `KeyObject` verification/signing paths without changing wire formats.
  - `packages/governance/src/m1M4Readiness.ts` & `packages/governance/test/m1M4Readiness.test.ts`: Added `inspectM1ToM3Readiness`, `assertM1ToM3Prerequisites`, `M1M4ReadinessError`, and `verifyIndependentAuditChain` (2/2 tests passed; fail-closed rejection of `PromptApprovalGate` / `UnavailableApprovalGate` / active STASIS / invalid audit chains).
  - `packages/ops-mcp/src/httpAdapter.ts`: Registered only the targeted `mcp-name` tool on `tools/call` requests when authorized, preserving full `tools/list` discovery and fail-closed unknown/unauthorized behavior.
  - `packages/cli/src/commands/m1M4Showcase.ts`, `packages/cli/src/index.ts`, & `packages/cli/test/cli.test.ts`: Added `runM1M4Showcase` (`pnpm gev showcase`) exercising M1 -> M2 -> M3 -> M4 on shared SQLite with independent audit verification (`4` files, `17` tests passed).
  - `apps/server/src/mcpRuntime.ts` & `apps/server/src/routes/mcpTadpoleAuth.ts`: Wired `governanceContext.capabilityIssuer` and `governanceContext.connectionLifecycle` into `createMcpHttpRouter` and avoided duplicate CapToken signature verification per request.
  - `apps/server/test/tadpoleM1M4Showcase.test.ts` & `apps/server/test/tadpoleM1M4Performance.test.ts`: Added full `createApp()` M1->M2->M3->M4 HTTP integration showcase and `< 10ms` p95 `FrozenClock` latency benchmark (`apps/server/package.json` `test:performance`).
  - `RUNBOOK.md` (§25, §26): Documented `gev showcase` and M1 -> M2 -> M3 -> M4 prerequisite/audit verification workflow.
- **Verification Evidence & Performance:**
  - Monorepo build & typecheck: 11/11 build tasks & 19/19 typecheck tasks passed (`pnpm build && pnpm typecheck`).
  - `@gev/governance`: 15 files / 105 tests passed (`pnpm --filter @gev/governance test`) + Task 12.1 benchmark `p95=0.330ms` (`pnpm --filter @gev/governance test:performance`).
  - `@gev/ops-mcp`: 11 files / 72 tests passed (`pnpm --filter @gev/ops-mcp test`).
  - `@gev/cli`: 4 files / 17 tests passed (`pnpm --filter @gev/cli test`) + `pnpm gev showcase --json` verified (`success: true`, `authority_kind: "shared_sqlite"`, `m2_gate_kind: "signed_approval_gate"`, `m3_operation_state: "SETTLED"`, `audit_valid: true`).
  - `@gev/server`: 34 files / 312 tests passed (`pnpm --filter @gev/server exec vitest run --exclude test/load.test.ts --exclude test/tadpoleM1M4Performance.test.ts --no-file-parallelism --maxWorkers=1`) + Task 12.2 E2E M1->M2->M3->M4 governed HTTP MCP benchmark `p95=6.749ms` (N=60, threshold `< 10ms`, `pnpm --filter @gev/server test:performance`).
  - Biome check on Task 12.2 touched files: 15 files checked, 0 errors; repo-wide `pnpm architecture:check`: clean, 0 large files.
  - Active Documentation Guard (ADG) & doc tests: verified after `MASTER_PLAN_V3.md` synchronization (`pnpm docs:check` & `pnpm docs:test`).
- **Plan Advancement:** Task 12.2 complete (`[x] 12.2`). Advanced to `CURRENT_PHASE=12`, `NEXT_TASK=12.3`, `NEXT_TASK_STATUS=READY`.
- **Recommended new-chat instruction:** `Resume PLAN.md at NEXT_TASK 12.3. Authorize the embedded 4-Pillar brief exactly; do not advance into later tasks.`

### Task 12.3 Implementation & Verification Checkpoint — 2026-11-12

- **Branch:** `codex/task-12-3-failure-drills` (branched after dependency update commit `c916626` over Task 12.2 `efee1fe`)
- **Scope:** Implemented and executed automated failure drills across the governance and Tadpole seam: invalid/tampered Ed25519 signatures, M2 approval and CapToken replay defense, SQLite ledger timeout and IN_DOUBT reconciliation, unexpected Tadpole MCP disconnect and cancellation, budget breach with push STASIS notification, and human-only STASIS resume across `@gev/governance`, `@gev/ops-mcp`, `apps/server`, and `RUNBOOK.md` adhering to PLAN.md §6, §9.3, §10 Task 12.3, and ADRs 0031, 0038, 0041–0044.
- **Artifacts produced & updated:**
  - `packages/governance/src/stasisNotifier.ts` (104 lines): Added `StasisEvent`, `StasisNotificationBus`, `mapBudgetStateRow`, and `assertValidBudgetStateRow`, decoupling row validation and event publishing while keeping `budgetGovernor.ts` under 500 lines.
  - `packages/governance/src/budgetGovernor.ts` (499 lines): Added `subscribeStasis` and `notifyStasis` to `CapBudgetGovernor` with immediate notification emission on `check`, `trip`, `recordSpend`, and `resume`.
  - `packages/governance/src/runtimeContext.ts`: Wired `budgetGovernor.subscribeStasis` to immediately suspend active `TadpoleConnectionLifecycle` sessions upon STASIS entry, and hooked `auditSink.subscribe` to emit STASIS events for ledger-driven compliance trips.
  - `packages/governance/test/failureDrills.test.ts` (3/3 tests passed): Verified Drill 1 & 2 (tampered/rogue Ed25519 signatures fail closed with `APPROVAL_UNAVAILABLE`, refund holds, and prevent dispatch; replayed M2 nonces fail; tampered/expired CapTokens fail), Drill 3 (ledger timeout/IN_DOUBT, idempotency conflict prevention, blocked human resume until reconciliation, and recovery of expired holds), and Drill 4 (budget breach push STASIS notification, session suspension, non-human resume rejection, and human resume notification).
  - `apps/server/src/routes/auditStream.ts` & `apps/server/src/index.ts`: Extended `/ops/audit/stream` to stream live `stasis.entered` / `stasis.resumed` events alongside audit entries, with immediate emission if connected while STASIS is active.
  - `apps/server/src/routes/mcpTadpoleAuth.ts` & `apps/server/src/routes/mcp.ts`: Mapped `STASIS_ACTIVE` lifecycle errors to HTTP `423` with standard JSON-RPC payload format.
  - `apps/server/test/tadpoleFailureDrills.test.ts` (1/1 test passed): Verified end-to-end HTTP failure drills: 401 on tampered CapToken, client disconnect during pending approval cleanly aborts with zero charge and refunds M3 reservation, budget breach ($2.00 cap) delivers `stasis.entered` on SSE and suspends session within 1 cycle, subsequent MCP call returns 423 `STASIS_ACTIVE`, operator/AI resume is rejected 403, platform_admin resumes via `/ops/resume`, SSE receives `stasis.resumed`, and independent SQLite audit chain validates.
  - `RUNBOOK.md` (§27): Documented Task 12.3 failure drills, IN_DOUBT reconciliation, and STASIS notification protocol.
- **Verification Evidence & Performance:**
  - Monorepo build & typecheck: 11/11 build tasks & 19/19 typecheck tasks passed (`pnpm build && pnpm typecheck`).
  - `@gev/governance`: 16 files / 108 tests passed (`pnpm --filter @gev/governance test`) + Task 12.1 benchmark `p95=0.378ms` (`pnpm --filter @gev/governance test:performance`).
  - `@gev/server`: 35 files / 313 tests passed (`pnpm --filter @gev/server exec vitest run --exclude test/load.test.ts --exclude test/tadpoleM1M4Performance.test.ts --no-file-parallelism --maxWorkers=1`) + Task 12.2 E2E M1->M2->M3->M4 benchmark `p95=5.158ms` (N=60, threshold `< 10ms`, `pnpm --filter @gev/server test:performance`).
  - `@gev/ops-mcp`: 11 files / 72 tests passed (`pnpm --filter @gev/ops-mcp test`).
  - `@gev/cli`: 4 files / 17 tests passed (`pnpm --filter @gev/cli test`).
  - `@gev/core`: 12 files / 72 tests passed (`pnpm --filter @gev/core test`).
  - Biome check on Task 12.3 files: 10 files checked, 0 errors; repo-wide `pnpm architecture:check`: clean, 0 large files (all source files strictly <= 500 lines).
  - Active Documentation Guard (ADG) & doc tests: verified after `MASTER_PLAN_V3.md` synchronization (`pnpm docs:check` & `pnpm docs:test`).
- **Plan Advancement:** Task 12.3 complete (`[x] 12.3`). Advanced to `CURRENT_PHASE=12`, `NEXT_TASK=12_EXIT`, `NEXT_TASK_STATUS=READY`.
- **Recommended new-chat instruction:** `Resume PLAN.md at NEXT_TASK 12_EXIT. Authorize the embedded 4-Pillar brief exactly; do not advance into later tasks.`

### Phase 12 Exit Gate Certification Checkpoint — 2026-11-12

- **Branch:** `codex/phase-12-exit-gate` (branched after Task 12.3 commit `30b5efe`)
- **Scope:** Certified the Phase 12 Exit Gate (`NEXT_TASK=12_EXIT`) establishing that a real Tadpole agent operates authenticated HTTP MCP under protocol `2026-07-28`, all mutations are strictly governed across M1 (Observation), M2 (Signed Approval), and M3 (Shared SQLite Ledger/STASIS), spend settles idempotently across retries without duplicate holds or double-charging, STASIS lockdowns propagate push notifications over SSE with human-only resume enforcement, and independent cryptographic audit proofs verify cleanly across all Task 12.1–12.3 implementations adhering to PLAN.md §2, §3, §6, §9.3, §10, and ADRs 0029, 0031, 0032, 0038, 0041, 0042, 0043, and 0044.
- **Artifacts produced & updated:**
  - `apps/server/test/phase12ExitGate.test.ts` (421 lines): Added comprehensive Phase 12 exit certification test suite verifying:
    1. Authenticated Tadpole HTTP MCP session lifecycle with `TaskBrief` envelope wrapping and `CapToken` capability propagation;
    2. Scoped tool discovery (`tools/list`) and mutation execution (`tools/call`);
    3. Strict M1 observation (audit intent recorded before mutation execution, audit outcome after);
    4. M2 `SignedApprovalGate` cryptographic Ed25519 verification before mutating dispatch;
    5. M3 shared SQLite budget ledger reservation and settlement;
    6. Idempotent settlement across retries using stable `operation_id` without double-charging or ledger drift;
    7. STASIS lockdown drill on budget breach emitting `stasis.entered` push event on live `/ops/audit/stream` SSE;
    8. Immediate fail-closed HTTP 423 `STASIS_ACTIVE` on subsequent MCP tool calls;
    9. Strict rejection of unauthenticated (401) and unauthorized non-admin operator (403) resume requests;
    10. Human platform_admin resume via `/ops/resume` lifting STASIS and emitting `stasis.resumed` on SSE;
    11. Complete cryptographic SQLite audit chain integrity verification via `verifyIndependentAuditChain()`;
    12. Permanent fail-closed suspension of sessions that entered STASIS;
    13. In-memory engine performance verification certifying `< 2ms` p95 envelope/capability propagation and `< 10ms` p95 M1->M4 mutation latency.
  - `scripts/run-mcp-conformance.mjs`: Updated MCP Inspector tool expectation from 7 to 13 tools (accounting for the 6 Phase 8–11 economic operator tools) with 0 schema errors; added robust handling for Node 26 libuv Windows async shutdown assertions (`UV_HANDLE_CLOSING`).
  - `README.md`, `SECURITY.md`, & `packages/cli/src/commands/status.ts`: Advanced phase badges and status declarations to `Phase 13 — Economic R4: governed SMB digital twin`.
- **Verification Evidence & Performance:**
  - Official MCP Conformance Suite (`pnpm test:mcp:official`): 13 tools validated with 0 schema errors by MCP Inspector 2.5.0; 23/23 official scenarios passed (including `tools-list` and `http-header-validation`); zero non-loopback fetches.
  - Performance benchmarks:
    - Task 12.1 Envelope + Capability Propagation (`pnpm --filter @gev/governance test:performance`): `p95=0.465ms` (N=200, threshold `< 2ms`).
    - Task 12.2 E2E M1->M2->M3->M4 Governed MCP Mutation (`pnpm --filter @gev/server test:performance`): `p95=5.846ms` (N=60, threshold `< 10ms`).
    - Phase 12 Exit Gate inline benchmarks (`phase12ExitGate.test.ts`): Task 12.1 `p95=0.578ms`, Task 12.2 `p95=6.458ms`.
  - Monorepo unit & integration test suites (`pnpm turbo run test --concurrency=2`): 19/19 tasks passed across 12 packages:
    - `@gev/server`: 36 files / 314 tests passed (including `phase12ExitGate.test.ts`).
    - `@gev/governance`: 16 files / 108 tests passed.
    - `@gev/contracts`: 25 files / 193 tests passed.
    - `@gev/economic`: 22 files / 188 tests passed.
    - `@gev/providers`: 23 files / 163 tests passed.
    - `@gev/ops-mcp`: 11 files / 72 tests passed.
    - `@gev/core`: 12 files / 72 tests passed.
    - `@gev/security`: 4 files / 44 tests passed.
    - `@gev/cli`: 4 files / 17 tests passed.
    - `@gev/cesium-kit`: 4 files / 17 tests passed.
    - `@gev/web`: 1 file / 9 tests passed.
  - Strict TypeScript build & typecheck: 11/11 build tasks & 19/19 typecheck tasks clean (`pnpm build && pnpm typecheck`).
  - Architecture & bundle size budgets: 0 large files (> 500 lines), all Web bundle chunks within deterministic budgets (`pnpm architecture:check && pnpm check:budgets`).
  - Active Documentation Guard (ADG) & doc tests: 87 doc files, 1417 paths, 46 module symbols checked with zero integrity errors; 17/17 doc tests passed (`pnpm docs:check && pnpm docs:test`).
  - Console Status Check (`pnpm gev status`): Verified console reports `Project Phase: Phase 13 — Economic R4: governed SMB digital twin`.
- **Plan Advancement:** Phase 12 Exit Gate certified (`[x] 12 exit`). Advanced to `CURRENT_PHASE=13`, `NEXT_TASK=13.1`, `NEXT_TASK_STATUS=READY`.
- **Recommended new-chat instruction:** `Resume PLAN.md at NEXT_TASK 13.1. Authorize the embedded 4-Pillar brief exactly; do not advance into later tasks.`

### Task 13.1 Implementation & Verification Checkpoint — 2026-11-27

- **Branch:** `codex/task-13.1-business-context-persistence` (branched from `feat/pre-phase13-upstream-patterns` after `79b6282`)
- **Scope:** Implemented encrypted, versioned, tenant-isolated `BusinessContext` persistence with Governance SQLite Schema v7 migration, AES-256-GCM encryption at rest with per-tenant/context/version AAD, pre-parse byte/depth/prototype-key guards, optimistic version concurrency, retention expiry and legal-hold protection, ciphertext-only backup and tenant-verified fail-closed restore, audited export, verified zero-orphan hard deletion receipts, and protected `/api/economic/contexts*` REST routes with full M1 `audit.intent`/`audit.outcome` WAL coverage adhering to PLAN.md §2, §3, §6, §10 Task 13.1, and ADRs 0031, 0038, 0041, 0042, and 0066.
- **Artifacts produced & updated:**
  - `packages/contracts/src/businessContextPersistence.ts` & `packages/contracts/src/index.ts`: Added persistence schemas (`BusinessContextCreateRequestSchema`, `BusinessContextUpdateRequestSchema`, `BusinessContextMetadataSchema`, `PersistedBusinessContextSchema`, `BusinessContextExportBundleSchema`, `BusinessContextEncryptedBackupSchema`, `BusinessContextDeletionReceiptSchema`, `BusinessContextRetentionPurgeResultSchema`) and pre-parse guards (`assertSafeStructuredValue`, `parseBoundedJsonPayload`).
  - `packages/contracts/test/businessContextPersistenceContracts.test.ts`: Verified contracts, retention bounds, prototype-pollution rejection, depth bounds, and byte caps (3/3 passed).
  - `packages/economic/src/businessContextGuard.ts` & `packages/economic/src/index.ts`: Added pure retention expiry helpers, safe input validation, and `redactBusinessContextForAudit` preventing sensitive business parameters from entering audit logs.
  - `packages/economic/test/businessContextGuard.test.ts`: Unit and `fast-check` property tests verifying zero PII leakage in audit summaries and retention/legal-hold behavior (2/2 passed).
  - `packages/governance/src/businessContextMigration.ts`, `packages/governance/src/businessContextCrypto.ts`, `packages/governance/src/businessContextBackup.ts`, `packages/governance/src/businessContextStore.ts`, `packages/governance/src/governanceDb.ts`, `packages/governance/src/runtimeContext.ts`, & `packages/governance/src/index.ts`: Added Governance Schema v7 migration (`governance_business_contexts`, `governance_business_context_versions` with `ON DELETE CASCADE` and append-only update trigger), AES-256-GCM tenant-bound AAD encryption + SHA-256 tamper verification, `SqliteBusinessContextStore`, and runtime wiring.
  - `packages/governance/test/businessContextStore.test.ts` & `packages/governance/test/businessContextPerformance.test.ts`: Verified zero plaintext in SQLite, cross-tenant isolation, ciphertext/AAD tamper detection, optimistic concurrency, legal hold, retention purge, encrypted backup/restore, verified zero-orphan deletion, M1 audit chain integrity, and isolated `< 10ms p95` performance (`roundTrip p95=2.078ms`, `export p95=1.390ms`, N=60).
  - `apps/server/src/routes/businessContextRoutes.ts`, `apps/server/src/routes/economic.ts`, `apps/server/src/index.ts`, `apps/server/test/businessContextRoutes.test.ts`, `apps/server/test/auditIntegrity.test.ts`, & `apps/server/test/phase8ExitGate.test.ts`: Mounted protected `/api/economic/contexts*` routes behind `opsAuth`, tenant isolation, least-privilege RBAC (`ai_copilot` metadata-only), kill-switch, STASIS 423, rate limits, 64 KiB payload cap (413), and `Cache-Control: no-store`.
  - `docs/adr/0066-business-context-encrypted-persistence-architecture.md`, `docs/adr/INDEX.md`, & `RUNBOOK.md` (§28): Accepted ADR 0066 and documented operational procedures.
- **Verification Evidence & Performance:**
  - Uncached build, typecheck, and tests (`pnpm turbo run build typecheck test --force`): `@gev/contracts` 27 files / 199 tests passed; `@gev/economic` 23 files / 191 tests passed; `@gev/governance` 18 files / 114 tests passed; `@gev/server` 37 files / 321 tests passed; `@gev/cli` 5 files / 19 tests passed.
  - Performance & allocation gates: Task 13.1 `roundTrip p95=2.078ms`, `export p95=1.390ms` (threshold `< 10ms`); Task 12.1 `p95=0.339ms`; allocation gate `perIter=31.9B` (max `24576B`).
  - Quality, architecture, docs & MCP gates: Biome check `0` errors across 504 files; `pnpm architecture:check` `0` large files (> 500 lines); `pnpm check:budgets` PASS; `pnpm docs:check` & `pnpm docs:test` (17/17) PASS; `pnpm test:mcp:official` PASS (13 tools, 0 schema errors); `pnpm gev doctor` PASS (`Schema v7 ready`).
- **Plan Advancement:** Task 13.1 complete (`[x] 13.1`). Advanced to `CURRENT_PHASE=13`, `NEXT_TASK=13.2`, `NEXT_TASK_STATUS=READY`.
- **Recommended new-chat instruction:** `Resume PLAN.md at NEXT_TASK 13.2. Authorize the embedded 4-Pillar brief exactly; do not advance into later tasks.`

### Task 13.2 Implementation & Verification Checkpoint — 2026-12-22

- **Branch:** `codex/task-13.2-evidence-bundles-receipts` (branched from `main` at `28aa2ca`)
- **Scope:** Implemented immutable, tenant-isolated evidence bundles and analysis receipts recording source IDs, observation vintages, variable dictionary versions, scoring configurations, code revisions, and M1 `audit.intent` IDs with Governance SQLite Schema v8 append-only triggers, tenant-scoped SHA-256 hash chaining, fail-closed tamper detection, zero-coercion claim-to-source tracing, and protected `/api/economic/receipts*` REST endpoints adhering to PLAN.md §2, §3, §4, §10 Task 13.2, and ADRs 0035, 0044, 0052, 0058, 0066, and 0067.
- **Artifacts produced & updated:**
  - `packages/contracts/src/evidenceReceipt.ts` & `packages/contracts/src/index.ts`: Added strict Zod contracts (`ImmutableAnalysisReceiptSchema`, `AnalysisReceiptCreateRequestSchema`, `ClaimTraceLinkSchema`, `SourceVintageRecordSchema`, `VariableDictionaryVersionRefSchema`, `ScoringConfigSnapshotSchema`, `CodeRevisionMetadataSchema`, `AnalysisReceiptSummarySchema`, `AnalysisReceiptVerificationResultSchema`, `TenantReceiptChainVerificationResultSchema`, `ClaimTraceResolutionSchema`) enforcing zero-coercion of suppressed/unavailable signals and claim-to-evidence referential integrity at the boundary.
  - `packages/contracts/test/evidenceReceiptContracts.test.ts`: Verified compliant receipts, zero-coercion rejection on suppressed/unavailable claims, broken claim/tenant reference rejection, and 256 KiB / prototype-key pre-parse guards (4/4 passed).
  - `packages/economic/src/evidenceReceiptBuilder.ts` & `packages/economic/src/index.ts`: Added pure zero-I/O source/vintage extraction (`extractSourceVintagesFromBundle`), deterministic non-coerced claim derivation (`deriveClaimTraceLinks`), claim-to-source validation (`validateClaimToSourceTrace`), resolution (`resolveClaimToSource`), signal-state counters, dictionary reference helpers, and M1 audit redaction (`redactReceiptForAudit`).
  - `packages/economic/test/evidenceReceiptBuilder.test.ts`: Unit and `fast-check` property tests proving zero numeric coercion across randomized mixed-status bundles, exact claim-to-source resolution, and audit redaction (2/2 passed).
  - `packages/governance/src/evidenceReceiptMigration.ts`, `packages/governance/src/evidenceReceiptHash.ts`, `packages/governance/src/evidenceReceiptQueries.ts`, `packages/governance/src/evidenceReceiptStore.ts`, `packages/governance/src/governanceDb.ts`, `packages/governance/src/runtimeContext.ts`, & `packages/governance/src/index.ts`: Added Governance Schema v8 migration (`governance_analysis_receipts` with `BEFORE UPDATE` and `BEFORE DELETE` immutability triggers), tenant-bound SHA-256 chain hashing and integrity verification, `SqliteEvidenceReceiptStore`, and runtime composition.
  - `packages/governance/test/evidenceReceiptStore.test.ts`, `packages/governance/test/evidenceReceiptPerformance.test.ts`, & `packages/governance/test/durableGovernance.test.ts`: Verified Schema v8 migration, append-only SQLite triggers, duplicate rejection, cross-tenant isolation, SHA-256 chain verification, fail-closed post-write SQLite tamper detection, M1 audit chain integrity, and isolated `< 10ms p95` performance (`generate p95=1.416ms`, `verify+trace p95=1.222ms`, N=60).
  - `apps/server/src/routes/evidenceReceiptRoutes.ts`, `apps/server/src/routes/economic.ts`, `apps/server/src/index.ts`, `apps/server/test/evidenceReceiptRoutes.test.ts`, & `apps/server/test/auditIntegrity.test.ts`: Mounted `/api/economic/receipts*` behind `opsAuth`, tenant isolation, RBAC (`ai_copilot` read-only), kill-switch, STASIS 423, per-tenant rate limits, 256 KiB payload cap (413), explicit `405 RECEIPT_IMMUTABLE` on `PUT`/`PATCH`/`DELETE`, `409` tamper verification reporting, and paired M1 `audit.intent`/`audit.outcome` logging.
  - `docs/adr/0067-immutable-evidence-bundles-and-analysis-receipts.md`, `docs/adr/INDEX.md`, & `RUNBOOK.md` (§29): Accepted ADR 0067 and documented operational verification procedures.
- **Verification Evidence & Performance:**
  - Uncached build, typecheck, and unit/property tests (`pnpm turbo run build typecheck test --force --concurrency=2`): 33/33 tasks passed (`@gev/contracts` 28 files / 203 tests; `@gev/economic` 24 files; `@gev/governance` 19 files; `@gev/server` 38 files; `@gev/providers` 23 files; `@gev/core` 15 files; `@gev/ops-mcp` 11 files; `@gev/cli` 5 files; `@gev/cesium-kit` 5 files; `@gev/security` 4 files; `@gev/web` 2 files).
  - Performance & allocation gates (`pnpm test:performance && pnpm test:allocations`): Task 13.2 `generate p95=1.416ms`, `verify+trace p95=1.222ms` (threshold `< 10ms`); Task 13.1 `roundTrip p95=0.924ms`, `export p95=0.793ms`; Task 12.1 `p95=0.219ms`; Task 12.2 `p95=3.990ms`; allocation gate `perIter=30.1B` (max `24576B`).
  - Quality, architecture, docs, bundle & MCP gates: Biome check `0` errors across 516 files; `pnpm architecture:check` `0` large files (> 500 lines), `0` bounded follow-ups; `pnpm check:budgets` PASS (`Total JS Gzip: 1287.32 KB <= 3600 KB`); `pnpm test:mcp:official` PASS (Inspector 2.20.0 + Conformance 0.2.0, 13 tools, 0 schema errors); `pnpm gev doctor` PASS (`Schema v8 ready`); `pnpm docs:check` & `pnpm docs:test` (17/17) PASS after `MASTER_PLAN_V3.md` synchronization.
- **Plan Advancement:** Task 13.2 complete (`[x] 13.2`). Advanced to `CURRENT_PHASE=13`, `NEXT_TASK=13.3`, `NEXT_TASK_STATUS=READY`.
- **Recommended new-chat instruction:** `Resume PLAN.md at NEXT_TASK 13.3. Authorize the embedded 4-Pillar brief exactly; do not advance into later tasks.`

### Task 13.3 Implementation & Verification Checkpoint — 2026-12-22

- **Branch:** `codex/task-13.3-tadpole-economic-tools` (branched from `main` at `c067d78`)
- **Scope:** Implemented four strictly read-only Tadpole economic operator tools (`list_business_contexts`, `list_evidence_receipts`, `verify_evidence_receipt`, `trace_evidence_claim`) routed through the single shared `GovernedToolExecutor` pipeline across stdio MCP and authenticated HTTP MCP (`2026-07-28`), enforcing identity/tenant isolation, OAuth + Tadpole `CapToken` scope intersection, per-tenant UTC daily read quotas (`SimClock`), global/tenant budget caps, global/tenant STASIS (`423`), economic kill-switch, mandatory validated `DataProvenance`, zero SMB PII exposure, and ADR 0054 prompt-injection neutralization; also refreshed the codebase-aligned upstream `DDS-Solutions/gods-eye-view` (`753877c`) backlog in §10 adhering to PLAN.md §2, §3, §4, §6, §10 Task 13.3, and ADRs 0031, 0032, 0038, 0050, 0053, 0054, 0066, 0067, and 0068.
- **Artifacts produced & updated:**
  - `packages/contracts/src/tadpoleEconomicToolSchemas.ts`, `packages/contracts/src/toolSchemas.ts`, `packages/contracts/src/toolRegistry.ts`, `packages/contracts/src/toolSurfaces.ts`, `packages/contracts/src/mcpPresentation.ts`, & `packages/contracts/src/index.ts`: Added strict read-only Zod input/output schemas, quota snapshot contract, registry entries (`is_mutating: false`, `readOnlyHint: true`, required scope `read.telemetry`), MCP surface projection, and presentation hints.
  - `packages/ops-mcp/src/context.ts`, `packages/ops-mcp/src/economicToolGovernance.ts`, `packages/ops-mcp/src/tadpoleEconomicTools.ts`, `packages/ops-mcp/src/tools.ts`, `packages/ops-mcp/src/index.ts`, & `packages/ops-mcp/package.json`: Added per-tenant `SimClock` daily read quota metering (`consumeDailyBudget`), non-exhausted budget guard, validated governance read provenance, metadata-only BusinessContext listing, immutable receipt listing/verification, and prompt-injection-neutralized claim tracing.
  - `packages/ops-mcp/test/tadpoleEconomicTools.test.ts`, `packages/ops-mcp/test/tadpoleEconomicPerformance.test.ts`, `packages/ops-mcp/test/httpAdapter.test.ts`, & `packages/ops-mcp/test/executorParity.test.ts`: Verified tenant isolation, zero SMB PII exposure, scope enforcement, quota exhaustion & next-day `SimClock` reset, STASIS/kill-switch denial, `fast-check` adversarial prompt-injection neutralization, and isolated `< 10ms p95` dispatch (`p95=2.522ms`, N=60x4).
  - `apps/server/test/tadpoleEconomicMcpParity.test.ts`, `apps/server/test/mcpHttp.test.ts`, `apps/server/test/mcpAuthorization.test.ts`, `scripts/run-mcp-conformance.mjs`, & `package.json`: Verified HTTP/stdio MCP parity with Tadpole `CapToken` + `TadpoleConnectionLifecycle` scope narrowing, cross-tenant denial, STASIS `423`, M1 audit chain integrity, isolated `test:performance` wiring, and 17-tool official MCP conformance.
  - `packages/contracts/test/mcpPresentation.test.ts`, `packages/contracts/test/tools.test.ts`, & `packages/contracts/test/toolSurfaces.test.ts`: Updated canonical tool-registry projection tests for the 17 MCP tools.
  - `docs/adr/0068-read-only-tadpole-economic-tools.md`, `docs/adr/INDEX.md`, & `RUNBOOK.md` (§30): Accepted ADR 0068 and documented operational controls.
- **Verification Evidence & Performance:**
  - Uncached build, typecheck, and unit/property tests: `@gev/contracts` 28 files / 207 tests; `@gev/ops-mcp` 12 files / 77 tests; `@gev/server` 39 files / 323 tests; all workspace packages passing (`pnpm turbo run build typecheck test --force --concurrency=2`).
  - Performance & allocation gates (`pnpm test:performance && pnpm test:allocations`): Task 13.3 isolated read-only MCP dispatch `p95=2.522ms` (N=60x4, threshold `< 10ms`); allocation gate `perIter=30.1B` (max `24576B`).
  - Quality, architecture, docs, bundle & MCP gates: Biome check `0` errors across 521 files; `pnpm architecture:check` `0` large files (> 500 lines), `0` bounded follow-ups; `pnpm check:budgets` PASS (`Total JS Gzip: 1287.83 KB <= 3600 KB`); `pnpm test:mcp:official` PASS (Inspector 2.20.0 + Conformance 0.2.0, **17 tools, 0 schema errors**); `pnpm gev doctor` PASS (`Schema v8 ready`); `pnpm docs:check` & `pnpm docs:test` (17/17) PASS after `MASTER_PLAN_V3.md` synchronization.
- **Plan Advancement:** Task 13.3 complete (`[x] 13.3`). Advanced to `CURRENT_PHASE=13`, `NEXT_TASK=13.4`, `NEXT_TASK_STATUS=READY`.
- **Recommended new-chat instruction:** `Resume PLAN.md at NEXT_TASK 13.4. Authorize the embedded 4-Pillar brief exactly; do not advance into later tasks.`

No later task is authorized merely because it appears in this plan.



