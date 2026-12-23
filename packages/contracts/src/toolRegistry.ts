import { z } from 'zod';
import { type CapabilityScope, CostEstimate } from './ports.js';
import {
  AnalyzeCompetitionInputSchema,
  AnalyzeCompetitionOutputSchema,
  AnalyzeMarketContextInputSchema,
  AnalyzeMarketContextOutputSchema,
  AnalyzeWorkforceContextInputSchema,
  AnalyzeWorkforceContextOutputSchema,
  AssessSiteRiskInputSchema,
  AssessSiteRiskOutputSchema,
  CompareLocationsInputSchema,
  CompareLocationsOutputSchema,
  FlyToLocationInputSchema,
  FlyToLocationOutputSchema,
  GetBudgetInputSchema,
  GetBudgetOutputSchema,
  GetFeedHealthInputSchema,
  GetFeedHealthOutputSchema,
  InspectTelemetryInputSchema,
  InspectTelemetryOutputSchema,
  LoadSceneInputSchema,
  LoadSceneOutputSchema,
  PreviewBusinessContextInputSchema,
  PreviewBusinessContextOutputSchema,
  QueryAoiInputSchema,
  QueryAoiOutputSchema,
  RunDiagnosticsInputSchema,
  RunDiagnosticsOutputSchema,
  SaveSceneInputSchema,
  SaveSceneOutputSchema,
  SelectEntityInputSchema,
  SelectEntityOutputSchema,
  SetFlagInputSchema,
  SetFlagOutputSchema,
  SetSimTimeInputSchema,
  SetSimTimeOutputSchema,
  TailLogsInputSchema,
  TailLogsOutputSchema,
  ToggleLayerInputSchema,
  ToggleLayerOutputSchema,
} from './toolSchemas.js';
import {
  ListBusinessContextsInputSchema,
  ListBusinessContextsOutputSchema,
  ListEvidenceReceiptsInputSchema,
  ListEvidenceReceiptsOutputSchema,
  TraceEvidenceClaimInputSchema,
  TraceEvidenceClaimOutputSchema,
  VerifyEvidenceReceiptInputSchema,
  VerifyEvidenceReceiptOutputSchema,
} from './tadpoleEconomicToolSchemas.js';

export const ToolMetadataSchema = z.object({
  name: z
    .string()
    .min(3)
    .max(64)
    .regex(
      /^[a-z0-9][a-z0-9._-]*$/,
      'tool name must be a lowercase alphanumeric identifier with dots, underscores, or hyphens'
    ),
  description: z.string(),
  is_mutating: z.boolean(),
  is_dangerous: z.boolean(),
  is_cacheable: z.boolean(),
  requires_reservation: z.boolean(),
  cost_estimate: CostEstimate,
  timeout_ms: z.number().int().min(1_000).max(60_000),
});
export type ToolMetadata = z.infer<typeof ToolMetadataSchema>;

export type OperatorToolDefinition<
  TName extends string,
  TIn extends z.ZodTypeAny,
  TOut extends z.ZodTypeAny,
> = ToolMetadata & {
  name: TName;
  inputSchema: TIn;
  outputSchema: TOut;
};

const NONBILLABLE_READ_POLICY = {
  requires_reservation: false,
  cost_estimate: { currency: 'usd', min: 0, max: 0 },
  timeout_ms: 30_000,
} as const;

const MUTATION_RESERVATION_POLICY = {
  requires_reservation: true,
  cost_estimate: { currency: 'usd', min: 0, max: 0 },
  timeout_ms: 30_000,
} as const;

/** Shared source of truth for every operator-tool consumer and transport projection. */
export const OPERATOR_TOOLS = {
  get_feed_health: {
    ...NONBILLABLE_READ_POLICY,
    name: 'get_feed_health',
    description: 'Query provider registry health and observed quota data where available',
    is_mutating: false,
    is_dangerous: false,
    is_cacheable: true,
    inputSchema: GetFeedHealthInputSchema,
    outputSchema: GetFeedHealthOutputSchema,
  },
  get_budget: {
    ...NONBILLABLE_READ_POLICY,
    name: 'get_budget',
    description: 'Check cost governor budget consumption, limits, and STASIS lock state',
    is_mutating: false,
    is_dangerous: false,
    is_cacheable: false,
    inputSchema: GetBudgetInputSchema,
    outputSchema: GetBudgetOutputSchema,
  },
  run_diagnostics: {
    ...NONBILLABLE_READ_POLICY,
    name: 'run_diagnostics',
    description: 'Execute verified local fixture, memory, audit, and governance self-checks',
    is_mutating: false,
    is_dangerous: false,
    is_cacheable: false,
    inputSchema: RunDiagnosticsInputSchema,
    outputSchema: RunDiagnosticsOutputSchema,
  },
  load_scene: {
    ...MUTATION_RESERVATION_POLICY,
    name: 'load_scene',
    description: 'Load a serialized globe scene state (destructive state overwrite)',
    is_mutating: true,
    is_dangerous: true,
    is_cacheable: false,
    inputSchema: LoadSceneInputSchema,
    outputSchema: LoadSceneOutputSchema,
  },
  save_scene: {
    ...MUTATION_RESERVATION_POLICY,
    name: 'save_scene',
    description: 'Snapshot current globe state into a reproducible scene file',
    is_mutating: true,
    is_dangerous: false,
    is_cacheable: false,
    inputSchema: SaveSceneInputSchema,
    outputSchema: SaveSceneOutputSchema,
  },
  tail_logs: {
    ...NONBILLABLE_READ_POLICY,
    name: 'tail_logs',
    description: 'Query recent audit log intent/outcome entries from SQLite WAL',
    is_mutating: false,
    is_dangerous: false,
    is_cacheable: false,
    inputSchema: TailLogsInputSchema,
    outputSchema: TailLogsOutputSchema,
  },
  set_flag: {
    ...MUTATION_RESERVATION_POLICY,
    name: 'set_flag',
    description: 'Toggle feature kill-switch flags dynamically',
    is_mutating: true,
    is_dangerous: true,
    is_cacheable: false,
    inputSchema: SetFlagInputSchema,
    outputSchema: SetFlagOutputSchema,
  },
  fly_to_location: {
    ...MUTATION_RESERVATION_POLICY,
    name: 'fly_to_location',
    description:
      'Navigate camera to specific geographic latitude, longitude, and altitude on the globe',
    is_mutating: true,
    is_dangerous: false,
    is_cacheable: false,
    inputSchema: FlyToLocationInputSchema,
    outputSchema: FlyToLocationOutputSchema,
  },
  toggle_layer: {
    ...MUTATION_RESERVATION_POLICY,
    name: 'toggle_layer',
    description:
      'Enable or disable a specific telemetry layer (e.g. flights, marine, quakes, firms, cctv, radio, launches)',
    is_mutating: true,
    is_dangerous: false,
    is_cacheable: false,
    inputSchema: ToggleLayerInputSchema,
    outputSchema: ToggleLayerOutputSchema,
  },
  select_entity: {
    ...MUTATION_RESERVATION_POLICY,
    name: 'select_entity',
    description: 'Select and track a specific telemetry entity on the 3D globe by ID and layer',
    is_mutating: true,
    is_dangerous: false,
    is_cacheable: false,
    inputSchema: SelectEntityInputSchema,
    outputSchema: SelectEntityOutputSchema,
  },
  inspect_telemetry: {
    ...NONBILLABLE_READ_POLICY,
    name: 'inspect_telemetry',
    description:
      'Fetch detailed telemetry and metadata attributes for a specific entity in an active layer',
    is_mutating: false,
    is_dangerous: false,
    is_cacheable: true,
    inputSchema: InspectTelemetryInputSchema,
    outputSchema: InspectTelemetryOutputSchema,
  },
  query_aoi: {
    ...NONBILLABLE_READ_POLICY,
    name: 'query_aoi',
    description: 'Query entity density and counts within an Area of Interest (AOI) bounding box',
    is_mutating: false,
    is_dangerous: false,
    is_cacheable: true,
    inputSchema: QueryAoiInputSchema,
    outputSchema: QueryAoiOutputSchema,
  },
  set_sim_time: {
    ...MUTATION_RESERVATION_POLICY,
    name: 'set_sim_time',
    description: 'Adjust global simulation clock offset and replay rate',
    is_mutating: true,
    is_dangerous: false,
    is_cacheable: false,
    inputSchema: SetSimTimeInputSchema,
    outputSchema: SetSimTimeOutputSchema,
  },
  preview_business_context: {
    ...NONBILLABLE_READ_POLICY,
    name: 'preview_business_context',
    description:
      'Generate a stateless business context economic preview with evidence synthesis, summary estimates, and legal disclaimer',
    is_mutating: false,
    is_dangerous: false,
    is_cacheable: false,
    inputSchema: PreviewBusinessContextInputSchema,
    outputSchema: PreviewBusinessContextOutputSchema,
  },
  analyze_market_context: {
    ...NONBILLABLE_READ_POLICY,
    name: 'analyze_market_context',
    description:
      'Run deterministic market context analysis with demographic and commercial footprint summaries and source-linked disagreement detection',
    is_mutating: false,
    is_dangerous: false,
    is_cacheable: false,
    inputSchema: AnalyzeMarketContextInputSchema,
    outputSchema: AnalyzeMarketContextOutputSchema,
  },
  analyze_competition: {
    ...NONBILLABLE_READ_POLICY,
    name: 'analyze_competition',
    description:
      'Run deterministic competition analysis with Herfindahl-Hirschman Index (HHI) concentration, competitor density, and POI divergence detection',
    is_mutating: false,
    is_dangerous: false,
    is_cacheable: false,
    inputSchema: AnalyzeCompetitionInputSchema,
    outputSchema: AnalyzeCompetitionOutputSchema,
  },
  compare_locations: {
    ...NONBILLABLE_READ_POLICY,
    name: 'compare_locations',
    description:
      'Run deterministic multi-location comparison analysis with benchmarking, ranking, and Location Quotients (LQ)',
    is_mutating: false,
    is_dangerous: false,
    is_cacheable: false,
    inputSchema: CompareLocationsInputSchema,
    outputSchema: CompareLocationsOutputSchema,
  },
  analyze_workforce_context: {
    ...NONBILLABLE_READ_POLICY,
    name: 'analyze_workforce_context',
    description:
      'Run deterministic workforce analysis with labor-market concentration, wage differentials, occupational specialization (LQ), and unemployment dynamics',
    is_mutating: false,
    is_dangerous: false,
    is_cacheable: false,
    inputSchema: AnalyzeWorkforceContextInputSchema,
    outputSchema: AnalyzeWorkforceContextOutputSchema,
  },
  assess_site_risk: {
    ...NONBILLABLE_READ_POLICY,
    name: 'assess_site_risk',
    description:
      'Run deterministic multi-source site-risk and transportation accessibility screening (FEMA NRI/NFHL, USGS 3DEP, EPA AQS historical, DOT/BTS) keeping current alerts separate from long-term hazards',
    is_mutating: false,
    is_dangerous: false,
    is_cacheable: false,
    inputSchema: AssessSiteRiskInputSchema,
    outputSchema: AssessSiteRiskOutputSchema,
  },
  list_business_contexts: {
    ...NONBILLABLE_READ_POLICY,
    name: 'list_business_contexts',
    description:
      'List tenant-scoped BusinessContext lifecycle metadata (strictly non-PII; never decrypts sensitive SMB inputs) with provenance and quota status',
    is_mutating: false,
    is_dangerous: false,
    is_cacheable: false,
    inputSchema: ListBusinessContextsInputSchema,
    outputSchema: ListBusinessContextsOutputSchema,
  },
  list_evidence_receipts: {
    ...NONBILLABLE_READ_POLICY,
    name: 'list_evidence_receipts',
    description:
      'List immutable tenant-scoped economic evidence bundle and analysis receipt summaries with SHA-256 digests and provenance',
    is_mutating: false,
    is_dangerous: false,
    is_cacheable: false,
    inputSchema: ListEvidenceReceiptsInputSchema,
    outputSchema: ListEvidenceReceiptsOutputSchema,
  },
  verify_evidence_receipt: {
    ...NONBILLABLE_READ_POLICY,
    name: 'verify_evidence_receipt',
    description:
      'Cryptographically verify an immutable analysis receipt and/or the tenant SHA-256 receipt chain including M1 audit intent linkage',
    is_mutating: false,
    is_dangerous: false,
    is_cacheable: false,
    inputSchema: VerifyEvidenceReceiptInputSchema,
    outputSchema: VerifyEvidenceReceiptOutputSchema,
  },
  trace_evidence_claim: {
    ...NONBILLABLE_READ_POLICY,
    name: 'trace_evidence_claim',
    description:
      'Trace a claim inside a verified immutable analysis receipt back to its underlying source evidence record, vintage, variable dictionary version, and M1 audit intent with prompt-injection neutralization',
    is_mutating: false,
    is_dangerous: false,
    is_cacheable: false,
    inputSchema: TraceEvidenceClaimInputSchema,
    outputSchema: TraceEvidenceClaimOutputSchema,
  },
} as const satisfies Record<string, OperatorToolDefinition<string, z.ZodTypeAny, z.ZodTypeAny>>;

export type OperatorToolName = keyof typeof OPERATOR_TOOLS;

/** Canonical authorization policy kept beside the shared tool registry. */
export const OPERATOR_TOOL_REQUIRED_SCOPES = {
  get_feed_health: ['read.telemetry'],
  get_budget: ['read.telemetry'],
  run_diagnostics: ['read.telemetry', 'read.audit'],
  load_scene: ['write.scenes'],
  save_scene: ['write.scenes'],
  tail_logs: ['read.audit'],
  set_flag: ['write.flags'],
  fly_to_location: ['operate.cesium'],
  toggle_layer: ['operate.cesium'],
  select_entity: ['operate.cesium'],
  inspect_telemetry: ['read.telemetry'],
  query_aoi: ['read.telemetry'],
  set_sim_time: ['operate.cesium'],
  preview_business_context: ['read.telemetry'],
  analyze_market_context: ['read.telemetry'],
  analyze_competition: ['read.telemetry'],
  compare_locations: ['read.telemetry'],
  analyze_workforce_context: ['read.telemetry'],
  assess_site_risk: ['read.telemetry'],
  list_business_contexts: ['read.telemetry'],
  list_evidence_receipts: ['read.telemetry'],
  verify_evidence_receipt: ['read.telemetry'],
  trace_evidence_claim: ['read.telemetry'],
} as const satisfies Record<OperatorToolName, readonly CapabilityScope[]>;

const OPERATOR_TOOL_NAME_SET: ReadonlySet<string> = new Set(Object.keys(OPERATOR_TOOLS));

export function isOperatorToolName(name: string): name is OperatorToolName {
  return OPERATOR_TOOL_NAME_SET.has(name);
}
