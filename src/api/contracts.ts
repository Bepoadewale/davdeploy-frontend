export type Role = 'developer' | 'operator' | 'administrator';
export type PlanState = 'DRAFT' | 'SUBMITTED' | 'APPROVED' | 'REJECTED' | 'SELF_APPROVED';

export interface WorkspaceProfile {
  user: { subject: string; role: Role };
  workspace: { id: string; name: string; organization_id?: string };
}

export interface WorkspaceInvitation {
  id: string;
  email: string;
  role: Role;
  state: 'PENDING' | 'ACCEPTED' | 'CANCELLED' | string;
  delivery_state: 'PENDING' | 'SENT' | 'FAILED' | string;
  delivery_provider?: string | null;
  send_count: number;
  last_sent_at?: string | null;
  expires_at: string;
}

export interface ProjectSummary {
  id: string;
  name: string;
  repository_url?: string | null;
  repository_branch?: string | null;
  created_at?: string;
}

export interface PlanSummary {
  id: string;
  plan_id?: string;
  project_id?: string;
  project_name?: string;
  title: string;
  revision: number;
  state: PlanState | string;
  creator_subject?: string;
  created_at: string;
}

export interface AuditEvent {
  id?: string;
  action: string;
  at: string;
  actor_subject?: string;
  actor_role?: string;
  entity_type?: string;
  entity_id?: string;
  metadata?: Record<string, unknown>;
  [key: string]: unknown;
}

export interface DashboardResponse {
  workspace: { id: string; name: string };
  projects: ProjectSummary[];
  cloud_connections: CloudConnection[];
  plans: PlanSummary[];
  recent_activity?: AuditEvent[];
}

export interface CustomerPlanRevisionHistory {
  project_id: string;
  items: CustomerPlanRevisionSummary[];
  next_cursor: string | null;
}

export interface CustomerPlanRevisionSummary {
  id: string;
  plan_id: string;
  project_id: string;
  title: string;
  revision: number;
  state: PlanState | string;
  content_digest: string;
  created_at?: string | null;
  submitted_at?: string | null;
}

export interface GitHubInstallation {
  id: string;
  account_login: string;
  account_type: string;
}

export interface GitHubInstallationState {
  installation_id: string;
  state: string;
  account_login?: string;
  repository_selection?: string;
  authorized_by?: string | null;
  authorized_repository_count?: number;
  last_event?: { event?: string; action?: string };
}

export interface GitHubConnectLinks {
  install_url: string | null;
  authorize_url: string | null;
}

export interface GitHubConnection {
  execution: 'SIMULATED' | 'LIVE' | string;
  installations: GitHubInstallation[];
  install_url?: string | null;
  authorize_url?: string | null;
  webhooks_enabled?: boolean;
  installation_states?: GitHubInstallationState[];
  recent_webhook_deliveries?: Array<Record<string, unknown>>;
}

export interface GitHubRepository {
  full_name: string;
  html_url: string;
  default_branch: string;
  repository_id?: number;
}

export interface CloudConnection {
  id: string;
  display_name: string;
  provider: string;
  /** `byoc_one_stack` when one customer stack installed the discovery, plan and deploy roles. */
  mode?: string;
  account_id?: string | null;
  role_arn?: string | null;
  setup_state: string;
  plan_role_arn?: string | null;
  plan_role_setup_state?: string;
  plan_role_policy_status?: string;
  plan_role_setup_available?: boolean;
  /** Display hint only: the guarded deploy-role setup link can be offered. */
  apply_role_setup_available?: boolean;
  authorized_regions?: string[];
  capabilities?: string[];
  verified_at?: string | null;
  deployment_permission?: string;
}

export interface ArchitectureComponent {
  name: string;
  service: string;
  purpose: string;
}

export interface PlanContent {
  summary: {
    selected_profile: string;
    why: string;
    status?: string;
  };
  application_analysis?: Record<string, unknown>;
  target?: Record<string, unknown>;
  resource_breakdown: ArchitectureComponent[];
  security: string[];
  observability?: Record<string, unknown>;
  cost_estimate?: Record<string, unknown> & {
    monthly_low?: number;
    monthly_high?: number;
    assumptions?: string[];
  };
  deployment_strategy?: Record<string, unknown>;
  risks_and_limitations?: string[];
  policy_findings?: unknown;
  [key: string]: unknown;
}

export interface CustomerPlanRevision {
  id: string;
  plan_id: string;
  project_id?: string;
  revision: number;
  state: PlanState | string;
  title?: string;
  creator_subject: string;
  content_digest: string;
  content: PlanContent;
  review_summary?: Record<string, unknown>;
  decision?: Record<string, unknown> | null;
  local_executions?: Array<Record<string, unknown>>;
  desired_state_publications?: Array<Record<string, unknown>>;
  terraform_plan_renders?: Array<Record<string, unknown>>;
  cloud_readiness_preflights?: Array<Record<string, unknown>>;
  terraform_plan_reviews?: Array<Record<string, unknown>>;
  cloud_execution_runs?: Array<Record<string, unknown>>;
  /** Whether this revision still governs the plan's deployment (newest, or newest approved). */
  governs_deployment?: boolean;
  /** The plan's revisions, newest first. */
  plan_revisions?: Array<{ id: string; revision: number; state: PlanState | string }>;
  created_at?: string;
}

export interface ApiCredentialSummary {
  id: string;
  name: string;
  scopes: string[];
  created_at: string | null;
  revoked_at: string | null;
}

export interface GeneratedPlanRunHistory {
  project_id: string;
  items: GeneratedPlanRunSummary[];
  next_cursor: string | null;
}

export interface GeneratedPlanRunSummary {
  id: string;
  project_id: string;
  revision_id: string;
  revision_sha256: string;
  proposal_sha256: string;
  /** Older records omit it; they are deploys. */
  plan_mode?: 'apply' | 'destroy';
  destroys_apply_run_id?: string | null;
  state: string;
  artifact_id?: string | null;
  plan_title: string;
  revision_number: number;
  created_at?: string | null;
  /** When the request last changed; a re-plan keeps its creation time. */
  updated_at?: string | null;
  started_at?: string | null;
  finished_at?: string | null;
  error_code?: string | null;
  error_summary?: string | null;
  execution_boundary?: string;
}

export interface GeneratedPlanApplyRunHistory {
  project_id: string;
  items: GeneratedPlanApplyRunSummary[];
  next_cursor: string | null;
}

export interface FailureGuidance {
  code: string;
  category: string;
  action: string;
}

export interface GeneratedPlanApplyRunSummary {
  id: string;
  project_id: string;
  plan_title: string;
  revision_id: string;
  revision_number: number;
  source_plan_run_id: string;
  artifact_id: string;
  plan_mode?: 'apply' | 'destroy';
  state: string;
  created_at?: string | null;
  started_at?: string | null;
  finished_at?: string | null;
  error_code?: string | null;
  error_summary?: string | null;
  /** What a failed apply's own evidence says went wrong, and what the customer can do about it. */
  failure_guidance?: FailureGuidance[];
  /** Where a finished deploy answers: the address its health checks called. */
  endpoint?: string | null;
  /** What a finished teardown did with each deleted database's final snapshot. */
  database_snapshots?: DatabaseSnapshot[];
  /** Customer safe resource-by-resource outcome from the verified teardown record. */
  teardown_outcome?: TeardownOutcome | null;
  execution_boundary?: string;
}

export interface TeardownResourceFinding {
  kind: string;
  name: string;
  code: 'STILL_PRESENT' | 'UNVERIFIED' | 'NOT_RETAINED' | 'RETAINED' | 'DISCARDED';
}

export interface TeardownOutcome {
  status: 'DESTROYED_VERIFIED' | 'TEARDOWN_INCOMPLETE';
  checked: number;
  survivors: TeardownResourceFinding[];
  retained: TeardownResourceFinding[];
  discarded: TeardownResourceFinding[];
}

export interface DatabaseSnapshot {
  name: string;
  /** RETAINED: kept in the customer's account (billed until deleted). DISCARDED: not kept, as chosen. */
  status: 'RETAINED' | 'DISCARDED';
  region: string;
}

export interface PlanChangeSummary {
  create_count?: number;
  update_count?: number;
  replacement_count?: number;
  delete_count?: number;
  read_count?: number;
  no_op_count?: number;
  drift_count?: number;
  contains_sensitive_changes?: boolean;
}

export interface GeneratedPlanPricing {
  status: string;
  currency?: string | null;
  monthly_low_minor?: number | null;
  monthly_high_minor?: number | null;
  monthly_budget_minor?: number | null;
  estimate_disclaimer?: string | null;
  findings?: { code?: string; message?: string }[];
  evidence_complete?: boolean;
}

export interface PermissionPreflight {
  status:
    'PASSED' | 'REQUIRED' | 'ROLE_UPDATE_REQUIRED' | 'PERMISSION_GAP' | 'UNVERIFIABLE' | string;
  blocker: string | null;
  role_profile_version?: string;
  access_policy_version?: string;
  checked_at?: string | null;
  missing_permissions: (string | PermissionGap)[];
  missing_role_actions: string[];
  role_update: RoleUpdate | null;
}

/** One AWS action/resource pair the customer role cannot currently perform. */
export interface PermissionGap {
  action: string;
  resource: string;
  decision: string;
}

/** The one stack update that brings a connection's AWS access up to date. */
export interface RoleUpdate {
  stack_name: string;
  template_url: string;
  parameters?: Record<string, string>;
}

export interface GeneratedPlanArtifact {
  id: string;
  revision_id: string;
  plan_mode?: 'apply' | 'destroy';
  manifest_sha256: string;
  target: { account_id: string; region: string };
  policy: {
    version?: string;
    verdict?: string;
    human_approval_required?: boolean;
    findings?: { code?: string; message?: string; severity?: string }[];
  };
  summary: PlanChangeSummary;
  pricing: GeneratedPlanPricing;
  approval_allowed: boolean;
  approval_blockers: string[];
  permission_preflight: PermissionPreflight | null;
  /** A teardown that deletes a database: the administrator may choose not to keep its final snapshot. */
  database_final_snapshot_choice?: boolean;
  state: string;
  approval: { is_self_approval?: boolean; decided_at?: string | null } | null;
  created_at?: string | null;
  expires_at?: string | null;
}

export interface PlanGenerationResult {
  id: string;
  plan_hash?: string;
  selected_architecture: {
    profile: string;
    components: ArchitectureComponent[];
    cost_estimate?: { monthly_low?: number; monthly_high?: number };
    [key: string]: unknown;
  };
  [key: string]: unknown;
}

export interface WorkspaceMember {
  subject: string;
  email?: string;
  role: Role;
  state?: string;
}

export interface UsageSummary {
  [key: string]: unknown;
}

export interface DataLifecycleRequest {
  id: string;
  request_type: 'EXPORT' | 'DELETE';
  state: 'REQUESTED' | 'PROCESSING' | 'READY' | 'FAILED' | 'COMPLETED' | 'REJECTED' | string;
  created_at?: string | null;
  failure_code?: string | null;
  confirmation_phrase?: string | null;
  deletion?: {
    completed_at: string;
    rows_deleted: number;
    object_versions_deleted: number;
    secrets_deleted?: number;
    retained_exceptions: string[];
  } | null;
  export?: {
    sha256: string;
    byte_count: number;
    expires_at: string;
    format_version: number;
  } | null;
}

export interface DataLifecycleDownloadLink {
  request_id: string;
  url: string;
  expires_at: string;
}

export interface SupportTicket {
  id: string;
  subject: string;
  body: string;
  state: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED' | string;
  created_by_subject: string;
  created_at?: string;
}

export interface SupportDeploymentReference {
  kind: 'cloud_execution_run' | 'generated_plan_apply_run';
  id: string;
}

export interface BlogPost {
  id: string;
  slug: string;
  title: string;
  summary: string;
  body: string;
  author_name: string;
  created_at?: string;
  updated_at?: string;
  published_at?: string | null;
  state?: 'DRAFT' | 'PUBLISHED';
  author_subject?: string;
}

export interface BlogComment {
  id: string;
  body: string;
  author_name: string;
  author_subject?: string;
  created_at?: string;
  updated_at?: string;
}

/** A project's monthly spend limit, kept as an AWS Budget in the customer's account; AWS sends every alert. */
export interface SpendLimit {
  project_id: string;
  configured: boolean;
  monthly_limit_usd?: number;
  alert_emails?: string[];
  alert_thresholds_percent: number[];
  forecast_alert_percent: number;
  alerts_sent_by: string;
  budget?: {
    name: string;
    state:
      'WAITING_FOR_DEPLOYMENT' | 'ACTIVE' | 'ROLE_UPDATE_REQUIRED' | 'FAILED' | 'REMOVED' | string;
    account_id: string | null;
    connection_id: string | null;
    cost_tag_state:
      'UNKNOWN' | 'ACTIVE' | 'WAITING_FOR_FIRST_USE' | 'NEEDS_MANAGEMENT_ACCOUNT' | string;
    last_error: string | null;
    synced_at: string | null;
    role_update?: RoleUpdate | null;
  };
  spend?: {
    actual_usd: string | null;
    forecast_usd: string | null;
    source?: string;
    period?: string;
    retrieved_at?: string;
  } | null;
  updated_at?: string | null;
}

/** One push to the deployed branch, and how far deploy on push took it. */
export interface PushDeployment {
  id: string;
  commit: string;
  state:
    | 'RECEIVED'
    | 'PACKAGING'
    | 'PLANNING'
    | 'APPLYING'
    | 'AWAITING_APPROVAL'
    | 'APPLIED'
    | 'FAILED'
    | 'SUPERSEDED'
    | string;
  detail: string | null;
  plan_run_id: string | null;
  artifact_id: string | null;
  apply_run_id: string | null;
  created_at: string | null;
  updated_at: string | null;
}

/** Deploy on push. The webhook secret is in the response only when it was just issued. */
export interface PushDeploySetting {
  enabled: boolean;
  repository: string | null;
  payload_url: string | null;
  content_type: string;
  events: string[];
  auto_apply: boolean;
  approver_subject: string | null;
  approved_at: string | null;
  pushes: PushDeployment[];
  secret?: string;
}

/** One application secret: DavDeploy keeps its ARN; the value stays in the customer's Secrets Manager. */
export interface AppSecretReference {
  name: string;
  secret_arn: string;
  version_id?: string | null;
  account_id?: string;
  region?: string;
  updated_at?: string;
}

/** A project's environment variables and secret references. Secret values are never returned. */
export interface AppSettings {
  project_id: string;
  variables: Record<string, string>;
  health_path?: string | null;
  secrets: AppSecretReference[];
  secret_values_stored_by_davdeploy: false;
  how_workloads_read_secrets?: Record<string, string>;
  role_update?: RoleUpdate | null;
}

/** GET /api/v1/projects/{project_id}/operations: the live service, read from the customer's account. */
export interface OperationsPoint {
  hour: number;
  value: number;
}

export interface ProjectOperations {
  project_id: string;
  hours: number;
  deployed: boolean;
  health_history: {
    apply_run_id: string;
    revision_id: string;
    state: string;
    healthy: boolean;
    error_code: string | null;
    at: string;
  }[];
  workload: {
    kind: string;
    name: string | null;
    endpoint: string | null;
    log_groups: string[];
    functions: string[];
  } | null;
  logs: {
    log_groups: string[];
    events: { timestamp: number; log_group: string; message: string }[];
  } | null;
  metrics: {
    period_seconds: number;
    source: string | null;
    series: {
      requests: OperationsPoint[];
      errors: OperationsPoint[];
      latency_ms: OperationsPoint[];
    };
    totals: { requests: number; errors: number };
  } | null;
  alarms?: { name: string; description: string | null; state: string; since: string }[] | null;
  alarm_recipients?: string[];
  role_update: RoleUpdate | null;
  unavailable: string | null;
}

/** One page of GET /api/v1/workspace/plan-history, newest project first. */
export interface WorkspaceActivity {
  total: number;
  items: AuditEvent[];
  next_cursor: string | null;
}

export interface WorkspaceSettings {
  members: WorkspaceMember[];
  invitations: WorkspaceInvitation[];
  credentials: ApiCredentialSummary[];
  usage: UsageSummary;
  data_lifecycle: DataLifecycleRequest[];
  support_tickets: SupportTicket[];
}

export interface WorkspacePlanHistory {
  total_projects: number;
  projects: {
    project: { id: string; name: string };
    revisions: CustomerPlanRevisionHistory;
    plan_runs: GeneratedPlanRunHistory;
    apply_runs: GeneratedPlanApplyRunHistory;
  }[];
}
