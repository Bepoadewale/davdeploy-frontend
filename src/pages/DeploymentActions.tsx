import { useEffect, useState, type ReactNode } from 'react';
import { ActionButton, WaitProgress } from '../components/Progress';
import { Link } from 'react-router-dom';
import { ApiError, newIdempotencyKey } from '../api/client';
import type {
  CustomerPlanRevision,
  DatabaseSnapshot,
  GeneratedPlanApplyRunSummary,
  GeneratedPlanArtifact,
  GeneratedPlanRunSummary,
  PermissionPreflight,
} from '../api/contracts';
import type { useAuth } from '../auth/AuthContext';
import { RoleUpdateInstructions } from '../components/RoleUpdate';
import { useAsync } from '../hooks/useAsync';
import { serverDate } from '../utils/serverTime';
import {
  APPLY_RUN_ACTIVE_STATES,
  blockerText,
  canRetryDispatch,
  modeOf,
  PLAN_RUN_ACTIVE_STATES,
  planRecoveryOf,
  SOURCE_PACKAGE_ACTIVE_STATES,
  sourcePackageOf,
} from './novaLifecycle';

import { checkPermissions, PERMISSION_CHECK_RUNNING } from './permissionCheck';
import { supportReferenceHref } from './supportReference';
type Api = ReturnType<typeof useAuth>['api'];

const POLL_MS = 10_000;

function money(minor: number | null | undefined, currency: string | null | undefined): string {
  if (typeof minor !== 'number') return 'unknown';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currency || 'USD',
  }).format(minor / 100);
}

function errorText(error: unknown, fallback: string): string {
  if (error instanceof ApiError && error.code === 'organization_rate_limited') {
    const policy =
      error.limitPerMinute !== undefined && error.burstAllowance !== undefined
        ? `Plan generation is limited to ${error.limitPerMinute} requests per minute, with up to ${error.burstAllowance} extra requests for a short burst. `
        : 'Plan generation is temporarily limited for this organization. ';
    const retry =
      error.retryAfterSeconds !== undefined
        ? `Try again in about ${error.retryAfterSeconds} ${
            error.retryAfterSeconds === 1 ? 'second' : 'seconds'
          }. `
        : 'Wait for the retry period shown by the API, then try again. ';
    return `${policy}${retry}This request did not deploy or change your AWS infrastructure.`;
  }
  return error instanceof Error && error.message ? error.message : fallback;
}

/**
 * The next governed action for an approved revision on the hosted lifecycle.
 *
 * The backend authorizes every call; this only offers the action the current
 * records allow and explains why when none is available.
 */
export function DeploymentActions({
  review,
  api,
  isAdmin,
  latestPlan,
  latestDeployPlan,
  deployment,
  teardown,
  onChanged,
  onReviewChanged,
  updating = false,
}: {
  review: CustomerPlanRevision;
  api: Api;
  isAdmin: boolean;
  latestPlan: GeneratedPlanRunSummary | undefined;
  /** The newest deploy-mode plan request, which can be planned again after a teardown. */
  latestDeployPlan?: GeneratedPlanRunSummary | undefined;
  deployment: GeneratedPlanApplyRunSummary | undefined;
  teardown: GeneratedPlanApplyRunSummary | undefined;
  onChanged: () => void;
  /** Reloads the revision, whose records include the source package build. */
  onReviewChanged?: () => void;
  /** The records are being read again, so what this offers may be out of date. */
  updating?: boolean;
}) {
  const [acting, setActing] = useState(false);
  const busy = acting || updating;
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const operation = [deployment, teardown].find(
    (item) => item && latestPlan && item.artifact_id === latestPlan.artifact_id,
  );
  const active =
    (latestPlan !== undefined && PLAN_RUN_ACTIVE_STATES.has(latestPlan.state)) ||
    (operation !== undefined && APPLY_RUN_ACTIVE_STATES.has(operation.state));
  const sourcePackage = sourcePackageOf(review.cloud_execution_runs);
  const packaging =
    sourcePackage !== undefined && SOURCE_PACKAGE_ACTIVE_STATES.has(sourcePackage.state);

  useEffect(() => {
    if (!active) return undefined;
    const timer = window.setInterval(onChanged, POLL_MS);
    return () => window.clearInterval(timer);
  }, [active, onChanged]);

  // What was requested is old news once the job it started has ended.
  useEffect(() => (active ? () => setMessage(null) : undefined), [active]);

  useEffect(() => {
    if (!packaging || !onReviewChanged) return undefined;
    const timer = window.setInterval(onReviewChanged, POLL_MS);
    return () => window.clearInterval(timer);
  }, [packaging, onReviewChanged]);

  async function act(run: () => Promise<unknown>, success: string, failure: string) {
    setActing(true);
    setError(null);
    setMessage(null);
    try {
      await run();
      setMessage(success);
      onChanged();
      onReviewChanged?.();
    } catch (reason) {
      setError(errorText(reason, failure));
    } finally {
      setActing(false);
    }
  }

  function requestPlan(mode: 'apply' | 'destroy') {
    return act(
      () =>
        api.request(
          `/api/v1/customer-plan-revisions/${encodeURIComponent(review.id)}/generated-plan-runs`,
          {
            method: 'POST',
            body: { content_digest: review.content_digest, mode },
            idempotencyKey: newIdempotencyKey(),
          },
        ),
      mode === 'destroy'
        ? 'Teardown plan requested. Nothing is deleted until you approve it.'
        : 'Deployment plan requested. Nothing changes in AWS until you approve and deploy it.',
      'The plan request failed.',
    );
  }

  function replan(run: GeneratedPlanRunSummary) {
    return act(
      () =>
        api.request(`/api/v1/generated-plan-runs/${encodeURIComponent(run.id)}/replan`, {
          method: 'POST',
          idempotencyKey: newIdempotencyKey(),
        }),
      'A fresh plan was requested. Review and approve it before anything changes in AWS.',
      'The new plan could not be requested.',
    );
  }

  function packageSource() {
    const target = review.content.target ?? {};
    return act(
      async () => {
        const created = await api.request<{ id: string }>(
          `/api/v1/customer-plan-revisions/${encodeURIComponent(review.id)}/cloud-execution-runs`,
          {
            method: 'POST',
            body: {
              content_digest: review.content_digest,
              expected_account_id: target.account_id,
              expected_region: target.region,
              mode: 'AUTHENTICATED_SERVERLESS_CERTIFICATION',
              serverless_operation: 'build-artifact',
            },
            retrySafe: false,
          },
        );
        await startPackage(created.id);
      },
      'Packaging started. This page refreshes while it runs.',
      'Packaging could not start.',
    );
  }

  function startPackage(runId: string) {
    return api.request(`/api/v1/cloud-execution-runs/${encodeURIComponent(runId)}/execute`, {
      method: 'POST',
      body: {
        content_digest: review.content_digest,
        confirmation: 'RUN_SERVERLESS_CERTIFICATION_PHASE',
      },
      retrySafe: false,
    });
  }

  const feedback = (
    <>
      {message ? (
        <div className="notice notice-success" role="status">
          {message}
        </div>
      ) : null}
      {error ? (
        <div className="notice notice-error" role="alert">
          {error}
        </div>
      ) : null}
    </>
  );

  let body: ReactNode = null;
  if (operation && !APPLY_RUN_ACTIVE_STATES.has(operation.state)) {
    body = (
      <FinishedOperation
        operation={operation}
        isAdmin={isAdmin}
        busy={busy}
        onRedeploy={
          modeOf(operation) === 'destroy' &&
          latestDeployPlan &&
          latestDeployPlan.state === 'PLAN_READY_REVIEW_ONLY'
            ? () => void replan(latestDeployPlan)
            : undefined
        }
        onPlanAgain={
          latestPlan &&
          latestPlan.state === 'PLAN_READY_REVIEW_ONLY' &&
          latestPlan.artifact_id === operation.artifact_id
            ? () => void replan(latestPlan)
            : undefined
        }
        onTearDown={() => void requestPlan('destroy')}
        onRetryDispatch={() =>
          void act(
            () =>
              api.request(
                `/api/v1/generated-plan-apply-runs/${encodeURIComponent(operation.id)}/retry-dispatch`,
                { method: 'POST', retrySafe: false },
              ),
            'Queued again.',
            'The retry failed.',
          )
        }
      />
    );
  } else if (operation) {
    body = (
      <JobProgress
        label={modeOf(operation) === 'destroy' ? 'Tearing down…' : 'Deploying…'}
        startedAt={operation.started_at ?? operation.created_at}
        halfLife={240}
        note={`This page refreshes every few seconds while the ${modeOf(operation) === 'destroy' ? 'teardown' : 'deployment'} runs.`}
      />
    );
  } else if (!latestPlan && sourcePackage?.state !== 'ARTIFACT_READY') {
    body = (
      <SourcePackageStep
        sourcePackage={sourcePackage}
        isAdmin={isAdmin}
        busy={busy}
        onPackage={() => void packageSource()}
        onStart={(id) =>
          void act(
            () => startPackage(id),
            'Packaging started. This page refreshes while it runs.',
            'Packaging could not start.',
          )
        }
      />
    );
  } else if (!latestPlan) {
    body = (
      <div className="action-stack">
        <p>
          Your code is packaged
          {sourcePackage?.commit ? (
            <>
              {' '}
              at commit <code>{sourcePackage.commit.slice(0, 12)}</code>
            </>
          ) : null}
          . Create a Terraform plan for this approved revision. Planning reads your AWS account and
          changes nothing; if an earlier revision is deployed, the plan shows the changes to it.
        </p>
        <ActionButton
          className="button button-primary"
          type="button"
          busy={busy}
          onClick={() => void requestPlan('apply')}
        >
          Create deployment plan
        </ActionButton>
      </div>
    );
  } else if (PLAN_RUN_ACTIVE_STATES.has(latestPlan.state)) {
    body = (
      <JobProgress
        label="Creating the plan…"
        startedAt={latestPlan.updated_at ?? latestPlan.started_at ?? latestPlan.created_at}
        halfLife={90}
        note="This page refreshes every few seconds while the plan is created."
      />
    );
  } else if (latestPlan.state === 'FAILED') {
    body = (
      <div className="action-stack">
        <p>{latestPlan.error_summary || 'The plan could not be created.'}</p>
        <ActionButton
          className="button button-secondary"
          type="button"
          busy={busy}
          onClick={() =>
            void act(
              () =>
                api.request(
                  `/api/v1/generated-plan-runs/${encodeURIComponent(latestPlan.id)}/retry`,
                  { method: 'POST', idempotencyKey: newIdempotencyKey(), retrySafe: false },
                ),
              'Plan requested again.',
              'The retry failed.',
            )
          }
        >
          Retry plan
        </ActionButton>
      </div>
    );
  } else if (latestPlan.state === 'PLAN_READY_REVIEW_ONLY' && latestPlan.artifact_id) {
    body = (
      <PlanReview
        api={api}
        artifactId={latestPlan.artifact_id}
        mode={modeOf(latestPlan)}
        isAdmin={isAdmin}
        busy={busy}
        act={act}
        onReplan={() => void replan(latestPlan)}
      />
    );
  } else if (planRecoveryOf(latestPlan)) {
    const recovery = planRecoveryOf(latestPlan);
    const path = (route: string) =>
      `/api/v1/generated-plan-runs/${encodeURIComponent(latestPlan.id)}/${route}`;
    const recover = (route: string, body: unknown, success: string) =>
      void act(
        () => api.request(path(route), { method: 'POST', body, retrySafe: false }),
        success,
        'The plan’s status could not be confirmed.',
      );
    body = !isAdmin ? (
      <p>
        This plan needs its status confirmed. A workspace administrator can check it from this page.
      </p>
    ) : recovery === 'build' ? (
      <div className="action-stack">
        <p>
          DavDeploy lost track of the plan’s build. Checking finds that exact build in your account
          and continues it; it never starts a second one.
        </p>
        <ActionButton
          className="button button-secondary"
          type="button"
          busy={busy}
          onClick={() => recover('reconcile-build', undefined, 'Status checked.')}
        >
          Check the plan’s status
        </ActionButton>
      </div>
    ) : recovery === 'input' ? (
      <div className="action-stack">
        <p>
          It is unclear whether the plan’s input was saved. The plan had not started, so checking or
          discarding this attempt cannot change anything in AWS.
        </p>
        <ActionButton
          className="button button-secondary"
          type="button"
          busy={busy}
          onClick={() => recover('reconcile-input', { abandon_attempt: false }, 'Status checked.')}
        >
          Check again
        </ActionButton>
        <ActionButton
          className="button button-quiet"
          type="button"
          busy={busy}
          onClick={() =>
            recover(
              'reconcile-input',
              { abandon_attempt: true },
              'Attempt discarded. You can retry the plan.',
            )
          }
        >
          Discard this attempt
        </ActionButton>
      </div>
    ) : (
      <div className="action-stack">
        <p>
          The plan was interrupted while it was being written. Discard this attempt, then retry the
          plan; nothing reached AWS.
        </p>
        <ActionButton
          className="button button-secondary"
          type="button"
          busy={busy}
          onClick={() =>
            recover(
              'reconcile-generation',
              { abandon_attempt: true },
              'Attempt discarded. You can retry the plan.',
            )
          }
        >
          Discard this attempt
        </ActionButton>
      </div>
    );
  } else {
    body = (
      <p>
        This plan needs its status confirmed before anything else can happen.{' '}
        <Link to="/settings">Contact workspace support</Link>.
      </p>
    );
  }

  return (
    <section className="deployment-actions" aria-labelledby="deployment-actions-title">
      <h4 id="deployment-actions-title">Next action</h4>
      {feedback}
      {operation ? (
        <Link
          className="button button-quiet"
          to={supportReferenceHref({ kind: 'generated_plan_apply_run', id: operation.id })}
        >
          Get help with this deployment run
        </Link>
      ) : null}
      {body}
    </section>
  );
}

/** A job that runs for minutes in AWS. It counts from the job's own start, so a reload keeps its place. */
function JobProgress({
  label,
  startedAt,
  halfLife,
  note,
}: {
  label: string;
  startedAt?: string | null;
  halfLife: number;
  note: string;
}) {
  const started = startedAt ? serverDate(startedAt).getTime() : Number.NaN;
  return (
    <div className="action-stack">
      <WaitProgress
        active
        label={label}
        halfLife={halfLife}
        startedAt={Number.isFinite(started) ? started : undefined}
        hint={null}
      />
      <p className="muted">{note} The percentage is an estimate.</p>
    </div>
  );
}

function SourcePackageStep({
  sourcePackage,
  isAdmin,
  busy,
  onPackage,
  onStart,
}: {
  sourcePackage: ReturnType<typeof sourcePackageOf>;
  isAdmin: boolean;
  busy: boolean;
  onPackage: () => void;
  onStart: (id: string) => void;
}) {
  if (sourcePackage && SOURCE_PACKAGE_ACTIVE_STATES.has(sourcePackage.state)) {
    return (
      <JobProgress
        label="Packaging your code…"
        startedAt={sourcePackage.startedAt}
        halfLife={90}
        note="This page refreshes every few seconds."
      />
    );
  }
  if (!isAdmin) {
    return <p>A workspace administrator packages your code before the first plan.</p>;
  }
  if (sourcePackage?.state === 'READY_FOR_OPERATOR_SERVERLESS_CERTIFICATION') {
    return (
      <div className="action-stack">
        <p>Packaging was requested but has not started.</p>
        <ActionButton
          className="button button-primary"
          type="button"
          busy={busy}
          onClick={() => onStart(sourcePackage.id)}
        >
          Start packaging
        </ActionButton>
      </div>
    );
  }
  return (
    <div className="action-stack">
      {sourcePackage ? (
        <p>{sourcePackage.failure || 'The last packaging attempt did not finish.'}</p>
      ) : null}
      <p>
        First, package your code: DavDeploy builds the head of the approved branch, pinned to one
        commit, so the plan deploys exactly that code. Nothing changes in AWS.
      </p>
      <ActionButton className="button button-primary" type="button" busy={busy} onClick={onPackage}>
        {sourcePackage ? 'Package again' : 'Package source code'}
      </ActionButton>
    </div>
  );
}

function FinishedOperation({
  operation,
  isAdmin,
  busy,
  onTearDown,
  onRedeploy,
  onPlanAgain,
  onRetryDispatch,
}: {
  operation: GeneratedPlanApplyRunSummary;
  isAdmin: boolean;
  busy: boolean;
  onTearDown: () => void;
  onRedeploy?: () => void;
  onPlanAgain?: () => void;
  onRetryDispatch: () => void;
}) {
  if (canRetryDispatch(operation)) {
    return isAdmin ? (
      <div className="action-stack">
        <p>It did not start, so retrying cannot repeat any change.</p>
        <ActionButton
          className="button button-secondary"
          type="button"
          busy={busy}
          onClick={onRetryDispatch}
        >
          Retry starting it
        </ActionButton>
      </div>
    ) : (
      <p>A workspace administrator can retry it.</p>
    );
  }
  if (
    modeOf(operation) === 'apply' &&
    (operation.state === 'APPLIED_HEALTHY' || operation.state === 'APPLIED_UNHEALTHY')
  ) {
    return (
      <div className="action-stack">
        <p>
          To remove this deployment, create a teardown plan. It lists everything that will be
          deleted, and nothing is deleted until it is approved.
        </p>
        <ActionButton
          className="button button-secondary"
          type="button"
          busy={busy}
          onClick={onTearDown}
        >
          Plan teardown
        </ActionButton>
      </div>
    );
  }
  if (
    onPlanAgain &&
    (operation.state === 'RECONCILIATION_REQUIRED' || operation.state === 'FAILED') &&
    operation.error_code === 'APPLY_BUILD_FAILED'
  ) {
    return (
      <div className="action-stack">
        <p>
          {modeOf(operation) === 'destroy' ? 'The teardown' : 'The deployment'} stopped before it
          finished, so some resources may already exist in your AWS account. A saved plan runs only
          once: make a fresh plan from what is there now. It needs its own review and approval.
        </p>
        <ActionButton
          className="button button-secondary"
          type="button"
          busy={busy}
          onClick={onPlanAgain}
        >
          Plan again
        </ActionButton>
      </div>
    );
  }
  if (operation.state === 'DESTROYED_VERIFIED') {
    return onRedeploy ? (
      <div className="action-stack">
        <p>
          Nothing from this revision remains in your AWS account. To deploy it again, make a fresh
          plan; it needs its own review and approval.
        </p>
        <DatabaseSnapshots snapshots={operation.database_snapshots} />
        <ActionButton
          className="button button-secondary"
          type="button"
          busy={busy}
          onClick={onRedeploy}
        >
          Plan a new deployment
        </ActionButton>
      </div>
    ) : (
      <div className="action-stack">
        <p>
          Nothing from this revision remains in your AWS account. To deploy again,{' '}
          <Link to="/plans/new">start a new plan</Link>.
        </p>
        <DatabaseSnapshots snapshots={operation.database_snapshots} />
      </div>
    );
  }
  return (
    <p>
      DavDeploy cannot safely take another step on its own here.{' '}
      <Link to="/settings">Contact workspace support</Link>.
    </p>
  );
}

function DatabaseSnapshots({ snapshots }: { snapshots?: DatabaseSnapshot[] }) {
  if (!snapshots?.length) return null;
  return (
    <>
      {snapshots.map((snapshot) =>
        snapshot.status === 'RETAINED' ? (
          <div key={snapshot.name} className="snapshot-note">
            <p>
              Your database's final snapshot was kept: <code>{snapshot.name}</code> in{' '}
              {snapshot.region}. You can restore from it in the RDS console. AWS bills its storage
              until you delete it, under Snapshots in the RDS console or with:
            </p>
            <pre>
              <code>
                aws rds delete-db-cluster-snapshot --db-cluster-snapshot-identifier {snapshot.name}{' '}
                --region {snapshot.region}
              </code>
            </pre>
          </div>
        ) : (
          <p key={snapshot.name} className="snapshot-note">
            The database was deleted without a final snapshot, as chosen for this teardown.
          </p>
        ),
      )}
    </>
  );
}

function PlanReview({
  api,
  artifactId,
  mode,
  isAdmin,
  busy,
  act,
  onReplan,
}: {
  api: Api;
  artifactId: string;
  mode: 'apply' | 'destroy';
  isAdmin: boolean;
  busy: boolean;
  act: (run: () => Promise<unknown>, success: string, failure: string) => Promise<void>;
  onReplan: () => void;
}) {
  const artifactState = useAsync(
    (signal) =>
      api.request<GeneratedPlanArtifact>(
        `/api/v1/generated-plan-artifacts/${encodeURIComponent(artifactId)}`,
        { signal },
      ),
    [api, artifactId],
  );
  // A teardown keeps the database's final snapshot unless the administrator chooses otherwise.
  const [keepSnapshot, setKeepSnapshot] = useState(true);
  const artifact = artifactState.data;
  if (artifactState.loading && !artifact) return <WaitProgress active label="Loading the plan…" />;
  if (artifactState.error || !artifact)
    return (
      <div className="action-stack">
        <p>The plan details could not be loaded.</p>
        <button className="button button-secondary" type="button" onClick={artifactState.reload}>
          Try again
        </button>
      </div>
    );

  const destroying = (artifact.plan_mode ?? mode) === 'destroy';
  const summary = artifact.summary ?? {};
  const changed = (count: number | undefined) => count ?? 0;
  const pricing = artifact.pricing;
  const blockers = (artifact.approval_blockers ?? []).filter((code) => code !== 'ALREADY_APPROVED');
  const expired =
    artifact.state === 'EXPIRED' ||
    artifact.state === 'APPROVED_EXPIRED' ||
    blockers.includes('PLAN_EXPIRED');
  // A plan granted no apply scope is never approvable; the API plans it again.
  const planAgain =
    expired || blockers.includes('PLANNING_BOUNDARY_BLOCKED') ? (
      <ActionButton
        className="button button-secondary"
        type="button"
        busy={busy}
        onClick={onReplan}
      >
        Plan again
      </ActionButton>
    ) : null;
  const preflight = artifact.permission_preflight;
  const snapshotChoice = destroying && artifact.database_final_snapshot_choice === true;
  const discard = snapshotChoice && !keepSnapshot;
  const run = async (work: () => Promise<unknown>, success: string, failure: string) => {
    await act(work, success, failure);
    artifactState.reload();
  };

  return (
    <div className="plan-review-actions">
      <h5>{destroying ? 'Teardown plan' : 'Deployment plan'}</h5>
      <ul className="plan-change-counts" aria-label="Planned changes">
        <li>{changed(summary.create_count)} to create</li>
        <li>{changed(summary.update_count)} to update</li>
        <li>{changed(summary.replacement_count)} to replace</li>
        <li>{changed(summary.delete_count)} to delete</li>
      </ul>
      <p>
        Target: AWS account {artifact.target.account_id}, {artifact.target.region}.
      </p>
      {pricing ? (
        <p>
          {pricing.status === 'COMPLETE'
            ? `Estimated cost after this change: ${money(pricing.monthly_low_minor, pricing.currency)}–${money(pricing.monthly_high_minor, pricing.currency)} a month`
            : 'The cost estimate is incomplete.'}
          {typeof pricing.monthly_budget_minor === 'number'
            ? ` (budget ${money(pricing.monthly_budget_minor, pricing.currency)} a month).`
            : '.'}
        </p>
      ) : null}
      {artifact.policy?.findings?.length ? (
        <div>
          <strong>Review notes</strong>
          <ul>
            {artifact.policy.findings.map((finding, index) => (
              <li key={`${finding.code ?? 'finding'}-${index}`}>
                {finding.message ?? finding.code}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {preflight ? (
        <PreflightResult
          preflight={preflight}
          busy={busy}
          onCheck={() =>
            void run(
              () => checkPermissions(api, artifact.id),
              'Permission check finished.',
              'The permission check failed.',
            )
          }
        />
      ) : null}
      {artifact.approval ? (
        isAdmin ? (
          <div className="action-stack">
            <p>
              Approved{artifact.approval.is_self_approval ? ' by you' : ''}. Only this exact plan
              can be applied.
            </p>
            {snapshotChoice ? (
              <fieldset className="snapshot-choice" disabled={busy}>
                <legend>Database backup</legend>
                <label>
                  <input
                    type="radio"
                    name={`snapshot-${artifact.id}`}
                    checked={keepSnapshot}
                    onChange={() => setKeepSnapshot(true)}
                  />{' '}
                  Keep a final snapshot of the database (recommended). It stays in your AWS account,
                  billed for its storage, until you delete it.
                </label>
                <label>
                  <input
                    type="radio"
                    name={`snapshot-${artifact.id}`}
                    checked={!keepSnapshot}
                    onChange={() => setKeepSnapshot(false)}
                  />{' '}
                  Delete the database without a snapshot. Its data cannot be recovered.
                </label>
              </fieldset>
            ) : null}
            <ActionButton
              className={destroying ? 'button button-danger' : 'button button-primary'}
              type="button"
              busy={busy}
              disabled={artifact.state !== 'APPROVED'}
              onClick={() =>
                void run(
                  () =>
                    api.request(
                      `/api/v1/generated-plan-artifacts/${encodeURIComponent(artifact.id)}/apply`,
                      {
                        method: 'POST',
                        body: {
                          manifest_sha256: artifact.manifest_sha256,
                          ...(snapshotChoice
                            ? { database_final_snapshot: discard ? 'DISCARD' : 'RETAIN' }
                            : {}),
                        },
                        // One key per plan: a retried or repeated deploy or teardown is the same one.
                        idempotencyKey: `ui-apply-${artifact.id}${discard ? '-discard' : ''}`,
                      },
                    ),
                  destroying ? 'Teardown started.' : 'Deployment started.',
                  destroying ? 'The teardown could not start.' : 'The deployment could not start.',
                )
              }
            >
              {destroying
                ? discard
                  ? 'Tear down and delete the data'
                  : 'Tear down now'
                : 'Deploy now'}
            </ActionButton>
            {artifact.state !== 'APPROVED' ? (
              <p className="muted">
                {artifact.state === 'APPROVED_EXPIRED'
                  ? 'This approval has expired. Plan again to deploy.'
                  : 'The cost evidence for this approval is missing, so it cannot be applied.'}
              </p>
            ) : null}
            {planAgain}
          </div>
        ) : (
          <p>Approved. Waiting for a workspace administrator to start it.</p>
        )
      ) : blockers.length ? (
        <div className="action-stack">
          <ul className="plan-blockers" aria-label="Why this plan cannot be approved yet">
            {blockers.map((code) => (
              <li key={code}>{blockerText(code)}</li>
            ))}
          </ul>
          {planAgain}
        </div>
      ) : isAdmin ? (
        <div className="action-stack">
          <p>
            Approving records your decision for this exact plan. It does not start anything on its
            own.
          </p>
          <ActionButton
            className="button button-primary"
            type="button"
            busy={busy}
            disabled={!artifact.approval_allowed}
            onClick={() =>
              void run(
                () =>
                  api.request(
                    `/api/v1/generated-plan-artifacts/${encodeURIComponent(artifact.id)}/approve`,
                    {
                      method: 'POST',
                      body: { manifest_sha256: artifact.manifest_sha256 },
                      retrySafe: false,
                    },
                  ),
                'Plan approved.',
                'The approval failed.',
              )
            }
          >
            {destroying ? 'Approve this teardown' : 'Approve this plan'}
          </ActionButton>
        </div>
      ) : (
        <p>Waiting for a workspace administrator to approve this plan.</p>
      )}
    </div>
  );
}

function PreflightResult({
  preflight,
  busy,
  onCheck,
}: {
  preflight: PermissionPreflight;
  busy: boolean;
  onCheck: () => void;
}) {
  const missingRoleActions = preflight.missing_role_actions;
  const missingPermissions = preflight.missing_permissions;
  return (
    <div className="permission-preflight">
      <strong>Deploy role permissions</strong>
      {preflight.status === 'PASSED' ? (
        <p>Your deploy role has every permission this plan needs.</p>
      ) : preflight.status === 'ROLE_UPDATE_REQUIRED' ? (
        <>
          {missingRoleActions.length ? (
            <p>
              Your deploy role is missing {missingRoleActions.length} action
              {missingRoleActions.length === 1 ? '' : 's'} this plan needs. One update adds all of
              them.
            </p>
          ) : (
            <p>
              Your deploy role profile is out of date. Apply the stack update below before approving
              this plan.
            </p>
          )}
          {missingRoleActions.length ? (
            <ul aria-label="Missing permissions">
              {missingRoleActions.map((action) => (
                <li key={action}>
                  <code>{action}</code>
                </li>
              ))}
            </ul>
          ) : null}
          {preflight.role_update ? <RoleUpdateInstructions update={preflight.role_update} /> : null}
        </>
      ) : preflight.status === 'PERMISSION_GAP' ? (
        <>
          <p>
            This plan needs {missingPermissions.length} AWS permission
            {missingPermissions.length === 1 ? '' : 's'} that the connected account currently
            denies. Ask the AWS account administrator to review the actions and resources below,
            including any permission boundary or organization policy, then check again.
          </p>
          {missingPermissions.length ? (
            <ul aria-label="Missing permissions">
              {missingPermissions.map((permission, index) => {
                const gap = typeof permission === 'string' ? { action: permission } : permission;
                return (
                  <li key={`${gap.action}-${'resource' in gap ? gap.resource : index}`}>
                    <code>{gap.action}</code>
                    {'resource' in gap ? (
                      <>
                        {' on '}
                        <code>{gap.resource}</code>
                        {' ('}
                        <code>{gap.decision}</code>
                        {')'}
                      </>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          ) : null}
          <p>
            DavDeploy will not retry deployment with broader access. Re-run the permission check
            after the AWS policy is corrected.
          </p>
        </>
      ) : preflight.status === 'REQUIRED' ? (
        <p>Not checked yet for this plan.</p>
      ) : PERMISSION_CHECK_RUNNING.has(preflight.status) ? (
        <p role="status">Checking your deploy role against this plan…</p>
      ) : (
        <p>The last check could not confirm your deploy role.</p>
      )}
      {preflight.status !== 'PASSED' ? (
        <ActionButton
          className="button button-secondary"
          type="button"
          busy={busy}
          halfLife={20}
          onClick={onCheck}
        >
          Check permissions
        </ActionButton>
      ) : null}
    </div>
  );
}
