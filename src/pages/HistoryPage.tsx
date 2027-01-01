import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ApiError, type ApiClient } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import type {
  CustomerPlanRevisionHistory,
  CustomerPlanRevisionSummary,
  DashboardResponse,
  GeneratedPlanApplyRunHistory,
  GeneratedPlanApplyRunSummary,
  GeneratedPlanRunHistory,
  GeneratedPlanRunSummary,
  ProjectSummary,
} from '../api/contracts';
import { AsyncRegion } from '../components/AsyncRegion';
import { EmptyState } from '../components/EmptyState';
import { StatusBadge } from '../components/StatusBadge';
import { ProductVisual } from '../components/ProductVisual';
import { useAsync } from '../hooks/useAsync';
import { revisionStatusLabels } from './novaLifecycle';
import { mapLimited } from '../utils/mapLimited';
import { serverDate } from '../utils/serverTime';

interface ProjectHistory {
  project: ProjectSummary;
  items: CustomerPlanRevisionSummary[];
  nextCursor: string | null;
  latestRunsByRevision: Record<string, GeneratedPlanRunSummary>;
  runHistoryUnavailable: boolean;
  latestAppliesByRevision: Record<string, GeneratedPlanApplyRunSummary>;
  applyHistoryUnavailable: boolean;
}

function historyUrl(projectId: string, cursor?: string | null) {
  const query = new URLSearchParams({ limit: '20' });
  if (cursor) query.set('cursor', cursor);
  return `/api/v1/projects/${encodeURIComponent(projectId)}/customer-plan-revisions?${query}`;
}

// Each project takes three requests, so a workspace with many projects must not ask for all of
// them at once: on 2026-12-28 one page view used up the API's whole capacity.
const PROJECTS_PER_PAGE = 10;
const PROJECTS_AT_ONCE = 3;

async function loadProjectHistory(
  api: ApiClient,
  project: ProjectSummary,
  signal?: AbortSignal,
): Promise<ProjectHistory> {
  const [page, runHistory, applyHistory] = await Promise.all([
    api.request<CustomerPlanRevisionHistory>(historyUrl(project.id), { signal }),
    Promise.resolve()
      .then(() =>
        api.request<GeneratedPlanRunHistory>(
          `/api/v1/projects/${encodeURIComponent(project.id)}/generated-plan-runs?limit=100`,
          { signal },
        ),
      )
      .then((runs) => ({ runs, unavailable: false as const }))
      .catch(() => ({ runs: null, unavailable: true as const })),
    Promise.resolve()
      .then(() =>
        api.request<GeneratedPlanApplyRunHistory>(
          `/api/v1/projects/${encodeURIComponent(project.id)}/generated-plan-apply-runs?limit=100`,
          { signal },
        ),
      )
      .then((runs) => ({ runs, unavailable: false as const }))
      .catch(() => ({ runs: null, unavailable: true as const })),
  ]);
  const latestRunsByRevision: Record<string, GeneratedPlanRunSummary> = {};
  for (const run of runHistory.runs?.items ?? []) {
    if (!latestRunsByRevision[run.revision_id]) {
      latestRunsByRevision[run.revision_id] = run;
    }
  }
  const latestAppliesByRevision: Record<string, GeneratedPlanApplyRunSummary> = {};
  for (const applyRun of applyHistory.runs?.items ?? []) {
    if (!latestAppliesByRevision[applyRun.revision_id]) {
      latestAppliesByRevision[applyRun.revision_id] = applyRun;
    }
  }
  return {
    project,
    items: page.items,
    nextCursor: page.next_cursor,
    latestRunsByRevision,
    runHistoryUnavailable: runHistory.unavailable,
    latestAppliesByRevision,
    applyHistoryUnavailable: applyHistory.unavailable,
  };
}

function loadHistories(api: ApiClient, projects: ProjectSummary[], signal?: AbortSignal) {
  return mapLimited(projects, PROJECTS_AT_ONCE, (project) =>
    loadProjectHistory(api, project, signal),
  );
}

export default function HistoryPage() {
  const { api } = useAuth();
  const state = useAsync(
    async (signal) => {
      const dashboard = await api.request<DashboardResponse>('/api/v1/dashboard', { signal });
      const histories = await loadHistories(
        api,
        dashboard.projects.slice(0, PROJECTS_PER_PAGE),
        signal,
      );
      return { projects: dashboard.projects, histories };
    },
    [api],
  );
  const [moreHistories, setMoreHistories] = useState<ProjectHistory[]>([]);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState(false);
  const histories = useMemo(
    () => [...(state.data?.histories ?? []), ...moreHistories],
    [moreHistories, state.data],
  );
  const remainingProjects = (state.data?.projects ?? []).slice(histories.length);
  const [projectPages, setProjectPages] = useState<Record<string, ProjectHistory>>({});
  const [loadingProject, setLoadingProject] = useState<string | null>(null);
  const [loadErrors, setLoadErrors] = useState<Record<string, string>>({});
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('ALL');

  useEffect(() => {
    if (state.data) {
      setProjectPages(
        Object.fromEntries(state.data.histories.map((history) => [history.project.id, history])),
      );
      setLoadErrors({});
      setMoreHistories([]);
      setMoreError(false);
    }
  }, [state.data]);

  const groups = useMemo(
    () =>
      histories
        .map((initial) => projectPages[initial.project.id] ?? initial)
        .map((history) => {
          const statusLabels = revisionStatusLabels(
            history.items,
            history.latestRunsByRevision,
            history.latestAppliesByRevision,
          );
          return {
            ...history,
            statusLabels,
            filteredItems: history.items.filter((plan) => {
              const matchesState = filter === 'ALL' || plan.state === filter;
              const labels = statusLabels[plan.id] ?? {};
              const value =
                `${plan.title} ${plan.state} ${labels.plan ?? ''} ${labels.apply ?? ''}`.toLowerCase();
              return matchesState && value.includes(query.trim().toLowerCase());
            }),
          };
        })
        .filter((history) => history.filteredItems.length > 0 || history.nextCursor),
    [filter, histories, projectPages, query],
  );
  const visibleCount = groups.reduce((count, group) => count + group.filteredItems.length, 0);
  const hasOlderRevisions = groups.some((group) => group.nextCursor);

  async function loadOlderRevisions(history: ProjectHistory) {
    if (!history.nextCursor || loadingProject) return;
    const projectId = history.project.id;
    const cursor = history.nextCursor;
    setLoadingProject(projectId);
    setLoadErrors((current) => ({ ...current, [projectId]: '' }));
    try {
      const page = await api.request<CustomerPlanRevisionHistory>(historyUrl(projectId, cursor));
      setProjectPages((current) => ({
        ...current,
        [projectId]: {
          ...history,
          items: [...history.items, ...page.items],
          nextCursor: page.next_cursor,
        },
      }));
    } catch (error) {
      const message =
        error instanceof ApiError && error.status === 401
          ? 'Your session may have expired. Sign in again to continue.'
          : error instanceof ApiError && error.status === 403
            ? 'You do not have permission to view these revisions.'
            : 'Unable to load older revisions. Try again.';
      setLoadErrors((current) => ({
        ...current,
        [projectId]: message,
      }));
    } finally {
      setLoadingProject(null);
    }
  }

  async function showMoreProjects() {
    setLoadingMore(true);
    setMoreError(false);
    try {
      const loaded = await loadHistories(api, remainingProjects.slice(0, PROJECTS_PER_PAGE));
      setMoreHistories((current) => [...current, ...loaded]);
    } catch {
      setMoreError(true);
    } finally {
      setLoadingMore(false);
    }
  }

  const loadedCount = histories.reduce(
    (count, history) => count + (projectPages[history.project.id] ?? history).items.length,
    0,
  );

  return (
    <div className="page">
      <div className="page-heading visual-page-heading">
        <div>
          <p className="eyebrow">Plan history</p>
          <h1>Every decision, in context.</h1>
          <p>Compare revisions and trace what changed.</p>
        </div>
        <ProductVisual kind="history" />
        <Link className="button button-primary" to="/plans/new">
          Create plan
        </Link>
      </div>
      <div className="filter-bar">
        <label>
          Search
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Plan name or status"
          />
        </label>
        <label>
          Status
          <select value={filter} onChange={(event) => setFilter(event.target.value)}>
            <option>ALL</option>
            <option>DRAFT</option>
            <option>SUBMITTED</option>
            <option>APPROVED</option>
            <option>REJECTED</option>
          </select>
        </label>
      </div>
      <AsyncRegion
        loading={state.loading}
        error={state.error}
        onRetry={state.reload}
        label="plan history"
      >
        {groups.length ? (
          <div className="history-groups">
            {groups.map((history) => (
              <section key={history.project.id}>
                <div className="group-heading">
                  <b>{history.project.name}</b>
                  <small>
                    {history.filteredItems.length} shown · {history.items.length} loaded
                  </small>
                </div>
                {history.runHistoryUnavailable ? (
                  <p className="muted" role="status">
                    Terraform plan status could not be loaded. Open a plan to check again.
                  </p>
                ) : null}
                {history.applyHistoryUnavailable ? (
                  <p className="muted" role="status">
                    Terraform apply history could not be loaded. This does not change the approval
                    or plan status above.
                  </p>
                ) : null}
                {history.filteredItems.length ? (
                  <div className="row-list">
                    {history.filteredItems.map((plan) => (
                      <Link className="row-link" to={`/plans/${plan.id}`} key={plan.id}>
                        <span>
                          <b>{plan.title}</b>
                          <small>
                            Revision {plan.revision} ·{' '}
                            {plan.created_at
                              ? serverDate(plan.created_at).toLocaleString()
                              : 'Date unavailable'}
                          </small>
                          {history.statusLabels[plan.id]?.plan ? (
                            <small className="plan-run-status">
                              {history.statusLabels[plan.id].plan}
                            </small>
                          ) : null}
                          {history.statusLabels[plan.id]?.apply ? (
                            <small className="plan-run-status">
                              {history.statusLabels[plan.id].apply}
                              {history.latestAppliesByRevision[plan.id].error_summary
                                ? ` · ${history.latestAppliesByRevision[plan.id].error_summary}`
                                : ''}
                            </small>
                          ) : null}
                        </span>
                        <StatusBadge state={plan.state} />
                        <span aria-hidden="true">›</span>
                      </Link>
                    ))}
                  </div>
                ) : (
                  <p className="muted">No loaded revisions match these filters.</p>
                )}
                {loadErrors[history.project.id] ? (
                  <p className="notice notice-error" role="alert">
                    {loadErrors[history.project.id]}
                  </p>
                ) : null}
                {history.nextCursor ? (
                  <button
                    className="button button-secondary"
                    type="button"
                    disabled={loadingProject !== null}
                    onClick={() => void loadOlderRevisions(history)}
                  >
                    {loadingProject === history.project.id
                      ? 'Loading…'
                      : loadErrors[history.project.id]
                        ? 'Retry loading older revisions'
                        : 'Load older revisions'}
                  </button>
                ) : null}
              </section>
            ))}
            {visibleCount === 0 && !hasOlderRevisions ? (
              <EmptyState
                title={loadedCount ? 'No matching plans' : 'No plans yet'}
                message={
                  loadedCount
                    ? 'Try a different search or status.'
                    : 'Create a plan to start workspace history.'
                }
                action={loadedCount ? undefined : { label: 'Create a plan', to: '/plans/new' }}
              />
            ) : null}
          </div>
        ) : (
          <EmptyState
            title={loadedCount ? 'No matching plans' : 'No plans yet'}
            message={
              loadedCount
                ? 'Try a different search or status.'
                : 'Create a plan to start workspace history.'
            }
            action={loadedCount ? undefined : { label: 'Create a plan', to: '/plans/new' }}
          />
        )}
        {moreError ? (
          <p className="notice notice-error" role="alert">
            Unable to load more projects. Try again.
          </p>
        ) : null}
        {remainingProjects.length ? (
          <button
            className="button button-secondary"
            type="button"
            disabled={loadingMore}
            onClick={() => void showMoreProjects()}
          >
            {loadingMore ? 'Loading…' : `Show more projects (${remainingProjects.length} left)`}
          </button>
        ) : null}
        {(query || filter !== 'ALL') && (hasOlderRevisions || remainingProjects.length > 0) ? (
          <p className="muted" aria-live="polite">
            Filters include the projects and revisions loaded so far. Load more to search further
            back.
          </p>
        ) : null}
      </AsyncRegion>
    </div>
  );
}
