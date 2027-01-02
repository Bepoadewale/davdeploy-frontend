import { useState, type FormEvent } from 'react';
import { ActionButton } from '../components/Progress';
import type { useAuth } from '../auth/AuthContext';
import type { SpendLimit } from '../api/contracts';
import { AsyncRegion } from '../components/AsyncRegion';
import { RoleUpdateInstructions } from '../components/RoleUpdate';
import { useAsync } from '../hooks/useAsync';
import { parseEmails } from '../utils/tokenEmail';

type Api = ReturnType<typeof useAuth>['api'];

// What the budget's state means for the customer.
const BUDGET_TEXT: Record<string, string> = {
  WAITING_FOR_DEPLOYMENT:
    'The budget is created in your AWS account when this project is first deployed.',
  ACTIVE: 'AWS Budgets is watching this project’s spend in your AWS account.',
  ROLE_UPDATE_REQUIRED:
    'Your DavDeploy stack in AWS needs its latest update before AWS can watch this project’s spend. It is one stack update, and alerts start right after.',
  FAILED: 'The budget could not be updated. DavDeploy tries again when you reopen this page.',
  REMOVED: 'The project was torn down, so its budget was deleted.',
};

const TAG_TEXT: Record<string, string> = {
  WAITING_FOR_FIRST_USE:
    'AWS starts counting this project’s spend once its cost tag appears in billing, usually within a day of the first deploy.',
  NEEDS_MANAGEMENT_ACCOUNT:
    'This account is in an AWS Organization: turn on the DavDeployProject cost allocation tag in the management account’s Billing console so the budget can count spend.',
};

function dollars(value: string | null | undefined): string {
  return value == null ? 'Not reported yet' : `$${Number(value).toFixed(2)}`;
}

/**
 * The project's monthly spend limit. The budget lives in the customer's own
 * AWS account, and AWS (not DavDeploy) emails the alerts.
 */
export function SpendLimitPanel({
  projectId,
  api,
  isAdmin,
  estimate,
}: {
  projectId: string;
  api: Api;
  isAdmin: boolean;
  estimate?: unknown;
}) {
  const state = useAsync(
    (signal) =>
      api.request<SpendLimit>(`/api/v1/projects/${encodeURIComponent(projectId)}/spend-limit`, {
        signal,
      }),
    [api, projectId],
  );
  const [editing, setEditing] = useState(false);
  const [limit, setLimit] = useState('');
  const [emails, setEmails] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  // A response that is not a spend limit shows only the heading.
  const detail =
    state.data && Array.isArray(state.data.alert_thresholds_percent) ? state.data : null;

  function startEditing() {
    setLimit(String(detail?.monthly_limit_usd ?? ''));
    setEmails((detail?.alert_emails ?? []).join(', '));
    setError('');
    setEditing(true);
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    const amount = Number(limit);
    const addresses = parseEmails(emails);
    if (!Number.isInteger(amount) || amount < 1) {
      setError('Enter a whole number of dollars, at least $1.');
      return;
    }
    if (!addresses.length || addresses.length > 10) {
      setError('Enter between one and ten email addresses.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await api.request<SpendLimit>(
        `/api/v1/projects/${encodeURIComponent(projectId)}/spend-limit`,
        { method: 'PUT', body: { monthly_limit_usd: amount, alert_emails: addresses } },
      );
      setEditing(false);
      state.reload();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The limit could not be saved.');
    } finally {
      setBusy(false);
    }
  }

  const percents = (detail?.alert_thresholds_percent ?? []).map((value) => `${value}%`);
  const thresholds = percents.length
    ? `${percents.slice(0, -1).join(', ')}${percents.length > 1 ? ' and ' : ''}${percents.at(-1)} of the limit, and when spend is forecast to pass it`
    : '';
  const estimateRecord =
    estimate && typeof estimate === 'object' && !Array.isArray(estimate)
      ? (estimate as Record<string, unknown>)
      : null;
  const estimateRange =
    estimateRecord?.range && typeof estimateRecord.range === 'object'
      ? (estimateRecord.range as Record<string, unknown>)
      : estimateRecord;
  const monthlyEstimate =
    typeof estimateRange?.monthly_low === 'number' && typeof estimateRange.monthly_high === 'number'
      ? `$${estimateRange.monthly_low}–$${estimateRange.monthly_high} a month`
      : null;

  // The limit is optional: if it cannot be read, the plan page shows nothing in its place.
  if (state.error) return null;

  return (
    <section className="panel spend-limit-panel" aria-labelledby="spend-limit-title">
      <div className="section-heading">
        <div>
          <p className="eyebrow">Spend limit</p>
          <h2 id="spend-limit-title">
            {detail?.configured ? `$${detail.monthly_limit_usd} a month` : 'No spend limit'}
          </h2>
        </div>
        {isAdmin && detail && !editing ? (
          <button className="button button-secondary" type="button" onClick={startEditing}>
            {detail.configured ? 'Change' : 'Set a limit'}
          </button>
        ) : null}
      </div>
      <AsyncRegion
        loading={state.loading}
        error={state.error}
        onRetry={state.reload}
        label="spend limit"
      >
        {detail ? (
          <>
            {editing ? (
              <form className="spend-limit-form" onSubmit={(event) => void save(event)}>
                <label>
                  Monthly limit (USD)
                  <input
                    type="number"
                    min={1}
                    step={1}
                    inputMode="numeric"
                    value={limit}
                    onChange={(event) => setLimit(event.target.value)}
                    required
                  />
                </label>
                <label>
                  Alert emails
                  <input
                    type="text"
                    value={emails}
                    onChange={(event) => setEmails(event.target.value)}
                    placeholder="you@example.com, team@example.com"
                    required
                  />
                </label>
                <div className="spend-limit-actions">
                  <ActionButton className="button button-primary" type="submit" busy={busy}>
                    Save limit
                  </ActionButton>
                  <button
                    className="button button-quiet"
                    type="button"
                    onClick={() => setEditing(false)}
                    disabled={busy}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            ) : null}
            {detail.configured && detail.budget ? (
              <>
                <p>
                  AWS emails <strong>{(detail.alert_emails ?? []).join(', ')}</strong> at{' '}
                  {thresholds}.
                </p>
                <p className="muted">{BUDGET_TEXT[detail.budget.state] ?? detail.budget.state}</p>
                {detail.budget.state === 'ACTIVE' && TAG_TEXT[detail.budget.cost_tag_state] ? (
                  <p className="muted">{TAG_TEXT[detail.budget.cost_tag_state]}</p>
                ) : null}
                {detail.budget.state === 'FAILED' && detail.budget.last_error ? (
                  <p className="muted">{detail.budget.last_error}</p>
                ) : null}
                {detail.spend ? (
                  <>
                    <dl className="spend-figures">
                      {monthlyEstimate ? (
                        <div>
                          <dt>Plan estimate for a full month</dt>
                          <dd>{monthlyEstimate}</dd>
                        </div>
                      ) : null}
                      <div>
                        <dt>AWS project charges so far this month</dt>
                        <dd>{dollars(detail.spend.actual_usd)}</dd>
                      </div>
                      <div>
                        <dt>AWS forecast for this month</dt>
                        <dd>{dollars(detail.spend.forecast_usd)}</dd>
                      </div>
                    </dl>
                    <p className="muted spend-provenance">
                      Source: {detail.spend.source ?? 'AWS Budgets calculated spend'}; period:{' '}
                      {detail.spend.period === 'current_month'
                        ? 'current month'
                        : (detail.spend.period ?? 'not provided')}
                      {detail.spend.retrieved_at
                        ? `; read by DavDeploy ${new Date(detail.spend.retrieved_at).toLocaleString()}`
                        : ''}
                      . AWS billing data may arrive late. Project charges can include resources from
                      earlier revisions, so this is not an exact bill for this plan.
                    </p>
                    {detail.spend.actual_usd == null ? (
                      <p className="muted">
                        AWS has not reported usable current-month charges yet. DavDeploy shows the
                        amount as unavailable instead of treating it as $0.
                      </p>
                    ) : null}
                  </>
                ) : detail.budget.state === 'ACTIVE' ? (
                  <p className="muted">
                    AWS has not reported usable current-month charges yet. DavDeploy shows the
                    amount as unavailable instead of treating it as $0.
                  </p>
                ) : null}
                {detail.budget.state === 'ROLE_UPDATE_REQUIRED' && detail.budget.role_update ? (
                  <RoleUpdateInstructions update={detail.budget.role_update} />
                ) : null}
              </>
            ) : !editing ? (
              <p className="muted">
                Set a monthly limit and AWS emails you at {thresholds}. DavDeploy never sends these
                emails.
              </p>
            ) : null}
            {error ? (
              <div className="notice notice-error" role="alert">
                {error}
              </div>
            ) : null}
          </>
        ) : null}
      </AsyncRegion>
    </section>
  );
}
