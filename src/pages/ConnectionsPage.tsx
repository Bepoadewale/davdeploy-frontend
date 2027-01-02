import { useState } from 'react';
import { ActionButton } from '../components/Progress';
import { useSearchParams } from 'react-router-dom';
import { OneStackMigration } from './OneStackMigration';
import { useAuth } from '../auth/AuthContext';
import type { CloudConnection, GitHubConnection } from '../api/contracts';
import { AsyncRegion } from '../components/AsyncRegion';
import { EmptyState } from '../components/EmptyState';
import { StatusBadge } from '../components/StatusBadge';
import { ProductVisual } from '../components/ProductVisual';
import { useAsync } from '../hooks/useAsync';

const VERIFY_POLLS = 12;
const VERIFY_POLL_MS = 2_500;

function isFinishedJob(state: string): boolean {
  return state === 'SUCCEEDED' || state === 'FAILED';
}

export default function ConnectionsPage() {
  const { api, profile } = useAuth();
  const [searchParams] = useSearchParams();
  const state = useAsync(
    async (signal) => {
      const [github, cloud] = await Promise.all([
        api.request<GitHubConnection>('/api/v1/github/connection', { signal }),
        api.request<CloudConnection[]>('/api/v1/cloud-connections', { signal }),
      ]);
      return { github, cloud };
    },
    [api],
  );
  const [accountId, setAccountId] = useState(searchParams.get('account') ?? '');
  const [accessMode, setAccessMode] = useState<'connect' | 'existing-role' | 'discovery'>(
    'connect',
  );
  const [connectAcknowledged, setConnectAcknowledged] = useState(false);
  const [discoveryRoleArn, setDiscoveryRoleArn] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [deployRoleAcknowledged, setDeployRoleAcknowledged] = useState<Record<string, boolean>>({});

  async function beginCloudConnection() {
    setBusy(true);
    setMessage(null);
    setError(null);
    try {
      if (!/^\d{12}$/.test(accountId)) throw new Error('Enter a 12-digit AWS account ID.');
      if (accessMode === 'existing-role' && !discoveryRoleArn) {
        throw new Error('Enter the existing read-only discovery role ARN.');
      }
      const connection = await api.request<CloudConnection>('/api/v1/cloud-connections', {
        method: 'POST',
        body: { display_name: `AWS account ${accountId}`, provider: 'aws' },
        retrySafe: false,
      });
      if (accessMode === 'existing-role') {
        const setup = await api.request<{ external_id: string }>(
          `/api/v1/cloud-connections/${connection.id}/aws-existing-role`,
          {
            method: 'POST',
            body: {
              account_id: accountId,
              discovery_role_arn: discoveryRoleArn,
            },
            retrySafe: false,
          },
        );
        setMessage(
          `Role attached. Add this external ID to its trust policy, then verify: ${setup.external_id}`,
        );
        state.reload();
        return;
      }
      const setup = await api.request<{ quick_create_url: string }>(
        `/api/v1/cloud-connections/${connection.id}/aws-quick-create`,
        {
          method: 'POST',
          body: {
            account_id: accountId,
            access_mode: accessMode,
            acknowledge_administrator_access: false,
            acknowledge_nova_apply_role_setup: accessMode === 'connect' && connectAcknowledged,
          },
          retrySafe: false,
        },
      );
      window.open(setup.quick_create_url, '_blank', 'noopener,noreferrer');
      setMessage(
        accessMode === 'connect'
          ? 'AWS opened one stack to review: read-only discovery, planning, and a deploy role for plans you approve. Create it, then return and verify here.'
          : 'AWS opened a review page for a read-only discovery role. No workload resources were requested.',
      );
      state.reload();
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Connection setup failed.');
    } finally {
      setBusy(false);
    }
  }

  async function disconnect(id: string) {
    setBusy(true);
    setMessage(null);
    setError(null);
    try {
      await api.request(`/api/v1/cloud-connections/${id}`, { method: 'DELETE', retrySafe: false });
      setMessage(
        'DavDeploy no longer has this connection record. The AWS role stack still exists until you remove it in CloudFormation.',
      );
      state.reload();
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Disconnect failed.');
    } finally {
      setBusy(false);
    }
  }

  async function verifyConnection(id: string, planRoleSetup = false) {
    setBusy(true);
    setMessage(null);
    setError(null);
    try {
      let job = await api.request<{ id: string; state: string; error?: string | null }>(
        `/api/v1/cloud-connections/${id}/aws-verify`,
        { method: 'POST', body: { region: 'us-east-1' }, retrySafe: false },
      );
      for (let attempt = 0; attempt < VERIFY_POLLS && !isFinishedJob(job.state); attempt += 1) {
        await new Promise((resolve) => window.setTimeout(resolve, VERIFY_POLL_MS));
        job = await api.request<{ id: string; state: string; error?: string | null }>(
          `/api/v1/cloud-connections/${id}/aws-verification-jobs/${encodeURIComponent(job.id)}`,
        );
      }
      if (job.state === 'FAILED') {
        setError(
          job.error
            ? `Verification failed: ${job.error}`
            : 'Verification failed. Check the role in AWS, then verify again.',
        );
        state.reload();
        return;
      }
      setMessage(
        job.state === 'SUCCEEDED'
          ? planRoleSetup
            ? 'Plan-only role identity verified. Its effective permissions are not attested.'
            : 'Cloud connection verified. Live inventory is now available for planning.'
          : planRoleSetup
            ? 'Plan-only role verification queued. Refresh this page shortly to check its status.'
            : 'Verification queued. Refresh this page shortly to see the verified connection.',
      );
      state.reload();
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Connection verification failed.');
    } finally {
      setBusy(false);
    }
  }

  async function beginDeployRoleSetup(connection: CloudConnection) {
    if (!connection.account_id) {
      setError('The verified AWS connection is missing its account ID.');
      return;
    }
    setBusy(true);
    setMessage(null);
    setError(null);
    try {
      const setup = await api.request<{ quick_create_url: string }>(
        `/api/v1/cloud-connections/${connection.id}/aws-quick-create`,
        {
          method: 'POST',
          body: {
            account_id: connection.account_id,
            access_mode: 'nova-apply',
            acknowledge_nova_apply_role_setup: true,
          },
          retrySafe: false,
        },
      );
      window.open(setup.quick_create_url, '_blank', 'noopener,noreferrer');
      setMessage(
        'AWS opened the deploy role review page. Review and create the role there. DavDeploy checks it against each plan before you approve.',
      );
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Deploy role setup failed.');
    } finally {
      setBusy(false);
    }
  }

  async function beginPlanRoleSetup(connection: CloudConnection) {
    if (!connection.account_id) {
      setError('The verified AWS connection is missing its account ID.');
      return;
    }
    setBusy(true);
    setMessage(null);
    setError(null);
    try {
      const setup = await api.request<{ quick_create_url: string }>(
        `/api/v1/cloud-connections/${connection.id}/aws-quick-create`,
        {
          method: 'POST',
          body: { account_id: connection.account_id, access_mode: 'plan-only' },
          retrySafe: false,
        },
      );
      window.open(setup.quick_create_url, '_blank', 'noopener,noreferrer');
      setMessage(
        'AWS opened the plan-only role review page. Review and create the role there, then return and verify it here.',
      );
      state.reload();
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Plan-only role setup failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page">
      <div className="page-heading visual-page-heading">
        <div>
          <p className="eyebrow">Connections</p>
          <h1>Connect only what you trust.</h1>
          <p>Scoped access to code and customer-owned cloud.</p>
        </div>
        <ProductVisual kind="connections" />
      </div>
      {message ? (
        <div className="notice" role="status">
          {message}
        </div>
      ) : null}
      {error ? (
        <div className="notice notice-error" role="alert">
          {error}
        </div>
      ) : null}
      <AsyncRegion
        loading={state.loading}
        error={state.error}
        onRetry={state.reload}
        label="connections"
      >
        {state.data ? (
          <div className="connection-stack">
            <section className="panel">
              <div className="section-heading">
                <div>
                  <p className="eyebrow">GitHub</p>
                  <h2>Repository access</h2>
                </div>
                <StatusBadge state={state.data.github.execution} />
              </div>
              <p className="muted">
                Repository discovery is read-only. Desired-state writes require a separate reviewed
                backend capability.
              </p>
              {state.data.github.installations.length ? (
                <div className="compact-list">
                  {state.data.github.installations.map((item) => (
                    <div key={item.id}>
                      <span className="compact-mark">GH</span>
                      <span>
                        <b>{item.account_login}</b>
                        <small>{item.account_type} GitHub account</small>
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState
                  title="No GitHub installation"
                  message="Install the DavDeploy GitHub app on the account that owns your repository. Only repositories your own GitHub account can reach are connected to this workspace."
                />
              )}
              <div className="button-row">
                {state.data.github.install_url ? (
                  <a className="button button-secondary" href={state.data.github.install_url}>
                    Install the GitHub app
                  </a>
                ) : null}
                {state.data.github.authorize_url ? (
                  <a className="button button-secondary" href={state.data.github.authorize_url}>
                    {state.data.github.installations.length
                      ? 'Refresh repository access'
                      : 'Connect an existing installation'}
                  </a>
                ) : null}
              </div>
              <div className="connection-guidance" aria-label="GitHub connection guidance">
                <p>
                  {state.data.github.webhooks_enabled
                    ? 'Signed installation updates are available for this workspace.'
                    : 'Repository discovery is available. Signed webhook updates are not enabled yet.'}
                </p>
                {state.data.github.installation_states?.length ? (
                  <ul>
                    {state.data.github.installation_states.map((installation) => (
                      <li key={installation.installation_id}>
                        {installation.account_login ?? 'GitHub installation'}:{' '}
                        {installation.state.toLowerCase().replaceAll('_', ' ')}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            </section>
            <section className="panel">
              <div className="section-heading">
                <div>
                  <p className="eyebrow">Cloud</p>
                  <h2>Customer-owned environments</h2>
                </div>
              </div>
              <p className="muted">
                DavDeploy never asks the browser for provider access keys. Connect an AWS account
                with read-only access for planning, or attach an existing read-only role.
              </p>
              <div
                className="connection-access-options"
                role="radiogroup"
                aria-label="AWS access type"
              >
                {[
                  [
                    'connect',
                    'Plan and deploy',
                    'One AWS stack: read-only discovery, planning, and deploys you approve.',
                  ],
                  [
                    'existing-role',
                    'Attach an existing role',
                    'Bring a customer-managed read-only role.',
                  ],
                  [
                    'discovery',
                    'Read-only access',
                    'Discovery only; add planning and deploys later.',
                  ],
                ].map(([value, title, detail]) => (
                  <button
                    key={value}
                    type="button"
                    className={accessMode === value ? 'is-selected' : ''}
                    onClick={() => {
                      setAccessMode(value as typeof accessMode);
                    }}
                  >
                    <b>{title}</b>
                    <small>{detail}</small>
                  </button>
                ))}
              </div>
              {accessMode === 'existing-role' ? (
                <div className="form-grid">
                  <label>
                    Discovery role ARN
                    <input
                      value={discoveryRoleArn}
                      onChange={(event) => setDiscoveryRoleArn(event.target.value)}
                      placeholder="arn:aws:iam::123456789012:role/DavDeployDiscovery"
                    />
                  </label>
                </div>
              ) : null}
              {accessMode === 'connect' ? (
                <label className="connect-acknowledgement">
                  <input
                    type="checkbox"
                    checked={connectAcknowledged}
                    onChange={(event) => setConnectAcknowledged(event.target.checked)}
                  />{' '}
                  I will review the roles and their permissions in AWS before creating the stack.
                  The deploy role applies only plans I approve, within a fixed permission limit.
                </label>
              ) : null}
              <div className="inline-form">
                <label>
                  AWS account ID
                  <input
                    inputMode="numeric"
                    maxLength={12}
                    value={accountId}
                    onChange={(event) => setAccountId(event.target.value.replace(/\D/g, ''))}
                    placeholder="123456789012"
                  />
                </label>
                <ActionButton
                  className="button button-primary"
                  type="button"
                  busy={busy}
                  disabled={
                    !accountId ||
                    (accessMode === 'existing-role' && !discoveryRoleArn) ||
                    (accessMode === 'connect' && !connectAcknowledged)
                  }
                  onClick={() => void beginCloudConnection()}
                >
                  {accessMode === 'existing-role' ? 'Attach read-only role' : 'Connect account'}
                </ActionButton>
              </div>
              {state.data.cloud.length ? (
                <div className="connection-list">
                  {state.data.cloud.map((item) => (
                    <article key={item.id}>
                      <div>
                        <b>{item.display_name}</b>
                        <small>
                          {item.provider.toUpperCase()} ·{' '}
                          {item.account_id ?? 'Account setup pending'}
                        </small>
                      </div>
                      <StatusBadge state={item.setup_state} />
                      {item.plan_role_arn ? (
                        <div className="plan-role-status">
                          <small>
                            Plan-only role · {describePlanRoleState(item.plan_role_setup_state)}
                            {item.plan_role_policy_status === 'POLICY_UNATTESTED'
                              ? ' · effective AWS permissions have not been verified'
                              : ''}
                          </small>
                        </div>
                      ) : null}
                      {item.mode === 'byoc_one_stack' && item.setup_state === 'VERIFIED' ? (
                        <small className="muted">
                          Deploy role · installed with this connection&apos;s stack. It applies only
                          plans you approve and is checked against each plan before approval.
                        </small>
                      ) : null}
                      {item.apply_role_setup_available && profile?.user.role === 'administrator' ? (
                        <div className="deploy-role-setup">
                          <small>
                            Deploy role · lets DavDeploy apply only plans you approve, within a
                            fixed permission limit. It is checked against each plan before approval.
                          </small>
                          <label>
                            <input
                              type="checkbox"
                              checked={Boolean(deployRoleAcknowledged[item.id])}
                              onChange={(event) =>
                                setDeployRoleAcknowledged((current) => ({
                                  ...current,
                                  [item.id]: event.target.checked,
                                }))
                              }
                            />{' '}
                            I will review the deploy role and its permissions in AWS before creating
                            it.
                          </label>
                          <ActionButton
                            className="button button-secondary"
                            busy={busy}
                            disabled={!deployRoleAcknowledged[item.id]}
                            type="button"
                            onClick={() => void beginDeployRoleSetup(item)}
                          >
                            Set up or update deploy role
                          </ActionButton>
                        </div>
                      ) : null}
                      {item.plan_role_setup_available && profile?.user.role === 'administrator' ? (
                        <ActionButton
                          className="button button-secondary"
                          busy={busy}
                          type="button"
                          onClick={() => void beginPlanRoleSetup(item)}
                        >
                          Set up plan-only role
                        </ActionButton>
                      ) : null}
                      {item.setup_state === 'SETUP_LINK_GENERATED' ||
                      item.plan_role_setup_state === 'SETUP_LINK_GENERATED' ? (
                        <ActionButton
                          className="button button-secondary"
                          busy={busy}
                          type="button"
                          halfLife={10}
                          onClick={() =>
                            void verifyConnection(
                              item.id,
                              item.plan_role_setup_state === 'SETUP_LINK_GENERATED',
                            )
                          }
                        >
                          {item.plan_role_setup_state === 'SETUP_LINK_GENERATED' &&
                          item.setup_state !== 'SETUP_LINK_GENERATED'
                            ? 'Verify plan-only role'
                            : 'Verify setup'}
                        </ActionButton>
                      ) : null}
                      {item.setup_state === 'VERIFIED' &&
                      !item.plan_role_arn &&
                      !item.plan_role_setup_available &&
                      profile?.user.role === 'administrator' ? (
                        <small className="muted">
                          Plan-only role setup is not currently available for this connection.
                        </small>
                      ) : null}
                      {item.setup_state === 'VERIFIED' &&
                      item.plan_role_arn &&
                      item.mode !== 'byoc_one_stack' &&
                      profile?.user.role === 'administrator' ? (
                        <OneStackMigration
                          connectionId={item.id}
                          accountId={item.account_id}
                          api={api}
                          onDone={state.reload}
                        />
                      ) : null}
                      <ActionButton
                        className="button button-quiet"
                        busy={busy}
                        type="button"
                        onClick={() => void disconnect(item.id)}
                      >
                        Disconnect
                      </ActionButton>
                      <p className="muted">
                        Disconnecting removes DavDeploy’s connection record only. Tear down active
                        deployments first, then remove the customer role stack from AWS
                        CloudFormation to revoke IAM access. GitHub repository access is removed
                        separately by uninstalling the DavDeploy app in GitHub.
                      </p>
                    </article>
                  ))}
                </div>
              ) : (
                <EmptyState
                  title="No cloud connection"
                  message="Connect an AWS account when you are ready to create a targeted plan."
                />
              )}
            </section>
          </div>
        ) : null}
      </AsyncRegion>
    </div>
  );
}

function describePlanRoleState(state: string | undefined): string {
  if (state === 'SETUP_LINK_GENERATED') return 'setup waiting for verification';
  if (state === 'PROFILE_VERIFIED') return 'verified for planning';
  if (state === 'VERIFIED') return 'account identity verified';
  if (state === 'VERIFICATION_FAILED') return 'verification failed';
  return 'status unavailable';
}
