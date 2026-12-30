import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import type { CustomerPlanRevision, DashboardResponse } from '../api/contracts';
import { AsyncRegion } from '../components/AsyncRegion';
import { EmptyState } from '../components/EmptyState';
import { StatusBadge } from '../components/StatusBadge';
import { ProductVisual } from '../components/ProductVisual';
import { useAsync } from '../hooks/useAsync';
import { serverDate } from '../utils/serverTime';

function formatDate(value?: string) {
  return value
    ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(
        serverDate(value),
      )
    : 'Date unavailable';
}

export default function OverviewPage() {
  const { api, profile } = useAuth();
  const administrator = profile?.user.role === 'administrator';
  const state = useAsync(
    async (signal) => {
      const [dashboard, queue] = await Promise.all([
        api.request<DashboardResponse>('/api/v1/dashboard', { signal }),
        // A failed review queue must not hide the rest of the workspace.
        administrator
          ? api
              .request<CustomerPlanRevision[]>(
                '/api/v1/admin/customer-plan-revisions?state=SUBMITTED',
                { signal },
              )
              .catch((error: unknown) => {
                if (signal.aborted) throw error;
                return null;
              })
          : Promise.resolve([] as CustomerPlanRevision[]),
      ]);
      return { dashboard, queue };
    },
    [api, administrator],
  );

  const roleCopy = administrator
    ? {
        eyebrow: 'Administrator workspace',
        title: 'Keep the next cloud decision moving.',
      }
    : {
        eyebrow: 'Developer workspace',
        title: 'Turn the next big idea into a clear plan.',
      };
  const emptyWorkspace =
    state.data != null &&
    !state.data.dashboard.projects.length &&
    !state.data.dashboard.plans.length &&
    !state.data.dashboard.cloud_connections.length &&
    state.data.queue !== null &&
    !state.data.queue.length;
  const showFirstPlanGuide =
    state.data != null &&
    state.data.dashboard.plans.length === 0 &&
    (emptyWorkspace || !administrator);
  const hasVerifiedAwsConnection =
    state.data?.dashboard.cloud_connections.some(
      (connection) => connection.setup_state === 'VERIFIED',
    ) ?? false;

  return (
    <div className="page workspace-overview">
      <header className="page-heading workspace-overview-heading visual-page-heading">
        <div>
          <p className="eyebrow">{roleCopy.eyebrow}</p>
          <h1>{roleCopy.title}</h1>
        </div>
        <ProductVisual kind="overview" />
        <Link className="button button-primary" to="/plans/new">
          <span aria-hidden="true">+</span> Create plan
        </Link>
      </header>
      <AsyncRegion
        loading={state.loading}
        error={state.error}
        onRetry={state.reload}
        label="workspace overview"
      >
        {state.data ? (
          showFirstPlanGuide ? (
            <section className="panel workspace-first-plan">
              <div>
                <p className="eyebrow">Your first deployment</p>
                <h1>Start with a clear cloud plan.</h1>
                <p>
                  Choose a repository and describe what it should do. Connect your AWS account when
                  prompted, then review the exact plan and estimate. Approval alone does not deploy
                  anything.
                </p>
                <Link className="button button-primary" to="/plans/new">
                  Start setup
                </Link>
                <p className="workspace-first-plan-help">
                  Need help? <Link to="/help">Read the in-app guide</Link> or review the{' '}
                  <Link to="/connections">AWS connection steps</Link>.
                </p>
              </div>
              <ol aria-label="First deployment setup">
                <li>
                  <span>1</span>
                  <div>
                    <b>Choose your repository and describe the workload</b>
                    <small>Public repositories work without a GitHub installation.</small>
                  </div>
                </li>
                <li>
                  <span aria-hidden="true">{hasVerifiedAwsConnection ? '✓' : '2'}</span>
                  <div>
                    <b>
                      {hasVerifiedAwsConnection
                        ? 'AWS account verified'
                        : 'Connect your AWS account'}
                    </b>
                    <small>
                      {hasVerifiedAwsConnection
                        ? 'Check the role status on Connections; plan and deploy roles are reviewed separately.'
                        : 'DavDeploy opens AWS for your review and never asks for cloud credentials.'}
                    </small>
                  </div>
                  <Link to="/connections">{hasVerifiedAwsConnection ? 'View' : 'Connect'}</Link>
                </li>
                <li>
                  <span>3</span>
                  <div>
                    <b>Review before anything changes</b>
                    <small>
                      See resources, estimate, assumptions and the exact approval record.
                    </small>
                  </div>
                </li>
              </ol>
            </section>
          ) : (
            <>
              <section className="workspace-stat-strip" aria-label="Workspace totals">
                <article>
                  <span>Projects</span>
                  <strong>{state.data.dashboard.projects.length}</strong>
                </article>
                <article>
                  <span>Cloud connections</span>
                  <strong>{state.data.dashboard.cloud_connections.length}</strong>
                </article>
                <article>
                  <span>Plan revisions</span>
                  <strong>{state.data.dashboard.plans.length}</strong>
                </article>
                <article>
                  <span>{administrator ? 'Awaiting decision' : 'Latest plan state'}</span>
                  {administrator ? (
                    <strong>{state.data.queue ? state.data.queue.length : 'Unavailable'}</strong>
                  ) : state.data.dashboard.plans[0] ? (
                    <StatusBadge state={state.data.dashboard.plans[0].state} />
                  ) : (
                    <strong>0</strong>
                  )}
                </article>
              </section>

              <div className="workspace-focus-grid">
                <section
                  className={`panel workspace-focus-panel ${administrator ? 'admin-focus-panel' : ''}`}
                >
                  <div className="section-heading">
                    <div>
                      <p className="eyebrow">{administrator ? 'Review queue' : 'Recent plans'}</p>
                      <h2>
                        {administrator
                          ? 'Plans requiring a decision'
                          : 'Continue where you left off'}
                      </h2>
                    </div>
                    <Link to="/history">View history</Link>
                  </div>
                  {administrator && !state.data.queue ? (
                    <div className="notice notice-error" role="alert">
                      The review queue could not be loaded, so plans awaiting a decision are not
                      shown.{' '}
                      <button type="button" className="button button-quiet" onClick={state.reload}>
                        Try again
                      </button>
                    </div>
                  ) : (administrator ? (state.data.queue ?? []) : state.data.dashboard.plans)
                      .length ? (
                    <div className="workspace-plan-list">
                      {(administrator ? (state.data.queue ?? []) : state.data.dashboard.plans)
                        .slice(0, 5)
                        .map((plan) => (
                          <Link
                            className="workspace-plan-row"
                            to={`/plans/${plan.id}`}
                            key={plan.id}
                          >
                            <span className="plan-row-mark" aria-hidden="true">
                              {administrator ? 'R' : 'P'}
                            </span>
                            <span className="plan-row-copy">
                              <b>
                                {plan.title ?? `Infrastructure plan, revision ${plan.revision}`}
                              </b>
                              <small>{`${'project_name' in plan && plan.project_name ? plan.project_name : 'Workspace plan'} · ${formatDate(plan.created_at)}`}</small>
                            </span>
                            <StatusBadge state={plan.state} />
                            <span className="plan-row-arrow" aria-hidden="true">
                              →
                            </span>
                          </Link>
                        ))}
                    </div>
                  ) : (
                    <EmptyState
                      title={administrator ? 'The review queue is clear' : 'No plans yet'}
                      message={
                        administrator
                          ? 'Submitted plans will appear here when an authorized decision is needed.'
                          : 'Describe the outcome you need and create your first governed deployment plan.'
                      }
                      action={
                        administrator ? undefined : { label: 'Create a plan', to: '/plans/new' }
                      }
                    />
                  )}
                </section>

                <aside className="panel workspace-readiness-panel">
                  <div className="section-heading">
                    <div>
                      <p className="eyebrow">Workspace</p>
                      <h2>Quick links</h2>
                    </div>
                  </div>
                  <div className="readiness-list">
                    <Link to="/connections">
                      <span
                        className={state.data.dashboard.cloud_connections.length ? 'ready' : ''}
                        aria-hidden="true"
                      />
                      <span>
                        <b>Connections</b>
                      </span>
                      <i aria-hidden="true">→</i>
                    </Link>
                    <Link to="/history">
                      <span
                        className={
                          state.data.dashboard.projects.length || state.data.dashboard.plans.length
                            ? 'ready'
                            : ''
                        }
                        aria-hidden="true"
                      />
                      <span>
                        <b>Recent projects</b>
                      </span>
                      <i aria-hidden="true">→</i>
                    </Link>
                    <Link to="/activity">
                      <span
                        className={state.data.dashboard.recent_activity?.length ? 'ready' : ''}
                        aria-hidden="true"
                      />
                      <span>
                        <b>Audit trail</b>
                      </span>
                      <i aria-hidden="true">→</i>
                    </Link>
                  </div>
                </aside>
              </div>
            </>
          )
        ) : null}
      </AsyncRegion>
    </div>
  );
}
