import type { GeneratedPlanApplyRunSummary, GeneratedPlanRunSummary } from '../api/contracts';
import { serverTime } from '../utils/serverTime';

/**
 * Customer wording for the hosted plan → approve → apply → teardown lifecycle.
 *
 * State names follow the backend exactly. A plan request and its apply run say
 * whether they deploy or tear down (`plan_mode`); older records without it are
 * read as deploys, which is what they were.
 */

export type PlanMode = 'apply' | 'destroy';
export type ProgressTone =
  'complete' | 'in-progress' | 'not-started' | 'needs-attention' | 'not-verified';

export const PLAN_RUN_ACTIVE_STATES = new Set([
  'QUEUED',
  'PREPARING',
  'BUILD_STARTED',
  'BUILD_SUCCEEDED_UNVERIFIED',
]);
export const APPLY_RUN_ACTIVE_STATES = new Set(['QUEUED', 'DISPATCHING', 'BUILD_STARTED']);

export function modeOf(run: { plan_mode?: string | null } | undefined): PlanMode {
  return run?.plan_mode === 'destroy' ? 'destroy' : 'apply';
}

/** The newest record of each mode; history pages arrive newest first. */
export function latestByMode<T extends { plan_mode?: string | null }>(
  items: T[] | undefined,
): Partial<Record<PlanMode, T>> {
  const latest: Partial<Record<PlanMode, T>> = {};
  for (const item of items ?? []) {
    const mode = modeOf(item);
    if (!latest[mode]) latest[mode] = item;
  }
  return latest;
}

export function describePlanRun(run: GeneratedPlanRunSummary): string {
  const subject = modeOf(run) === 'destroy' ? 'teardown plan' : 'deployment plan';
  switch (run.state) {
    case 'QUEUED':
      return `The ${subject} is queued.`;
    case 'PREPARING':
      return `Nova is preparing the ${subject}.`;
    case 'BUILD_STARTED':
    case 'BUILD_SUCCEEDED_UNVERIFIED':
      return `Terraform is creating the ${subject}.`;
    case 'PLAN_READY_REVIEW_ONLY':
      return modeOf(run) === 'destroy'
        ? 'The teardown plan is ready for review. Nothing has been deleted.'
        : 'Terraform plan is ready for review. It has not been applied.';
    case 'FAILED':
      return `The ${subject} could not be created.`;
    case 'RECONCILIATION_REQUIRED':
      return planRecoveryOf(run)
        ? `The ${subject} status needs confirmation. A workspace administrator can check it from the plan page.`
        : `The ${subject} status needs confirmation. Contact workspace support for help.`;
    default:
      return `A ${subject} request exists, but its status is unclear. Contact workspace support for help.`;
  }
}

export function planRunTone(state: string | undefined): ProgressTone {
  if (!state) return 'not-started';
  if (PLAN_RUN_ACTIVE_STATES.has(state)) return 'in-progress';
  if (state === 'PLAN_READY_REVIEW_ONLY') return 'complete';
  return 'needs-attention';
}

const RETRYABLE_DISPATCH_ERRORS = new Set([
  'APPLY_BUILD_OUTCOME_UNCERTAIN',
  'APPLY_DISPATCH_LEASE_EXPIRED',
]);

/** A dispatch that recorded no build can be re-queued; anything else needs support. */
export function canRetryDispatch(run: GeneratedPlanApplyRunSummary): boolean {
  return (
    run.state === 'RECONCILIATION_REQUIRED' &&
    typeof run.error_code === 'string' &&
    RETRYABLE_DISPATCH_ERRORS.has(run.error_code)
  );
}

/** What went wrong and what to change, when the failed run's own evidence says. */
function failureGuidance(run: GeneratedPlanApplyRunSummary): string | undefined {
  const actions = (run.failure_guidance ?? []).map((item) => item.action).filter(Boolean);
  return actions.length ? actions.join(' ') : undefined;
}

export function describeApplyRun(run: GeneratedPlanApplyRunSummary): string {
  const destroying = modeOf(run) === 'destroy';
  switch (run.state) {
    case 'QUEUED':
    case 'DISPATCHING':
      return destroying ? 'Teardown is queued.' : 'Deployment is queued.';
    case 'BUILD_STARTED':
      return destroying
        ? 'Teardown is running. Resources may still exist.'
        : 'Deployment is running. Application health is not confirmed yet.';
    case 'APPLIED_HEALTHY':
      return 'Deployed. Health checks passed.';
    case 'APPLIED_UNHEALTHY':
      return 'Deployed, but health checks failed.';
    case 'DESTROYED_VERIFIED':
      return 'Torn down. DavDeploy checked that every resource is gone.';
    case 'TEARDOWN_INCOMPLETE':
      return 'Teardown finished, but some resources are still present.';
    case 'RECONCILIATION_REQUIRED':
      if (canRetryDispatch(run))
        return `The ${destroying ? 'teardown' : 'deployment'} did not start. It can be retried safely.`;
      return (
        failureGuidance(run) ??
        `The ${destroying ? 'teardown' : 'deployment'} outcome needs confirmation. Do not start another one until it is resolved.`
      );
    case 'FAILED':
      return (
        failureGuidance(run) ??
        `The ${destroying ? 'teardown' : 'deployment'} failed. Contact workspace support for help.`
      );
    case 'CANCELLED':
      return `The ${destroying ? 'teardown' : 'deployment'} was cancelled.`;
    default:
      return `A ${destroying ? 'teardown' : 'deployment'} record exists, but its status is unclear. Contact workspace support for help.`;
  }
}

export function applyRunTone(state: string | undefined): ProgressTone {
  if (!state) return 'not-started';
  if (APPLY_RUN_ACTIVE_STATES.has(state)) return 'in-progress';
  if (state === 'APPLIED_HEALTHY' || state === 'APPLIED_UNHEALTHY') return 'complete';
  if (state === 'DESTROYED_VERIFIED') return 'complete';
  return 'needs-attention';
}

export interface HealthStep {
  tone: ProgressTone;
  label: string;
  description: string;
}

export function healthStep(
  deployment: GeneratedPlanApplyRunSummary | undefined,
  teardown?: GeneratedPlanApplyRunSummary,
): HealthStep {
  if (
    deployment &&
    teardown?.state === 'DESTROYED_VERIFIED' &&
    serverTime(teardown.created_at) >= serverTime(deployment.created_at)
  )
    return {
      tone: 'not-started',
      label: 'No longer running',
      description: 'The deployment was torn down, so there is no application to check.',
    };
  if (!deployment)
    return {
      tone: 'not-started',
      label: 'Not started',
      description: 'Health is checked after a deployment finishes.',
    };
  if (deployment.state === 'APPLIED_HEALTHY')
    return {
      tone: 'complete',
      label: 'Healthy',
      description: 'DavDeploy called the deployed application and every health check passed.',
    };
  if (deployment.state === 'APPLIED_UNHEALTHY')
    return {
      tone: 'needs-attention',
      label: 'Unhealthy',
      description: 'The deployment finished, but at least one health check failed.',
    };
  if (APPLY_RUN_ACTIVE_STATES.has(deployment.state))
    return {
      tone: 'not-started',
      label: 'Waiting for deployment',
      description: 'Health is checked only after the deployment finishes.',
    };
  return {
    tone: 'needs-attention',
    label: 'Unavailable',
    description: 'Health cannot be confirmed from the current deployment record.',
  };
}

/** The https address a finished deploy answers on, while no later teardown has started. */
export function liveEndpoint(
  deployment: GeneratedPlanApplyRunSummary | undefined,
  teardown?: GeneratedPlanApplyRunSummary,
): string | undefined {
  if (!deployment || !['APPLIED_HEALTHY', 'APPLIED_UNHEALTHY'].includes(deployment.state))
    return undefined;
  if (teardown && serverTime(teardown.created_at) >= serverTime(deployment.created_at))
    return undefined;
  const endpoint = deployment.endpoint;
  if (typeof endpoint !== 'string') return undefined;
  try {
    const url = new URL(endpoint);
    return url.protocol === 'https:' && !url.username && !url.password ? endpoint : undefined;
  } catch {
    return undefined;
  }
}

/** Short history label for the latest apply run of a revision. */
export function applyRunLabel(run: GeneratedPlanApplyRunSummary): string {
  const destroying = modeOf(run) === 'destroy';
  switch (run.state) {
    case 'QUEUED':
    case 'DISPATCHING':
      return destroying ? 'Teardown queued' : 'Deployment queued';
    case 'BUILD_STARTED':
      return destroying ? 'Teardown in progress' : 'Deployment in progress';
    case 'APPLIED_HEALTHY':
      return 'Deployed · healthy';
    case 'APPLIED_UNHEALTHY':
      return 'Deployed · health checks failed';
    case 'DESTROYED_VERIFIED':
      return 'Torn down · verified';
    case 'TEARDOWN_INCOMPLETE':
      return 'Teardown incomplete';
    case 'RECONCILIATION_REQUIRED':
      return destroying ? 'Teardown needs attention' : 'Deployment needs attention';
    case 'FAILED':
      return destroying ? 'Teardown failed' : 'Deployment failed';
    case 'CANCELLED':
      return destroying ? 'Teardown cancelled' : 'Deployment cancelled';
    default:
      return destroying ? 'Teardown status unclear' : 'Deployment status unclear';
  }
}

export function planRunLabel(run: GeneratedPlanRunSummary): string {
  const destroying = modeOf(run) === 'destroy';
  switch (run.state) {
    case 'QUEUED':
    case 'PREPARING':
    case 'BUILD_STARTED':
    case 'BUILD_SUCCEEDED_UNVERIFIED':
      return destroying ? 'Teardown plan in progress' : 'Deployment plan in progress';
    case 'PLAN_READY_REVIEW_ONLY':
      return destroying ? 'Teardown plan ready · nothing deleted' : 'Plan ready · not applied';
    case 'FAILED':
      return destroying ? 'Teardown plan failed' : 'Plan generation failed';
    case 'RECONCILIATION_REQUIRED':
      return 'Plan status needs confirmation';
    default:
      return 'Plan status unclear';
  }
}

const BLOCKER_TEXT: Record<string, string> = {
  DURABLE_REMOTE_STATE_UNAVAILABLE:
    'This plan was made without the tenant-isolated Terraform state it needs. Start a new plan.',
  PLANNING_BOUNDARY_BLOCKED:
    'DavDeploy could not limit its AWS access to this plan, so it cannot be approved. Something in your AWS account may have been changed outside DavDeploy. Undo that change, then plan again.',
  COST_EVIDENCE_INCOMPLETE: 'The cost estimate is incomplete, so this plan cannot be approved yet.',
  EXECUTION_WORKSPACE_UNAVAILABLE:
    'The saved Terraform workspace for this plan is unavailable. Start a new plan.',
  PLAN_EXPIRED: 'This plan has expired. Plans expire 30 days after they are created. Plan again.',
  PERMISSION_PREFLIGHT_REQUIRED:
    'Check that your deploy role has every permission this plan needs before approving it.',
  ROLE_UPDATE_REQUIRED: 'Your deploy role needs one update before this plan can be approved.',
  PERMISSION_PREFLIGHT_FAILED:
    'The permission check could not confirm your deploy role. Run it again, or contact support.',
};

export function blockerText(code: string): string {
  return BLOCKER_TEXT[code] ?? 'This plan cannot be approved yet.';
}

/** The newest record of a list by when it last changed (a re-plan keeps its creation time). */
export function latestByChange<
  T extends { created_at?: string | null; updated_at?: string | null },
>(items: T[] | undefined): T | undefined {
  let latest: T | undefined;
  let latestAt = -Infinity;
  for (const item of items ?? []) {
    const at = serverTime(item.updated_at ?? item.created_at);
    const value = Number.isNaN(at) ? -Infinity : at;
    if (latest === undefined || value > latestAt) {
      latest = item;
      latestAt = value;
    }
  }
  return latest;
}

export interface SourcePackage {
  id: string;
  state: string;
  commit: string | null;
  failure: string | null;
  /** When packaging began, when the record says. */
  startedAt: string | null;
}

export const SOURCE_PACKAGE_ACTIVE_STATES = new Set(['QUEUED', 'SUBMITTED', 'RUNNING']);

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

/** The newest source package build for one revision, from its cloud execution records. */
export function sourcePackageOf(
  runs: Array<Record<string, unknown>> | undefined,
): SourcePackage | undefined {
  const run = (runs ?? []).find(
    (item) =>
      item.mode === 'AUTHENTICATED_SERVERLESS_CERTIFICATION' &&
      record(item.command).operation === 'build-artifact',
  );
  if (!run || typeof run.id !== 'string') return undefined;
  const environment = record(record(run.evidence).execution_environment);
  const commit = environment.DAVDEPLOY_CUSTOMER_SOURCE_COMMIT;
  const failure = record(run.outputs).failure_reason;
  return {
    id: run.id,
    state: typeof run.state === 'string' ? run.state : '',
    commit: typeof commit === 'string' && commit ? commit : null,
    failure: typeof failure === 'string' && failure ? failure : null,
    startedAt:
      [run.started_at, run.created_at].find((at): at is string => typeof at === 'string') ?? null,
  };
}

/** Which recovery route resolves a plan request that needs its outcome confirmed. */
export type PlanRecovery = 'build' | 'input' | 'generation';

const PLAN_RECOVERY_BY_ERROR: Record<string, PlanRecovery> = {
  BUILD_START_RECONCILIATION_REQUIRED: 'build',
  BUILD_INPUT_STAGE_RECONCILIATION_REQUIRED: 'build',
  PLAN_RESULT_RECONCILIATION_REQUIRED: 'build',
  BUILD_STATUS_UNCONFIRMED: 'build',
  RUNNER_CONFIGURATION_UNAVAILABLE: 'build',
  INPUT_STAGE_RECONCILIATION_REQUIRED: 'input',
  PROPOSAL_GENERATION_RECONCILIATION_REQUIRED: 'generation',
  PREPARATION_LEASE_EXPIRED: 'generation',
};

export function planRecoveryOf(run: GeneratedPlanRunSummary): PlanRecovery | undefined {
  if (run.state !== 'RECONCILIATION_REQUIRED' || !run.error_code) return undefined;
  return PLAN_RECOVERY_BY_ERROR[run.error_code];
}

export interface RevisionStatusLabels {
  plan?: string;
  apply?: string;
}

const timeOf = serverTime;

/**
 * The status lines Plan history shows for each revision, without stale claims:
 * a plan run is not shown once a later deployment used or replaced it, and a
 * deployment is marked as superseded when a newer one for the same plan exists.
 */
export function revisionStatusLabels(
  revisions: { id: string; plan_id: string; revision: number }[],
  latestRunsByRevision: Record<string, GeneratedPlanRunSummary>,
  latestAppliesByRevision: Record<string, GeneratedPlanApplyRunSummary>,
): Record<string, RevisionStatusLabels> {
  const newestApplyByPlan: Record<string, { run: GeneratedPlanApplyRunSummary; revision: number }> =
    {};
  for (const revision of revisions) {
    const run = latestAppliesByRevision[revision.id];
    if (!run) continue;
    const current = newestApplyByPlan[revision.plan_id];
    if (!current || timeOf(run.created_at) > timeOf(current.run.created_at)) {
      newestApplyByPlan[revision.plan_id] = { run, revision: revision.revision };
    }
  }
  const labels: Record<string, RevisionStatusLabels> = {};
  for (const revision of revisions) {
    const planRun = latestRunsByRevision[revision.id];
    const applyRun = latestAppliesByRevision[revision.id];
    const newest = newestApplyByPlan[revision.plan_id];
    const label: RevisionStatusLabels = {};
    const planAt = timeOf(planRun?.updated_at ?? planRun?.created_at);
    const applyAt = timeOf(applyRun?.created_at);
    // Times the API did not send prove nothing, so only a known later deployment hides a plan.
    if (planRun && !(applyRun && planAt && applyAt && applyAt >= planAt)) {
      label.plan = planRunLabel(planRun);
    }
    if (applyRun) {
      label.apply =
        newest &&
        newest.run.id !== applyRun.id &&
        applyAt &&
        timeOf(newest.run.created_at) > applyAt
          ? `${applyRunLabel(applyRun)} · superseded by revision ${newest.revision}`
          : applyRunLabel(applyRun);
    }
    labels[revision.id] = label;
  }
  return labels;
}
