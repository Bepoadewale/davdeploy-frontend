import { useMemo, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import type {
  ApiCredentialSummary,
  DataLifecycleDownloadLink,
  DataLifecycleRequest,
  SupportTicket,
  UsageSummary,
  WorkspaceInvitation,
  WorkspaceMember,
} from '../api/contracts';
import { AsyncRegion } from '../components/AsyncRegion';
import { ReadableData } from '../components/ReadableData';
import { StatusBadge } from '../components/StatusBadge';
import { ProductVisual } from '../components/ProductVisual';
import { useAsync } from '../hooks/useAsync';
import { serverDate } from '../utils/serverTime';
import { readSupportDeploymentReference } from './supportReference';

export default function SettingsPage() {
  const { api, profile } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const deploymentReference = readSupportDeploymentReference(searchParams);
  const admin = profile?.user.role === 'administrator';
  const supportManager =
    profile?.user.role === 'administrator' || profile?.user.role === 'operator';
  const state = useAsync(
    async (signal) => {
      // Each call is a round trip, so they run together rather than one after another.
      const [members, invitations, credentials, usage, dataLifecycle, supportTickets] =
        await Promise.all([
          api.request<WorkspaceMember[]>('/api/v1/workspace/members', { signal }),
          admin
            ? api.request<WorkspaceInvitation[]>('/api/v1/workspace/invitations', { signal })
            : [],
          // A failed list must not hide the rest of the settings page.
          admin
            ? api
                .request<ApiCredentialSummary[]>('/api/v1/api-credentials', { signal })
                .catch(() => null)
            : [],
          api.request<UsageSummary>('/api/v1/usage', { signal }),
          admin ? api.request<DataLifecycleRequest[]>('/api/v1/data-lifecycle', { signal }) : [],
          api.request<SupportTicket[]>('/api/v1/support/tickets', { signal }),
        ]);
      return { members, invitations, credentials, usage, dataLifecycle, supportTickets };
    },
    [admin, api],
  );
  const [email, setEmail] = useState('');
  const [supportSubject, setSupportSubject] = useState('');
  const [supportBody, setSupportBody] = useState('');
  const [credential, setCredential] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [exportLinks, setExportLinks] = useState<Record<string, DataLifecycleDownloadLink>>({});
  const [deleteConfirmation, setDeleteConfirmation] = useState<DataLifecycleRequest | null>(null);
  const [deleteConfirmationPhrase, setDeleteConfirmationPhrase] = useState('');
  const [supportState, setSupportState] = useState('');
  const supportTickets = useMemo(
    () =>
      (state.data?.supportTickets ?? []).filter(
        (ticket) => !supportState || ticket.state === supportState,
      ),
    [state.data?.supportTickets, supportState],
  );

  async function action(task: () => Promise<unknown>, success: string) {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await task();
      setMessage(success);
      state.reload();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Request failed.');
    } finally {
      setBusy(false);
    }
  }

  async function invite(event: FormEvent) {
    event.preventDefault();
    await action(
      () =>
        api.request('/api/v1/workspace/invitations', {
          method: 'POST',
          retrySafe: false,
          body: { email, role: 'developer' },
        }),
      'Invitation sent by email.',
    );
    setEmail('');
  }

  async function resendInvitation(invitationId: string) {
    await action(
      () =>
        api.request(`/api/v1/workspace/invitations/${invitationId}/resend`, {
          method: 'POST',
          retrySafe: false,
        }),
      'Invitation email sent again.',
    );
  }

  async function cancelInvitation(invitationId: string) {
    await action(
      () =>
        api.request(`/api/v1/workspace/invitations/${invitationId}/cancel`, {
          method: 'POST',
          retrySafe: false,
        }),
      'Invitation cancelled.',
    );
  }

  async function createCredential() {
    setBusy(true);
    setError(null);
    try {
      const result = await api.request<{
        id?: string;
        name?: string;
        secret?: string;
        token?: string;
        value?: string;
      }>('/api/v1/api-credentials', {
        method: 'POST',
        retrySafe: false,
        body: { name: `browser-${new Date().toISOString().slice(0, 10)}`, scopes: ['read'] },
      });
      setCredential(
        result.secret ??
          result.token ??
          result.value ??
          'Credential created; secret format was not returned by this backend.',
      );
      setMessage('Credential created. Copy it now; this view will not persist it.');
      state.reload();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Credential creation failed.');
    } finally {
      setBusy(false);
    }
  }

  async function revokeCredential(id: string) {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await api.request(`/api/v1/api-credentials/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        retrySafe: false,
      });
      setCredential(null);
      setMessage('Credential revoked. It can no longer call the API.');
      state.reload();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Credential revocation failed.');
    } finally {
      setBusy(false);
    }
  }

  async function changeRole(subject: string, role: string) {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await api.request(`/api/v1/workspace/members/${encodeURIComponent(subject)}`, {
        method: 'PATCH',
        body: { role },
        retrySafe: false,
      });
      setMessage('Role updated.');
      state.reload();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Role change failed.');
    } finally {
      setBusy(false);
    }
  }

  async function support(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const ticket = await api.request<SupportTicket>('/api/v1/support/tickets', {
        method: 'POST',
        retrySafe: false,
        body: {
          subject: supportSubject,
          body: supportBody,
          ...(deploymentReference ? { deployment_reference: deploymentReference } : {}),
        },
      });
      setMessage(
        `Support request recorded as ${ticket.state.toLowerCase()}. Use email support for urgent follow-up.`,
      );
      setSupportSubject('');
      setSupportBody('');
      state.reload();
      if (deploymentReference) setSearchParams({}, { replace: true });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Support request failed.');
    } finally {
      setBusy(false);
    }
  }

  async function requestDataLifecycle(requestType: DataLifecycleRequest['request_type']) {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const request = await api.request<DataLifecycleRequest>('/api/v1/data-lifecycle', {
        method: 'POST',
        retrySafe: false,
        body: { request_type: requestType },
      });
      if (requestType === 'DELETE') {
        setDeleteConfirmation(request);
        setDeleteConfirmationPhrase('');
        setMessage('Review the deletion scope and confirm it below. No data has been deleted yet.');
      } else {
        setMessage(
          'Export request recorded. It will be prepared automatically; check its status below.',
        );
      }
      state.reload();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Data request failed.');
    } finally {
      setBusy(false);
    }
  }

  async function confirmDataLifecycleDelete() {
    if (!deleteConfirmation) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await api.request<DataLifecycleRequest>(
        `/api/v1/data-lifecycle/${encodeURIComponent(deleteConfirmation.id)}/confirm-delete`,
        {
          method: 'POST',
          retrySafe: false,
          body: { confirmation_phrase: deleteConfirmationPhrase },
        },
      );
      setDeleteConfirmation(null);
      setDeleteConfirmationPhrase('');
      setMessage(
        'Deletion confirmed. DavDeploy will verify the recorded data inventory before reporting completion.',
      );
      state.reload();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Deletion confirmation failed.');
    } finally {
      setBusy(false);
    }
  }

  async function getExportDownload(requestId: string) {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const link = await api.request<DataLifecycleDownloadLink>(
        `/api/v1/data-lifecycle/${encodeURIComponent(requestId)}/download`,
      );
      setExportLinks((current) => ({ ...current, [requestId]: link }));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Download link could not be created.');
    } finally {
      setBusy(false);
    }
  }

  async function updateSupportTicket(ticketId: string, stateValue: string) {
    await action(
      () =>
        api.request(`/api/v1/support/tickets/${ticketId}`, {
          method: 'PATCH',
          retrySafe: false,
          body: { state: stateValue },
        }),
      `Support status updated to ${stateValue.toLowerCase().replaceAll('_', ' ')}.`,
    );
  }

  return (
    <div className="page">
      <div className="page-heading visual-page-heading">
        <div>
          <p className="eyebrow">Workspace settings</p>
          <h1>Your workspace, under control.</h1>
          <p>Members, usage, access, and data.</p>
        </div>
        <ProductVisual kind="settings" />
      </div>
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
      <AsyncRegion
        loading={state.loading}
        error={state.error}
        onRetry={state.reload}
        label="workspace settings"
      >
        {state.data ? (
          <div className="settings-stack">
            <section className="panel">
              <div className="section-heading">
                <div>
                  <p className="eyebrow">Members</p>
                  <h2>Workspace members and roles</h2>
                </div>
              </div>
              <div className="member-list">
                {state.data.members.map((member) => (
                  <div key={member.subject}>
                    <span>
                      <b>{member.email ?? 'Workspace member'}</b>
                    </span>
                    {admin && member.subject !== profile?.user.subject ? (
                      <label className="member-role">
                        <span className="sr-only">
                          Role for {member.email ?? 'workspace member'}
                        </span>
                        <select
                          value={member.role}
                          disabled={busy}
                          onChange={(event) => void changeRole(member.subject, event.target.value)}
                        >
                          <option value="developer">Developer</option>
                          <option value="operator">Operator</option>
                          <option value="administrator">Administrator</option>
                        </select>
                      </label>
                    ) : (
                      <StatusBadge state={member.role} />
                    )}
                  </div>
                ))}
              </div>
              {admin ? (
                <>
                  <form className="inline-form" onSubmit={(event) => void invite(event)}>
                    <label>
                      Invite developer
                      <input
                        type="email"
                        value={email}
                        onChange={(event) => setEmail(event.target.value)}
                        placeholder="teammate@company.com"
                        required
                      />
                    </label>
                    <button className="button button-secondary" disabled={busy} type="submit">
                      Send invitation
                    </button>
                  </form>
                  <div className="invitation-list" aria-label="Workspace invitations">
                    {state.data.invitations.length ? (
                      state.data.invitations.map((invitation) => (
                        <div className="invitation-row" key={invitation.id}>
                          <span>
                            <b>{invitation.email}</b>
                            <small>
                              {invitation.delivery_state.toLowerCase()} · sent{' '}
                              {invitation.send_count}{' '}
                              {invitation.send_count === 1 ? 'time' : 'times'}
                            </small>
                          </span>
                          <StatusBadge state={invitation.state} />
                          {invitation.state === 'PENDING' ? (
                            <div className="invitation-actions">
                              <button
                                className="button button-quiet"
                                disabled={busy}
                                type="button"
                                onClick={() => void resendInvitation(invitation.id)}
                              >
                                Resend
                              </button>
                              <button
                                className="button button-quiet"
                                disabled={busy}
                                type="button"
                                onClick={() => void cancelInvitation(invitation.id)}
                              >
                                Cancel
                              </button>
                            </div>
                          ) : null}
                        </div>
                      ))
                    ) : (
                      <p className="muted">No invitations yet.</p>
                    )}
                  </div>
                </>
              ) : (
                <p className="muted">Only administrators can change workspace membership.</p>
              )}
            </section>
            <section className="panel">
              <p className="eyebrow">Usage</p>
              <h2>Metered product activity</h2>
              <ReadableData value={state.data.usage} />
            </section>
            {admin ? (
              <section className="panel" aria-labelledby="data-lifecycle-heading">
                <p className="eyebrow">Workspace data</p>
                <h2 id="data-lifecycle-heading">Export or delete workspace data</h2>
                <p>
                  Export files are stored privately and become eligible for cleanup after seven
                  days; cleanup can take longer. Each download link expires after 15 minutes.
                  Exports are limited to 25 MiB and 50,000 records. Deletion requires a separate
                  typed confirmation and is reported complete only after workspace records,
                  DavDeploy-managed secrets and stored objects are checked. Customer AWS resources
                  and GitHub App installations stay in your account.
                </p>
                <div className="button-row">
                  <button
                    className="button button-secondary"
                    disabled={busy}
                    onClick={() => void requestDataLifecycle('EXPORT')}
                    type="button"
                  >
                    Request data export
                  </button>
                  <button
                    className="button button-secondary"
                    disabled={busy}
                    onClick={() => void requestDataLifecycle('DELETE')}
                    type="button"
                  >
                    Request data deletion
                  </button>
                </div>
                {deleteConfirmation ? (
                  <div className="panel" aria-labelledby="delete-confirmation-heading">
                    <h3 id="delete-confirmation-heading">Review workspace deletion</h3>
                    <p>
                      Request status: <StatusBadge state={deleteConfirmation.state} />
                    </p>
                    <p>
                      This removes workspace members, invitations, API credentials, projects, source
                      connections, plans, deployment history, support requests, DavDeploy-managed
                      connection and webhook secrets, and stored workspace objects. DavDeploy keeps
                      only an anonymised completion record.
                    </p>
                    <p>
                      Customer AWS resources and GitHub App installations are not removed.
                      CloudWatch logs and database backups follow their configured retention
                      periods.
                    </p>
                    <label htmlFor="delete-confirmation-phrase">
                      Type <code>{deleteConfirmation.confirmation_phrase}</code> to confirm
                    </label>
                    <input
                      id="delete-confirmation-phrase"
                      autoComplete="off"
                      value={deleteConfirmationPhrase}
                      onChange={(event) => setDeleteConfirmationPhrase(event.target.value)}
                    />
                    <div className="button-row">
                      <button
                        className="button button-danger"
                        disabled={
                          busy ||
                          !deleteConfirmation.confirmation_phrase ||
                          deleteConfirmationPhrase !== deleteConfirmation.confirmation_phrase
                        }
                        onClick={() => void confirmDataLifecycleDelete()}
                        type="button"
                      >
                        Confirm workspace deletion
                      </button>
                      <button
                        className="button button-quiet"
                        disabled={busy}
                        onClick={() => {
                          setDeleteConfirmation(null);
                          setDeleteConfirmationPhrase('');
                        }}
                        type="button"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : null}
                <h3>Request history</h3>
                {state.data.dataLifecycle.length ? (
                  <ul aria-label="Workspace data request history">
                    {state.data.dataLifecycle.map((request) => {
                      const downloadLink = exportLinks[request.id];

                      return (
                        <li key={request.id}>
                          {request.request_type === 'EXPORT' ? 'Data export' : 'Data deletion'}:{' '}
                          <StatusBadge state={request.state} />{' '}
                          {request.created_at
                            ? serverDate(request.created_at).toLocaleString()
                            : 'Date unavailable'}{' '}
                          {request.request_type === 'EXPORT' && request.state === 'READY' ? (
                            <>
                              {' '}
                              {request.export?.expires_at ? (
                                <span>
                                  File available until{' '}
                                  {serverDate(request.export.expires_at).toLocaleString()}.{' '}
                                </span>
                              ) : null}
                              {downloadLink ? (
                                <a href={downloadLink.url}>
                                  Download file (link expires{' '}
                                  {serverDate(downloadLink.expires_at).toLocaleString()})
                                </a>
                              ) : null}
                              <button
                                className="button button-quiet"
                                disabled={busy}
                                type="button"
                                onClick={() => void getExportDownload(request.id)}
                              >
                                {downloadLink ? 'Get a fresh download link' : 'Get download link'}
                              </button>
                            </>
                          ) : null}
                          {request.request_type === 'EXPORT' && request.state === 'FAILED' ? (
                            <span>
                              Export could not be prepared. Contact support with this request ID.
                            </span>
                          ) : null}{' '}
                          {request.request_type === 'DELETE' &&
                          request.state === 'COMPLETED' &&
                          request.deletion ? (
                            <span>
                              DavDeploy removed {request.deletion.rows_deleted} workspace records
                              {request.deletion.secrets_deleted === undefined
                                ? '. Managed secret cleanup count is unavailable. '
                                : ` and ${request.deletion.secrets_deleted} managed secrets. `}
                              DavDeploy verified deletion of{' '}
                              {request.deletion.object_versions_deleted} stored object versions.
                              Retained items: {request.deletion.retained_exceptions.join(' ')}{' '}
                            </span>
                          ) : null}{' '}
                          {request.request_type === 'DELETE' && request.state === 'FAILED' ? (
                            <span>
                              DavDeploy could not verify the deletion inventory. No completion is
                              claimed; contact support with this request ID.
                            </span>
                          ) : null}{' '}
                          {request.request_type === 'DELETE' &&
                          request.state === 'AWAITING_CONFIRMATION' &&
                          request.confirmation_phrase ? (
                            <button
                              className="button button-quiet"
                              disabled={busy}
                              type="button"
                              onClick={() => {
                                setDeleteConfirmation(request);
                                setDeleteConfirmationPhrase('');
                              }}
                            >
                              Review and confirm deletion
                            </button>
                          ) : null}{' '}
                          <a
                            href={`mailto:support@davdeploy.tech?subject=${encodeURIComponent(
                              `${request.request_type} request ${request.id}`,
                            )}`}
                          >
                            Contact support
                          </a>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="muted">No workspace data requests have been recorded.</p>
                )}
              </section>
            ) : null}
            <section className="panel">
              <p className="eyebrow">Developer access</p>
              <h2>Scoped API credential</h2>
              <p className="muted">
                Create a read-only credential. The secret is shown once and never saved by this
                browser.
              </p>
              <button
                className="button button-secondary"
                disabled={busy}
                type="button"
                onClick={() => void createCredential()}
              >
                Create read-only credential
              </button>
              {credential ? (
                <div className="one-time-secret">
                  <strong>Copy now</strong>
                  <code>{credential}</code>
                  <button
                    className="button button-quiet"
                    type="button"
                    onClick={() => {
                      void navigator.clipboard.writeText(credential);
                      setCredential(null);
                    }}
                  >
                    Copy and dismiss
                  </button>
                </div>
              ) : null}
              {state.data.credentials === null ? (
                <p className="muted">
                  Existing credentials could not be listed right now. Refresh to try again.
                </p>
              ) : state.data.credentials.length ? (
                <ul className="created-credentials" aria-label="API credentials">
                  {state.data.credentials.map((item) => (
                    <li key={item.id}>
                      <span>
                        {item.name}
                        <span className="muted">
                          {' '}
                          · {item.scopes.join(', ') || 'no scopes'}
                          {item.created_at
                            ? ` · created ${serverDate(item.created_at).toLocaleDateString()}`
                            : ''}
                        </span>
                      </span>
                      {item.revoked_at ? (
                        <span className="muted">
                          Revoked {serverDate(item.revoked_at).toLocaleDateString()}
                        </span>
                      ) : (
                        <button
                          className="button button-quiet"
                          type="button"
                          disabled={busy}
                          aria-label={`Revoke ${item.name}`}
                          onClick={() => void revokeCredential(item.id)}
                        >
                          Revoke
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              ) : admin ? (
                <p className="muted">No API credentials yet.</p>
              ) : null}
            </section>
            <section className="panel">
              <p className="eyebrow">Sign-in security</p>
              <h2>Authenticator app</h2>
              <p className="muted">
                DavDeploy requires an authenticator app with your password. Set it up during your
                first password sign-in, then use a fresh code from the app each time you sign in.
              </p>
            </section>
            <section className="panel" id="support-requests">
              <p className="eyebrow">Support</p>
              <h2>Support requests</h2>
              <p className="muted">
                Record a workspace-scoped request here, or email support for access and incident
                help. Never include passwords, one-time codes, keys, or cloud credentials.
              </p>
              {deploymentReference ? (
                <p className="muted" role="status">
                  Deployment run reference attached:{' '}
                  <code>{deploymentReference.id.slice(0, 8)}</code>. DavDeploy checks that it
                  belongs to this workspace.
                </p>
              ) : null}
              <form onSubmit={(event) => void support(event)}>
                <label>
                  Subject
                  <input
                    value={supportSubject}
                    onChange={(event) => setSupportSubject(event.target.value)}
                    required
                    minLength={3}
                  />
                </label>
                <label>
                  Details
                  <textarea
                    value={supportBody}
                    onChange={(event) => setSupportBody(event.target.value)}
                    required
                  />
                </label>
                <button className="button button-primary" disabled={busy} type="submit">
                  Record support request
                </button>
              </form>
              <a className="button button-quiet" href="mailto:support@davdeploy.tech">
                Email support instead
              </a>
              {state.data.supportTickets.length ? (
                <label>
                  Filter support status
                  <select
                    value={supportState}
                    onChange={(event) => setSupportState(event.target.value)}
                  >
                    <option value="">All requests</option>
                    <option value="OPEN">Open</option>
                    <option value="IN_PROGRESS">In progress</option>
                    <option value="RESOLVED">Resolved</option>
                    <option value="CLOSED">Closed</option>
                  </select>
                </label>
              ) : null}
              <div className="invitation-list" aria-label="Support request history">
                {supportTickets.length ? (
                  supportTickets.map((ticket) => (
                    <div className="invitation-row" key={ticket.id}>
                      <span>
                        <b>{ticket.subject}</b>
                        <small>
                          {ticket.state.toLowerCase().replaceAll('_', ' ')} ·{' '}
                          {ticket.created_at
                            ? ` · created ${serverDate(ticket.created_at).toLocaleString()}`
                            : ''}
                        </small>
                      </span>
                      {supportManager ? (
                        <label>
                          Status
                          <select
                            aria-label={`Status for ${ticket.subject}`}
                            value={ticket.state}
                            disabled={busy}
                            onChange={(event) =>
                              void updateSupportTicket(ticket.id, event.target.value)
                            }
                          >
                            <option value="OPEN">Open</option>
                            <option value="IN_PROGRESS">In progress</option>
                            <option value="RESOLVED">Resolved</option>
                            <option value="CLOSED">Closed</option>
                          </select>
                        </label>
                      ) : (
                        <StatusBadge state={ticket.state} />
                      )}
                    </div>
                  ))
                ) : (
                  <p className="muted">
                    {state.data.supportTickets.length
                      ? 'No support requests match this status.'
                      : 'No support requests yet.'}
                  </p>
                )}
              </div>
            </section>
          </div>
        ) : null}
      </AsyncRegion>
    </div>
  );
}
