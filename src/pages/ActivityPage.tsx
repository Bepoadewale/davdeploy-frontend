import { useEffect, useMemo, useState } from 'react';
import { ActionButton } from '../components/Progress';
import { useAuth } from '../auth/AuthContext';
import type { ApiClient } from '../api/client';
import type { AuditEvent, WorkspaceActivity } from '../api/contracts';
import { AsyncRegion } from '../components/AsyncRegion';
import { EmptyState } from '../components/EmptyState';
import { ProductVisual } from '../components/ProductVisual';
import { useAsync } from '../hooks/useAsync';
import { downloadJson } from '../utils/downloadJson';
import { serverDate } from '../utils/serverTime';

function metadataValue(event: AuditEvent, names: string[]) {
  const metadata = event.metadata ?? {};
  for (const name of names) {
    const value = metadata[name];
    if (typeof value === 'string' && value.trim()) return value;
  }
  return '';
}

function activityProject(event: AuditEvent) {
  return metadataValue(event, ['project_name']) || 'Workspace activity';
}

function activityEnvironment(event: AuditEvent) {
  return metadataValue(event, ['environment', 'environment_name']) || 'No environment';
}

type ActivityGroups = Record<string, Record<string, Record<string, AuditEvent[]>>>;

// A long history does not fit in one response, so it loads a page at a time, newest first.
const EVENTS_PER_PAGE = 100;

function loadActivity(api: ApiClient, cursor: string | null, signal?: AbortSignal) {
  const query = new URLSearchParams({ limit: String(EVENTS_PER_PAGE) });
  if (cursor) query.set('cursor', cursor);
  return api.request<WorkspaceActivity>(`/api/v1/workspace/activity?${query}`, { signal });
}

/** `cloud_connection.verified` reads as "Cloud connection verified". */
function readableName(value: string) {
  const words = value.replace(/[._]+/g, ' ').trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export default function ActivityPage() {
  const { api } = useAuth();
  const state = useAsync((signal) => loadActivity(api, null, signal), [api]);
  const [older, setOlder] = useState<WorkspaceActivity[]>([]);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [olderError, setOlderError] = useState(false);
  useEffect(() => {
    setOlder([]);
    setOlderError(false);
  }, [state.data]);
  const loaded = useMemo(
    () => [...(state.data?.items ?? []), ...older.flatMap((page) => page.items)],
    [older, state.data],
  );
  const nextCursor = (older.at(-1) ?? state.data)?.next_cursor ?? null;
  const remaining = Math.max(0, (state.data?.total ?? 0) - loaded.length);
  const [query, setQuery] = useState('');
  const [project, setProject] = useState('');
  const [environment, setEnvironment] = useState('');
  const [selected, setSelected] = useState<AuditEvent | null>(null);
  const projects = useMemo(
    () => [...new Set(loaded.map(activityProject))].filter(Boolean),
    [loaded],
  );
  const environments = useMemo(
    () => [...new Set(loaded.map(activityEnvironment))].filter(Boolean),
    [loaded],
  );
  const events = useMemo(
    () =>
      loaded.filter(
        (event) =>
          `${event.action} ${activityProject(event)} ${activityEnvironment(event)}`
            .toLowerCase()
            .includes(query.toLowerCase()) &&
          (!project || activityProject(event) === project) &&
          (!environment || activityEnvironment(event) === environment),
      ),
    [environment, loaded, project, query],
  );
  const grouped = events.reduce<ActivityGroups>((result, event) => {
    const projectName = activityProject(event);
    const environmentName = activityEnvironment(event);
    const day = event.at
      ? serverDate(event.at).toLocaleDateString(undefined, { dateStyle: 'long' })
      : 'Date unavailable';
    const environmentGroups = (result[projectName] ??= {});
    const dayGroups = (environmentGroups[environmentName] ??= {});
    (dayGroups[day] ??= []).push(event);
    return result;
  }, {});
  async function loadOlder() {
    setLoadingOlder(true);
    setOlderError(false);
    try {
      const page = await loadActivity(api, nextCursor);
      setOlder((current) => [...current, page]);
    } catch {
      setOlderError(true);
    } finally {
      setLoadingOlder(false);
    }
  }

  return (
    <div className="page">
      <div className="page-heading visual-page-heading">
        <div>
          <p className="eyebrow">Audit activity</p>
          <h1>Every action leaves a trail.</h1>
          <p>Actors, decisions, and execution in time.</p>
        </div>
        <ProductVisual kind="activity" />
        <ActionButton
          busy={state.loading}
          className="button button-secondary"
          type="button"
          onClick={state.reload}
        >
          Refresh
        </ActionButton>
      </div>
      <div className="filter-bar">
        <label>
          Search activity
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Action, actor, or entity"
          />
        </label>
        <label>
          Project
          <select value={project} onChange={(event) => setProject(event.target.value)}>
            <option value="">All projects</option>
            {projects.map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </label>
        <label>
          Environment
          <select value={environment} onChange={(event) => setEnvironment(event.target.value)}>
            <option value="">All environments</option>
            {environments.map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </label>
        <button
          className="button button-secondary"
          type="button"
          disabled={!events.length}
          onClick={() =>
            downloadJson('davdeploy-audit-evidence.json', {
              exported_at: new Date().toISOString(),
              export_type: 'customer-activity-summary',
              events: events.map((event) => ({
                action: event.action.replaceAll('_', ' '),
                at: event.at ?? null,
                entity_type: event.entity_type ?? null,
                project: activityProject(event),
                environment: activityEnvironment(event),
              })),
            })
          }
        >
          Download activity summary
        </button>
      </div>
      <AsyncRegion
        loading={state.loading}
        error={state.error}
        onRetry={state.reload}
        label="audit activity"
      >
        {events.length ? (
          <div className="activity-groups">
            {Object.entries(grouped).map(([projectName, environments]) => (
              <section key={projectName}>
                <div className="group-heading">
                  <b>{projectName}</b>
                  <small>Project</small>
                </div>
                {Object.entries(environments).map(([environmentName, dates]) => (
                  <div className="activity-environment" key={environmentName}>
                    <p className="eyebrow">{environmentName}</p>
                    {Object.entries(dates).map(([date, items]) => (
                      <div key={date}>
                        <div className="group-heading activity-date-heading">
                          <b>{date}</b>
                          <small>
                            {items.length} {items.length === 1 ? 'event' : 'events'}
                          </small>
                        </div>
                        <div className="timeline">
                          {items.map((event, index) => (
                            <button
                              type="button"
                              key={event.id ?? index}
                              onClick={() => setSelected(event)}
                            >
                              <span className="timeline-dot" />
                              <span>
                                <b>{readableName(event.action)}</b>
                                <small>
                                  {event.entity_type
                                    ? readableName(event.entity_type)
                                    : 'Workspace event'}{' '}
                                  ·{' '}
                                  {event.at
                                    ? serverDate(event.at).toLocaleTimeString()
                                    : 'time unavailable'}
                                </small>
                              </span>
                              <span aria-hidden="true">›</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                ))}
              </section>
            ))}
          </div>
        ) : (
          <EmptyState
            title="No matching activity"
            message="New governed actions will appear here."
          />
        )}
        {olderError ? (
          <p className="notice notice-error" role="alert">
            Unable to load older activity. Try again.
          </p>
        ) : null}
        {nextCursor ? (
          <>
            <ActionButton
              className="button button-secondary"
              type="button"
              busy={loadingOlder}
              onClick={() => void loadOlder()}
            >
              {loadingOlder ? 'Loading older activity…' : `Show older activity (${remaining} left)`}
            </ActionButton>
            <p className="muted">
              Search, filters and the download cover the {loaded.length} newest events loaded so
              far.
            </p>
          </>
        ) : null}
      </AsyncRegion>
      {selected ? (
        <div className="drawer-backdrop" role="presentation" onMouseDown={() => setSelected(null)}>
          <aside
            className="drawer"
            role="dialog"
            aria-modal="true"
            aria-labelledby="event-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="section-heading">
              <div>
                <p className="eyebrow">Audit event</p>
                <h2 id="event-title">{readableName(selected.action)}</h2>
              </div>
              <button
                className="button button-secondary"
                type="button"
                onClick={() => setSelected(null)}
              >
                Close
              </button>
            </div>
            <dl className="data-list">
              <div>
                <dt>Action</dt>
                <dd>{readableName(selected.action)}</dd>
              </div>
              <div>
                <dt>Project</dt>
                <dd>{activityProject(selected)}</dd>
              </div>
              <div>
                <dt>Environment</dt>
                <dd>{activityEnvironment(selected)}</dd>
              </div>
              <div>
                <dt>Time</dt>
                <dd>{selected.at ? serverDate(selected.at).toLocaleString() : 'Unavailable'}</dd>
              </div>
            </dl>
          </aside>
        </div>
      ) : null}
    </div>
  );
}
