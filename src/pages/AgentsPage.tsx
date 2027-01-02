import { useState, type FormEvent } from 'react';
import { useAuth } from '../auth/AuthContext';
import { AsyncRegion } from '../components/AsyncRegion';
import { ActionButton } from '../components/Progress';
import { useAsync } from '../hooks/useAsync';
import { serverDate } from '../utils/serverTime';

interface ConnectedApp {
  id: string;
  name: string;
  host: string | null;
  scopes: { name: string; text: string }[];
  choices?: { name: string; text: string; required: boolean }[];
  connected_at: string | null;
  last_used_at: string | null;
  expires_at: string;
}

const MCP_URL = 'https://api.davdeploy.tech/mcp';
export const CLI_PACKAGE =
  'https://github.com/Bepoadewale/davdeploy/releases/download/cli-v1.0.1/davdeploy_cli-1.0.1-py3-none-any.whl';

const APPS: { name: string; steps: string; code?: string }[] = [
  {
    name: 'Claude Code',
    steps: 'Run this, then type /mcp in Claude Code, choose davdeploy and sign in.',
    code: `claude mcp add --transport http davdeploy ${MCP_URL}`,
  },
  {
    name: 'Claude on the web, desktop or phone',
    steps: 'In Settings, open Connectors, add a custom connector and paste this address.',
    code: MCP_URL,
  },
  {
    name: 'Codex',
    steps: 'Run both lines. The second opens the sign-in page.',
    code: `codex mcp add davdeploy --url ${MCP_URL}\ncodex mcp login davdeploy`,
  },
  {
    name: 'Cursor',
    steps: 'Add this to ~/.cursor/mcp.json, then connect davdeploy in Cursor’s MCP settings.',
    code: JSON.stringify({ mcpServers: { davdeploy: { url: MCP_URL } } }, null, 2),
  },
  {
    name: 'VS Code',
    steps: 'Add this to .vscode/mcp.json, then start the server from that file.',
    code: JSON.stringify({ servers: { davdeploy: { type: 'http', url: MCP_URL } } }, null, 2),
  },
  {
    name: 'Another AI app',
    steps: 'If it supports remote MCP servers with sign-in, give it this address.',
    code: MCP_URL,
  },
];

function CodeBlock({ code, name }: { code: string; name: string }) {
  const [copied, setCopied] = useState<'yes' | 'no' | null>(null);
  return (
    <div className="agent-code">
      <pre tabIndex={0} aria-label={`${name} setup`}>
        <code>{code}</code>
      </pre>
      <button
        className="button button-quiet"
        type="button"
        aria-label={`Copy ${name} setup`}
        onClick={() => {
          void navigator.clipboard.writeText(code).then(
            () => setCopied('yes'),
            () => setCopied('no'),
          );
        }}
      >
        {copied === 'yes' ? 'Copied' : 'Copy'}
      </button>
      {copied === 'no' ? <span role="alert">Select the text and copy it.</span> : null}
    </div>
  );
}

const DEPLOY = 'davdeploy:deploy';

function PermissionForm({
  app,
  busy,
  onSave,
  onCancel,
}: {
  app: ConnectedApp;
  busy: boolean;
  onSave: (scopes: string[]) => void;
  onCancel: () => void;
}) {
  const current = app.scopes.map((scope) => scope.name);
  const [chosen, setChosen] = useState(current);
  const unchanged =
    chosen.length === current.length && chosen.every((scope) => current.includes(scope));
  return (
    <form
      className="permission-form"
      onSubmit={(event: FormEvent) => {
        event.preventDefault();
        onSave(chosen);
      }}
    >
      <fieldset className="authorize-scopes" disabled={busy}>
        <legend>{app.name} can</legend>
        {app.choices?.map((choice) => (
          <label key={choice.name}>
            <input
              type="checkbox"
              checked={choice.required || chosen.includes(choice.name)}
              disabled={choice.required}
              onChange={(event) =>
                setChosen(
                  event.target.checked
                    ? [...chosen, choice.name]
                    : chosen.filter((scope) => scope !== choice.name),
                )
              }
            />
            <span>{choice.text}</span>
          </label>
        ))}
      </fieldset>
      {chosen.includes(DEPLOY) && !current.includes(DEPLOY) ? (
        <div className="notice" role="alert">
          {app.name} could then change or delete real resources in your AWS account, and add to your
          AWS bill, without asking you again. It can use only plans a person has approved.
        </div>
      ) : null}
      <div className="authorize-actions">
        <ActionButton
          className="button button-primary"
          type="submit"
          busy={busy}
          disabled={busy || unchanged}
        >
          Save permissions
        </ActionButton>
        <button
          className="button button-secondary"
          type="button"
          disabled={busy}
          onClick={onCancel}
        >
          Cancel
        </button>
      </div>
    </form>
  );
}

const day = (value: string) => serverDate(value).toLocaleDateString();

function ConnectedApps() {
  const { api } = useAuth();
  const apps = useAsync(
    (signal) => api.request<ConnectedApp[]>('/api/v1/agent-access/connections', { signal }),
    [api],
  );
  const [busy, setBusy] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function disconnect(app: ConnectedApp) {
    setBusy(app.id);
    setMessage(null);
    setError(null);
    try {
      await api.request(`/api/v1/agent-access/connections/${encodeURIComponent(app.id)}`, {
        method: 'DELETE',
        retrySafe: false,
      });
      setMessage(`${app.name} is disconnected. It can no longer use DavDeploy.`);
      apps.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The app could not be disconnected.');
    } finally {
      setBusy(null);
    }
  }

  async function changePermissions(app: ConnectedApp, scopes: string[]) {
    setBusy(app.id);
    setMessage(null);
    setError(null);
    try {
      await api.request(`/api/v1/agent-access/connections/${encodeURIComponent(app.id)}`, {
        method: 'PUT',
        body: { scopes },
      });
      setMessage(`${app.name}’s permissions are changed, starting with its next request.`);
      setEditing(null);
      apps.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The permissions could not be changed.');
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="panel" aria-labelledby="connected-apps-heading">
      <h2 id="connected-apps-heading">Connected to you</h2>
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
        loading={apps.loading}
        error={apps.error}
        onRetry={apps.reload}
        label="connected apps"
      >
        {apps.data?.length ? (
          <ul className="connected-apps">
            {apps.data.map((app) => (
              <li key={app.id}>
                <div>
                  <strong>{app.name}</strong>
                  <span className="muted">
                    {app.host ?? 'Name not verified'}
                    {app.connected_at ? ` · connected ${day(app.connected_at)}` : ''}
                    {app.last_used_at ? ` · last used ${day(app.last_used_at)}` : ' · not used yet'}
                    {` · ends ${day(app.expires_at)}`}
                  </span>
                  <span className="muted">{app.scopes.map((scope) => scope.text).join('. ')}.</span>
                </div>
                <div className="connected-app-actions">
                  {app.choices?.length && editing !== app.id ? (
                    <button
                      className="button button-secondary"
                      type="button"
                      disabled={busy !== null}
                      aria-label={`Change permissions for ${app.name}`}
                      onClick={() => setEditing(app.id)}
                    >
                      Change permissions
                    </button>
                  ) : null}
                  <ActionButton
                    className="button button-secondary"
                    type="button"
                    busy={busy === app.id && editing !== app.id}
                    disabled={busy !== null}
                    aria-label={`Disconnect ${app.name}`}
                    onClick={() => void disconnect(app)}
                  >
                    Disconnect
                  </ActionButton>
                </div>
                {editing === app.id ? (
                  <PermissionForm
                    app={app}
                    busy={busy === app.id}
                    onSave={(scopes) => void changePermissions(app, scopes)}
                    onCancel={() => setEditing(null)}
                  />
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">Nothing is connected yet.</p>
        )}
      </AsyncRegion>
    </section>
  );
}

export default function AgentsPage() {
  return (
    <div className="page agents-page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">Agents and CLI</p>
          <h1>Use DavDeploy from your AI app or terminal.</h1>
          <p>You sign in here and choose what each one may do. People approve every plan.</p>
        </div>
      </div>
      <ConnectedApps />
      <section className="panel" aria-labelledby="agent-setup-heading">
        <h2 id="agent-setup-heading">Connect an AI app</h2>
        <p>
          It can read your projects and create plans. Deploying a plan you approved is a separate
          choice, off unless you tick it. You can change it later with Change permissions above, and
          an agent can never change it itself.
        </p>
        {APPS.map((app) => (
          <details key={app.name} className="agent-app">
            <summary>{app.name}</summary>
            <p>{app.steps}</p>
            {app.code ? <CodeBlock code={app.code} name={app.name} /> : null}
          </details>
        ))}
        <p className="muted">
          Then ask it something like “List my DavDeploy projects.” After a quiet spell the first
          answer can take about 30 seconds.
        </p>
      </section>
      <section className="panel" aria-labelledby="cli-setup-heading">
        <h2 id="cli-setup-heading">Install the command line</h2>
        <p>
          For Mac, Windows and Linux. It needs{' '}
          <a href="https://docs.astral.sh/uv/" target="_blank" rel="noreferrer">
            uv
          </a>
          .
        </p>
        <CodeBlock name="CLI install" code={`uv tool install ${CLI_PACKAGE}`} />
        <p>Sign in. Your browser opens, and you approve the command line there.</p>
        <CodeBlock name="CLI sign-in" code="davdeploy auth login" />
        <p>List your projects. Most commands need a project’s id.</p>
        <CodeBlock name="CLI projects" code="davdeploy projects" />
        <p>See every command.</p>
        <CodeBlock name="CLI help" code="davdeploy --help" />
        <p className="muted">
          The command line can approve plans as you, so an AI agent that runs commands on your
          computer could too. Give agents the MCP address above instead.
        </p>
      </section>
    </div>
  );
}
