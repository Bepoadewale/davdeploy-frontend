import { useEffect, useMemo, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { clearPendingApproval, keepPendingApproval } from '../auth/pendingApproval';
import BrandMark from '../components/BrandMark';
import { ActionButton, PageLoading } from '../components/Progress';
import { AsyncRegion } from '../components/AsyncRegion';
import { useAsync } from '../hooks/useAsync';

interface AuthorizationDetails {
  client_name: string;
  client_host: string | null;
  first_party: boolean;
  returns_to: string | null;
  returns_to_this_computer: boolean;
  scopes: { name: string; text: string; requested: boolean; required: boolean }[];
  days: number;
}

const FIELDS = [
  'client_id',
  'redirect_uri',
  'response_type',
  'code_challenge',
  'code_challenge_method',
  'state',
  'scope',
  'resource',
] as const;
const DEPLOY = 'davdeploy:deploy';
const UNSAFE = /^\s*(?:javascript|data|vbscript|blob|file|about):/i;

/** An app or the CLI asks to act for the person. Nothing is granted until they press Allow. */
export default function AuthorizePage() {
  const { profile, loading } = useAuth();
  const { search } = useLocation();
  useEffect(() => {
    if (profile) clearPendingApproval();
    else if (!loading) keepPendingApproval(search);
  }, [loading, profile, search]);
  if (loading) return <PageLoading />;
  if (!profile) return <SignInFirst search={search} />;
  return <Approval search={search} workspace={profile.workspace.name} />;
}

function SignInFirst({ search }: { search: string }) {
  // Kept before leaving: the redirect below unmounts this page before its effects run.
  const [kept] = useState(() => {
    keepPendingApproval(search);
    return true;
  });
  return kept ? <Navigate to="/login" replace /> : null;
}

function Approval({ search, workspace }: { search: string; workspace: string }) {
  const { api } = useAuth();
  const request = useMemo(() => {
    const params = new URLSearchParams(search);
    return Object.fromEntries(
      FIELDS.flatMap((name) => {
        const value = params.get(name);
        return value === null ? [] : [[name, value]];
      }),
    );
  }, [search]);
  const details = useAsync(
    (signal) =>
      api.request<AuthorizationDetails>('/api/v1/agent-access/requests', {
        method: 'POST',
        body: request,
        retrySafe: true,
        signal,
      }),
    [api, request],
  );
  const [chosen, setChosen] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState<'allow' | 'deny' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const app = details.data;

  // Deploying is never ticked in advance, even when the app asks for it.
  const ticked = (scope: AuthorizationDetails['scopes'][number]) =>
    scope.required || (chosen[scope.name] ?? (scope.requested && scope.name !== DEPLOY));

  async function decide(approve: boolean) {
    setBusy(approve ? 'allow' : 'deny');
    setError(null);
    try {
      const reply = await api.request<{ redirect_to: string }>('/api/v1/agent-access/decisions', {
        method: 'POST',
        retrySafe: false,
        body: {
          request,
          approve,
          scopes: app?.scopes.filter(ticked).map((scope) => scope.name) ?? [],
        },
      });
      if (UNSAFE.test(reply.redirect_to)) throw new Error('This app’s return address is not safe.');
      setSent(true);
      window.location.assign(reply.redirect_to);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Your decision could not be saved.');
    } finally {
      setBusy(null);
    }
  }

  return (
    <main className="auth-page authorize-page">
      <section className="auth-card" aria-labelledby="authorize-heading">
        <span className="brand">
          <BrandMark />
          <span>DavDeploy</span>
        </span>
        {sent ? (
          <>
            <h1 id="authorize-heading">Return to {app?.client_name}.</h1>
            <p>You can close this tab.</p>
          </>
        ) : (
          <>
            <h1 id="authorize-heading">
              {app ? `Let ${app.client_name} use DavDeploy?` : 'An app wants to use DavDeploy'}
            </h1>
            <AsyncRegion
              loading={details.loading}
              error={details.error}
              onRetry={details.reload}
              label="this request"
            >
              {app ? (
                <>
                  <p>
                    It will act as you in <strong>{workspace}</strong>.
                  </p>
                  <dl className="authorize-facts">
                    <dt>Who is asking</dt>
                    <dd>
                      {app.first_party
                        ? 'DavDeploy’s own command-line tool'
                        : (app.client_host ?? 'Not verified. The app chose this name itself.')}
                    </dd>
                    <dt>Returns to</dt>
                    <dd>
                      {app.returns_to_this_computer ? 'An app on this computer' : app.returns_to}
                    </dd>
                  </dl>
                  <div className="notice notice-warning" role="note">
                    Continue only if you started this yourself, just now.
                  </div>
                  <fieldset className="authorize-scopes" disabled={busy !== null}>
                    <legend>It can</legend>
                    {app.scopes.map((scope) => (
                      <label key={scope.name}>
                        <input
                          type="checkbox"
                          checked={ticked(scope)}
                          disabled={scope.required}
                          onChange={(event) =>
                            setChosen((value) => ({ ...value, [scope.name]: event.target.checked }))
                          }
                        />
                        <span>{scope.text}</span>
                      </label>
                    ))}
                  </fieldset>
                  <p className="muted">
                    {app.first_party
                      ? 'It cannot manage members, billing or connected apps.'
                      : 'It can never approve a plan, see a secret’s value or remove an AWS account.'}{' '}
                    Access ends after {app.days} days, or when you disconnect it under Agents and
                    CLI.
                  </p>
                  {error ? (
                    <div className="notice notice-error" role="alert">
                      {error}
                    </div>
                  ) : null}
                  <div className="authorize-actions">
                    <ActionButton
                      className="button button-primary"
                      type="button"
                      busy={busy === 'allow'}
                      disabled={busy !== null}
                      onClick={() => void decide(true)}
                    >
                      Allow
                    </ActionButton>
                    <ActionButton
                      className="button button-secondary"
                      type="button"
                      busy={busy === 'deny'}
                      disabled={busy !== null}
                      onClick={() => void decide(false)}
                    >
                      Don’t allow
                    </ActionButton>
                  </div>
                </>
              ) : null}
            </AsyncRegion>
          </>
        )}
      </section>
    </main>
  );
}
