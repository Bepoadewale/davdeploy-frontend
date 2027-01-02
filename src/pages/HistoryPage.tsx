import { useEffect, useMemo, useState } from 'react';
import { ActionButton } from '../components/Progress';
import { Link } from 'react-router-dom';
import { ApiError, type ApiClient } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import type {
  CustomerPlanRevisionHistory,
  CustomerPlanRevisionSummary,
  GeneratedPlanApplyRunSummary,
  GeneratedPlanRunSummary,
  WorkspacePlanHistory,
} from '../api/contracts';
import { AsyncRegion } from '../components/AsyncRegion';
import { EmptyState } from '../components/EmptyState';
import { StatusBadge } from '../components/StatusBadge';
import { ProductVisual } from '../components/ProductVisual';
import { useAsync } from '../hooks/useAsync';
import { revisionStatusLabels } from './novaLifecycle';
import { serverDate } from '../utils/serverTime';

interface ProjectHistory {
  project: { id: string; name: string };
  items: CustomerPlanRevisionSummary[];
  nextCursor: string | null;
  latestRunsByRevision: Record<string, GeneratedPlanRunSummary>;
  latestAppliesByRevision: Record<string, GeneratedPlanApplyRunSummary>;
}

function historyUrl(projectId: string, cursor?: string | null) {
  const query = new URLSearchParams({ limit: '20' });
  if (cursor) query.set('cursor', cursor);
  return `/api/v1/projects/${encodeURIComponent(projectId)}/customer-plan-revisions?${query}`;
}

// One request returns a whole page of projects. Asking for each project separately took three
// requests each, which passed Cloudflare's limit of 20 API requests in 10 seconds.
const PROJECTS_PER_PAGE = 10;

/** The latest run of each revision; runs arrive newest first. */
function latestByRevision<Run extends { revision_id: string }>(runs: Run[]): Record<string, Run> {
  const latest: Record<string, Run> = {};
  for (const run of runs) latest[run.revision_id] ??= run;
  return latest;
}

async function loadHistoryPage(api: ApiClient, offset: number, signal?: AbortSignal) {
  const page = await api.request<WorkspacePlanHistory>(
    `/api/v1/workspace/plan-history?offset=${offset}&limit=${PROJECTS_PER_PAGE}`,
    { signal },
  );
  return {
    totalProjects: page.total_projects,
    histories: page.projects.map((entry): ProjectHistory => ({
      project: entry.project,
      items: entry.revisions.items,
      nextCursor: entry.revisions.next_cursor,
      latestRunsByRevision: latestByRevision(entry.plan_runs.items),
      latestAppliesByRevision: latestByRevision(entry.apply_runs.items),
    })),
  };
}

export default function HistoryPage() {
  const { api } = useAuth();
  const state = useAsync((signal) => loadHistoryPage(api, 0, signal), [api]);
  const [moreHistories, setMoreHistories] = useState<ProjectHistory[]>([]);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState(false);
  const histories = useMemo(
    () => [...(state.data?.histories ?? []), ...moreHistories],
    [moreHistories, state.data],
  );
  const remainingProjects = Math.max(0, (state.data?.totalProjects ?? 0) - histories.length);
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
      const loaded = await loadHistoryPage(api, histories.length);
      // A project created meanwhile shifts the pages, so one already shown is skipped.
      const shown = new Set(histories.map((history) => history.project.id));
      setMoreHistories((current) => [
        ...current,
        ...loaded.histories.filter((history) => !shown.has(history.project.id)),
      ]);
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
            <option value="ALL">All statuses</option>
            <option value="DRAFT">Draft</option>
            <option value="SUBMITTED">Submitted</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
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
                  <ActionButton
                    className="button button-secondary"
                    type="button"
                    busy={loadingProject !== null}
                    onClick={() => void loadOlderRevisions(history)}
                  >
                    {loadingProject === history.project.id
                      ? 'Loading…'
                      : loadErrors[history.project.id]
                        ? 'Retry loading older revisions'
                        : 'Load older revisions'}
                  </ActionButton>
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
        {remainingProjects > 0 ? (
          <ActionButton
            className="button button-secondary"
            type="button"
            busy={loadingMore}
            onClick={() => void showMoreProjects()}
          >
            {loadingMore ? 'Loading…' : `Show more projects (${remainingProjects} left)`}
          </ActionButton>
        ) : null}
        {(query || filter !== 'ALL') && (hasOlderRevisions || remainingProjects > 0) ? (
          <p className="muted" aria-live="polite">
            Filters include the projects and revisions loaded so far. Load more to search further
            back.
          </p>
        ) : null}
      </AsyncRegion>
    </div>
  );
}
