import { useState, type FormEvent } from 'react';
import { ActionButton } from '../components/Progress';
import type { useAuth } from '../auth/AuthContext';
import type { AppSettings } from '../api/contracts';
import { AsyncRegion } from '../components/AsyncRegion';
import { RoleUpdateInstructions } from '../components/RoleUpdate';
import { useAsync } from '../hooks/useAsync';
import { NAME, parseVariables } from '../utils/appSettings';

type Api = ReturnType<typeof useAuth>['api'];

const HEALTH_PATH = /^\/[A-Za-z0-9._~/-]{0,127}$/;

function roleUpdateNeeded(message: string): boolean {
  return message.startsWith('role_update_required');
}

/**
 * The project's environment variables and secrets. A secret's value goes from this
 * form to Secrets Manager in the customer's own AWS account; DavDeploy keeps only its
 * reference, and the next plan rolls every change out.
 */
export function AppSettingsPanel({
  projectId,
  api,
  isAdmin,
}: {
  projectId: string;
  api: Api;
  isAdmin: boolean;
}) {
  const base = `/api/v1/projects/${encodeURIComponent(projectId)}/app-settings`;
  const state = useAsync((signal) => api.request<AppSettings>(base, { signal }), [api, base]);
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState('');
  const [secretName, setSecretName] = useState('');
  const [secretValue, setSecretValue] = useState('');
  const [healthPath, setHealthPath] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const detail = state.data && Array.isArray(state.data.secrets) ? state.data : null;

  function startEditing() {
    setText(
      Object.entries(detail?.variables ?? {})
        .map(([name, value]) => `${name}=${value}`)
        .join('\n'),
    );
    setError('');
    setEditing(true);
  }

  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setError('');
    try {
      await action();
      state.reload();
      return true;
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The setting could not be saved.');
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function saveVariables(event: FormEvent) {
    event.preventDefault();
    const parsed = parseVariables(text);
    if (parsed.error) {
      setError(parsed.error);
      return;
    }
    if (
      await run(() =>
        api.request(`${base}/variables`, { method: 'PUT', body: { variables: parsed.variables } }),
      )
    ) {
      setEditing(false);
    }
  }

  async function saveSecret(event: FormEvent) {
    event.preventDefault();
    const name = secretName.trim();
    if (!NAME.test(name)) {
      setError('A secret name uses capitals, digits and underscores, like STRIPE_API_KEY.');
      return;
    }
    if (!secretValue) {
      setError('Enter the secret’s value.');
      return;
    }
    const saved = await run(() =>
      api.request(`${base}/secrets/${encodeURIComponent(name)}`, {
        method: 'PUT',
        body: { value: secretValue },
      }),
    );
    // The value is never kept in the page once it has been sent.
    setSecretValue('');
    if (saved) setSecretName('');
  }

  async function saveHealthPath(event: FormEvent) {
    event.preventDefault();
    const path = (healthPath ?? '').trim();
    if (path && !HEALTH_PATH.test(path)) {
      setError(
        'A health check path starts with / and uses letters, digits and ._~-/ only, like /home.',
      );
      return;
    }
    if (
      await run(() =>
        api.request(`${base}/health-path`, { method: 'PUT', body: { health_path: path || null } }),
      )
    ) {
      setHealthPath(null);
    }
  }

  async function removeSecret(name: string) {
    await run(() =>
      api.request(`${base}/secrets/${encodeURIComponent(name)}`, { method: 'DELETE' }),
    );
  }

  // Settings are optional: if they cannot be read, the plan page shows nothing in their place.
  if (state.error) return null;

  const variables = Object.entries(detail?.variables ?? {});
  return (
    <section className="panel app-settings-panel" aria-labelledby="app-settings-title">
      <div className="section-heading">
        <div>
          <p className="eyebrow">Settings</p>
          <h2 id="app-settings-title">Environment variables and secrets</h2>
        </div>
        {isAdmin && detail && !editing ? (
          <button className="button button-secondary" type="button" onClick={startEditing}>
            Edit variables
          </button>
        ) : null}
      </div>
      <AsyncRegion
        loading={state.loading}
        error={state.error}
        onRetry={state.reload}
        label="settings"
      >
        {detail ? (
          <>
            <p className="muted">
              Changes reach your service with the next plan and deploy. Secret values go straight to
              Secrets Manager in your AWS account; DavDeploy never stores them.
            </p>
            {editing ? (
              <form className="spend-limit-form" onSubmit={(event) => void saveVariables(event)}>
                <label>
                  Variables, one NAME=value per line (not for secrets)
                  <textarea
                    rows={6}
                    value={text}
                    onChange={(event) => setText(event.target.value)}
                    spellCheck={false}
                  />
                </label>
                <div className="spend-limit-actions">
                  <ActionButton className="button button-primary" type="submit" busy={busy}>
                    Save variables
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
            ) : variables.length ? (
              <dl className="app-settings-list">
                {variables.map(([name, value]) => (
                  <div key={name}>
                    <dt>
                      <code>{name}</code>
                    </dt>
                    <dd>
                      <code>{value}</code>
                    </dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p>No variables yet.</p>
            )}
            <h3>Secrets</h3>
            {detail.secrets.length ? (
              <ul className="app-settings-secrets">
                {detail.secrets.map((secret) => (
                  <li key={secret.name}>
                    <code>{secret.name}</code>{' '}
                    <span className="muted">stored in Secrets Manager ({secret.region})</span>
                    {isAdmin ? (
                      <ActionButton
                        className="button button-quiet"
                        type="button"
                        onClick={() => void removeSecret(secret.name)}
                        busy={busy}
                      >
                        Delete {secret.name}
                      </ActionButton>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : (
              <p>No secrets yet.</p>
            )}
            {isAdmin ? (
              <form className="spend-limit-form" onSubmit={(event) => void saveSecret(event)}>
                <label>
                  Secret name
                  <input
                    type="text"
                    value={secretName}
                    onChange={(event) => setSecretName(event.target.value.toUpperCase())}
                    placeholder="STRIPE_API_KEY"
                    autoComplete="off"
                  />
                </label>
                <label>
                  Secret value
                  <input
                    type="password"
                    value={secretValue}
                    onChange={(event) => setSecretValue(event.target.value)}
                    autoComplete="new-password"
                  />
                </label>
                <div className="spend-limit-actions">
                  <ActionButton className="button button-primary" type="submit" busy={busy}>
                    Save secret
                  </ActionButton>
                </div>
              </form>
            ) : null}
            <h3>Health check</h3>
            <p>
              DavDeploy checks your service at{' '}
              <code>{detail.health_path ?? '/healthz (or your image’s label)'}</code>. Choose a path
              your app answers with a success, like <code>/home</code>.
            </p>
            {isAdmin ? (
              <form className="spend-limit-form" onSubmit={(event) => void saveHealthPath(event)}>
                <label>
                  Health check path
                  <input
                    type="text"
                    value={healthPath ?? detail.health_path ?? ''}
                    onChange={(event) => setHealthPath(event.target.value)}
                    placeholder="/healthz"
                    autoComplete="off"
                    spellCheck={false}
                  />
                </label>
                <div className="spend-limit-actions">
                  <ActionButton className="button button-primary" type="submit" busy={busy}>
                    Save health check path
                  </ActionButton>
                </div>
              </form>
            ) : null}
            {error ? (
              <div className="notice notice-error" role="alert">
                {roleUpdateNeeded(error)
                  ? 'Your DavDeploy stack in AWS needs its latest update before it can store secrets. It is one stack update.'
                  : error}
              </div>
            ) : null}
            {error && roleUpdateNeeded(error) && detail.role_update ? (
              <RoleUpdateInstructions update={detail.role_update} />
            ) : null}
          </>
        ) : null}
      </AsyncRegion>
    </section>
  );
}
