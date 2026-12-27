import type { useAuth } from '../auth/AuthContext';
import type { OperationsPoint, ProjectOperations } from '../api/contracts';
import { AsyncRegion } from '../components/AsyncRegion';
import { RoleUpdateInstructions } from '../components/RoleUpdate';
import { useAsync } from '../hooks/useAsync';

type Api = ReturnType<typeof useAuth>['api'];

const STATE_TEXT: Record<string, string> = {
  APPLIED_HEALTHY: 'Deployed and healthy',
  APPLIED_UNHEALTHY: 'Deployed, failed its health check',
  DESTROYED_VERIFIED: 'Torn down',
  RECONCILIATION_REQUIRED: 'Needs reconciling',
  TEARDOWN_INCOMPLETE: 'Teardown incomplete',
  FAILED: 'Failed',
};

const ALARM_TEXT: Record<string, string> = {
  OK: 'OK',
  ALARM: 'Firing',
  INSUFFICIENT_DATA: 'Waiting for data',
};

function hourLabel(hour: number): string {
  return new Date(hour * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

/** A row of bars, one per hour, scaled to the busiest hour. */
function Bars({ label, points, unit }: { label: string; points: OperationsPoint[]; unit: string }) {
  const peak = Math.max(1, ...points.map((point) => point.value));
  return (
    <figure className="ops-bars" aria-label={label}>
      <figcaption>{label}</figcaption>
      {points.length ? (
        <ol>
          {points.map((point) => (
            <li
              key={point.hour}
              style={{ height: `${Math.max(4, (point.value / peak) * 100)}%` }}
              title={`${hourLabel(point.hour)}: ${point.value}${unit}`}
            />
          ))}
        </ol>
      ) : (
        <p className="muted">No data in this window.</p>
      )}
    </figure>
  );
}

/**
 * The live service: its deploy health history, newest log lines, and hourly requests,
 * errors and latency. DavDeploy reads them from the customer's own AWS account.
 */
export function OperationsPanel({ projectId, api }: { projectId: string; api: Api }) {
  const state = useAsync(
    (signal) =>
      api.request<ProjectOperations>(
        `/api/v1/projects/${encodeURIComponent(projectId)}/operations?hours=24`,
        { signal },
      ),
    [api, projectId],
  );
  const detail = state.data && Array.isArray(state.data.health_history) ? state.data : null;
  // Operations are optional: if they cannot be read, the plan page shows nothing in their place.
  if (state.error) return null;
  const latest = detail?.health_history[0];

  return (
    <section className="panel operations-panel" aria-labelledby="operations-title">
      <div className="section-heading">
        <div>
          <p className="eyebrow">Live service</p>
          <h2 id="operations-title">
            {latest ? (STATE_TEXT[latest.state] ?? latest.state) : 'Not deployed yet'}
          </h2>
        </div>
        {detail ? (
          <button className="button button-secondary" type="button" onClick={state.reload}>
            Refresh
          </button>
        ) : null}
      </div>
      <AsyncRegion
        loading={state.loading}
        error={state.error}
        onRetry={state.reload}
        label="live service"
      >
        {detail ? (
          <>
            {detail.workload?.endpoint ? (
              <p>
                Serving at{' '}
                <a href={detail.workload.endpoint} target="_blank" rel="noreferrer">
                  {detail.workload.endpoint}
                </a>
              </p>
            ) : null}
            {detail.unavailable ? <p className="muted">{detail.unavailable}</p> : null}
            {detail.role_update ? <RoleUpdateInstructions update={detail.role_update} /> : null}
            {detail.metrics ? (
              <>
                <dl className="spend-figures">
                  <div>
                    <dt>Requests, last {detail.hours} hours</dt>
                    <dd>{detail.metrics.totals.requests}</dd>
                  </div>
                  <div>
                    <dt>Server errors</dt>
                    <dd>{detail.metrics.totals.errors}</dd>
                  </div>
                </dl>
                <div className="ops-charts">
                  <Bars label="Requests per hour" points={detail.metrics.series.requests} unit="" />
                  <Bars label="Errors per hour" points={detail.metrics.series.errors} unit="" />
                  <Bars
                    label="Average latency"
                    points={detail.metrics.series.latency_ms}
                    unit=" ms"
                  />
                </div>
              </>
            ) : null}
            {detail.alarms ? (
              <>
                <h3>Alarms</h3>
                {detail.alarms.length ? (
                  <>
                    <ul className="ops-history">
                      {detail.alarms.map((alarm) => (
                        <li
                          key={alarm.name}
                          className={alarm.state === 'OK' ? 'healthy' : undefined}
                        >
                          <span>{ALARM_TEXT[alarm.state] ?? alarm.state}</span>{' '}
                          {alarm.description ?? alarm.name}
                        </li>
                      ))}
                    </ul>
                    <p className="muted">
                      AWS emails {(detail.alarm_recipients ?? []).join(', ')} when an alarm fires
                      and when it recovers. Each address confirms once, from AWS&rsquo;s first
                      email.
                    </p>
                  </>
                ) : (
                  <p className="muted">
                    {detail.alarm_recipients?.length
                      ? 'Alarms are created after the next healthy deploy.'
                      : 'Set a spend limit with alert emails, and AWS also emails them when this service fails.'}
                  </p>
                )}
              </>
            ) : null}
            {detail.logs ? (
              <details className="ops-logs">
                <summary>Newest log lines ({detail.logs.events.length})</summary>
                {detail.logs.events.length ? (
                  <pre>
                    {detail.logs.events
                      .map(
                        (event) => `${new Date(event.timestamp).toISOString()}  ${event.message}`,
                      )
                      .join('\n')}
                  </pre>
                ) : (
                  <p className="muted">No log lines in the last {detail.hours} hours.</p>
                )}
              </details>
            ) : null}
            {detail.health_history.length ? (
              <>
                <h3>Deploy history</h3>
                <ul className="ops-history">
                  {detail.health_history.map((item) => (
                    <li key={item.apply_run_id} className={item.healthy ? 'healthy' : undefined}>
                      <span>{STATE_TEXT[item.state] ?? item.state}</span>{' '}
                      <time dateTime={item.at}>{new Date(item.at).toLocaleString()}</time>
                      {item.error_code ? <small> {item.error_code}</small> : null}
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="muted">Deploy this plan to see its logs, requests and errors here.</p>
            )}
          </>
        ) : null}
      </AsyncRegion>
    </section>
  );
}
