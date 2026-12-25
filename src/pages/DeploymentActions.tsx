import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { newIdempotencyKey } from '../api/client';
import type {
  CustomerPlanRevision,
  GeneratedPlanApplyRunSummary,
  GeneratedPlanArtifact,
  GeneratedPlanRunSummary,
  PermissionPreflight,
} from '../api/contracts';
import type { useAuth } from '../auth/AuthContext';
import { useAsync } from '../hooks/useAsync';
import {
  APPLY_RUN_ACTIVE_STATES,
  blockerText,
  canRetryDispatch,
  modeOf,
  PLAN_RUN_ACTIVE_STATES,
} from './novaLifecycle';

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
  deployment,
  teardown,
  onChanged,
}: {
  review: CustomerPlanRevision;
  api: Api;
  isAdmin: boolean;
  latestPlan: GeneratedPlanRunSummary | undefined;
  deployment: GeneratedPlanApplyRunSummary | undefined;
  teardown: GeneratedPlanApplyRunSummary | undefined;
  onChanged: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const operation = [deployment, teardown].find(
    (item) => item && latestPlan && item.artifact_id === latestPlan.artifact_id,
  );
  const active =
    (latestPlan !== undefined && PLAN_RUN_ACTIVE_STATES.has(latestPlan.state)) ||
    (operation !== undefined && APPLY_RUN_ACTIVE_STATES.has(operation.state));

  useEffect(() => {
    if (!active) return undefined;
    const timer = window.setInterval(onChanged, POLL_MS);
    return () => window.clearInterval(timer);
  }, [active, onChanged]);

  async function act(run: () => Promise<unknown>, success: string, failure: string) {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await run();
      setMessage(success);
      onChanged();
    } catch (reason) {
      setError(errorText(reason, failure));
    } finally {
      setBusy(false);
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
            retrySafe: false,
          },
        ),
      mode === 'destroy'
        ? 'Teardown plan requested. Nothing is deleted until you approve it.'
        : 'Deployment plan requested. Nothing changes in AWS until you approve and deploy it.',
      'The plan request failed.',
    );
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
      <p className="muted" role="status">
        This page refreshes every few seconds while the{' '}
        {modeOf(operation) === 'destroy' ? 'teardown' : 'deployment'} runs.
      </p>
    );
  } else if (!latestPlan) {
    body = (
      <div className="action-stack">
        <p>
          Create a Terraform plan for this approved revision. Planning reads your AWS account and
          changes nothing.
        </p>
        <button
          className="button button-primary"
          type="button"
          disabled={busy}
          onClick={() => void requestPlan('apply')}
        >
          Create deployment plan
        </button>
      </div>
    );
  } else if (PLAN_RUN_ACTIVE_STATES.has(latestPlan.state)) {
    body = (
      <p className="muted" role="status">
        This page refreshes every few seconds while the plan is created.
      </p>
    );
  } else if (latestPlan.state === 'FAILED') {
    body = (
      <div className="action-stack">
        <p>{latestPlan.error_summary || 'The plan could not be created.'}</p>
        <button
          className="button button-secondary"
          type="button"
          disabled={busy}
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
        </button>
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
      />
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
      {body}
    </section>
  );
}

function FinishedOperation({
  operation,
  isAdmin,
  busy,
  onTearDown,
  onRetryDispatch,
}: {
  operation: GeneratedPlanApplyRunSummary;
  isAdmin: boolean;
  busy: boolean;
  onTearDown: () => void;
  onRetryDispatch: () => void;
}) {
  if (canRetryDispatch(operation)) {
    return isAdmin ? (
      <div className="action-stack">
        <p>It did not start, so retrying cannot repeat any change.</p>
        <button
          className="button button-secondary"
          type="button"
          disabled={busy}
          onClick={onRetryDispatch}
        >
          Retry starting it
        </button>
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
        <button
          className="button button-secondary"
          type="button"
          disabled={busy}
          onClick={onTearDown}
        >
          Plan teardown
        </button>
      </div>
    );
  }
  if (operation.state === 'DESTROYED_VERIFIED') {
    return (
      <p>
        Nothing from this revision remains in your AWS account. To deploy again,{' '}
        <Link to="/plans/new">start a new plan</Link>.
      </p>
    );
  }
  return (
    <p>
      DavDeploy cannot safely take another step on its own here.{' '}
      <Link to="/settings">Contact workspace support</Link>.
    </p>
  );
}

function PlanReview({
  api,
  artifactId,
  mode,
  isAdmin,
  busy,
  act,
}: {
  api: Api;
  artifactId: string;
  mode: 'apply' | 'destroy';
  isAdmin: boolean;
  busy: boolean;
  act: (run: () => Promise<unknown>, success: string, failure: string) => Promise<void>;
}) {
  const artifactState = useAsync(
    (signal) =>
      api.request<GeneratedPlanArtifact>(
        `/api/v1/generated-plan-artifacts/${encodeURIComponent(artifactId)}`,
        { signal },
      ),
    [api, artifactId],
  );
  const artifact = artifactState.data;
  if (artifactState.loading && !artifact) return <p className="muted">Loading the plan…</p>;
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
  const preflight = artifact.permission_preflight;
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
              () =>
                api.request(
                  `/api/v1/generated-plan-artifacts/${encodeURIComponent(artifact.id)}/permission-preflight`,
                  { method: 'POST', retrySafe: false },
                ),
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
            <button
              className={destroying ? 'button button-danger' : 'button button-primary'}
              type="button"
              disabled={busy || artifact.state !== 'APPROVED'}
              onClick={() =>
                void run(
                  () =>
                    api.request(
                      `/api/v1/generated-plan-artifacts/${encodeURIComponent(artifact.id)}/apply`,
                      {
                        method: 'POST',
                        body: { manifest_sha256: artifact.manifest_sha256 },
                        idempotencyKey: `ui-apply-${artifact.id}`,
                        retrySafe: false,
                      },
                    ),
                  destroying ? 'Teardown started.' : 'Deployment started.',
                  destroying ? 'The teardown could not start.' : 'The deployment could not start.',
                )
              }
            >
              {destroying ? 'Tear down now' : 'Deploy now'}
            </button>
            {artifact.state !== 'APPROVED' ? (
              <p className="muted">
                {artifact.state === 'APPROVED_EXPIRED'
                  ? 'This approval has expired. Start a new plan to deploy.'
                  : 'The cost evidence for this approval is missing, so it cannot be applied.'}
              </p>
            ) : null}
          </div>
        ) : (
          <p>Approved. Waiting for a workspace administrator to start it.</p>
        )
      ) : blockers.length ? (
        <ul className="plan-blockers" aria-label="Why this plan cannot be approved yet">
          {blockers.map((code) => (
            <li key={code}>{blockerText(code)}</li>
          ))}
        </ul>
      ) : isAdmin ? (
        <div className="action-stack">
          <p>
            Approving records your decision for this exact plan. It does not start anything on its
            own.
          </p>
          <button
            className="button button-primary"
            type="button"
            disabled={busy || !artifact.approval_allowed}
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
          </button>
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
  const missing = [...preflight.missing_permissions, ...preflight.missing_role_actions];
  return (
    <div className="permission-preflight">
      <strong>Deploy role permissions</strong>
      {preflight.status === 'PASSED' ? (
        <p>Your deploy role has every permission this plan needs.</p>
      ) : preflight.status === 'ROLE_UPDATE_REQUIRED' ? (
        <>
          <p>
            Your deploy role is missing {missing.length} permission
            {missing.length === 1 ? '' : 's'} this plan needs. One role update adds all of them.
          </p>
          {missing.length ? (
            <ul aria-label="Missing permissions">
              {missing.map((action) => (
                <li key={action}>
                  <code>{action}</code>
                </li>
              ))}
            </ul>
          ) : null}
          {preflight.role_update ? (
            <p>
              In AWS CloudFormation, update the stack{' '}
              <a
                href={`https://console.aws.amazon.com/cloudformation/home#/stacks?filteringText=${encodeURIComponent(preflight.role_update.stack_name)}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                {preflight.role_update.stack_name}
              </a>{' '}
              with this template: <code>{preflight.role_update.template_url}</code>. Then check
              again.
            </p>
          ) : null}
        </>
      ) : preflight.status === 'REQUIRED' ? (
        <p>Not checked yet for this plan.</p>
      ) : (
        <p>The last check could not confirm your deploy role.</p>
      )}
      {preflight.status !== 'PASSED' ? (
        <button className="button button-secondary" type="button" disabled={busy} onClick={onCheck}>
          Check permissions
        </button>
      ) : null}
    </div>
  );
}
