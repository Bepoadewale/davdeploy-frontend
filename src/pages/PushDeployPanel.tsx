import { useState } from 'react';
import { ActionButton, ProgressBar } from '../components/Progress';
import type { useAuth } from '../auth/AuthContext';
import type { PushDeploySetting } from '../api/contracts';
import { AsyncRegion } from '../components/AsyncRegion';
import { useAsync } from '../hooks/useAsync';
import { useOwnProgress } from '../hooks/useProgress';

type Api = ReturnType<typeof useAuth>['api'];

// What each push's state means for the customer.
const STATE_TEXT: Record<string, string> = {
  RECEIVED: 'Received',
  PACKAGING: 'Packaging the commit',
  PLANNING: 'Planning',
  APPLYING: 'Deploying',
  AWAITING_APPROVAL: 'Waiting for approval',
  APPLIED: 'Deployed',
  FAILED: 'Failed',
  SUPERSEDED: 'Replaced by a later push',
};

/**
 * Deploy on push: a GitHub webhook packages and plans each push to the deployed
 * branch. Auto apply is an administrator's standing approval of plans that only
 * replace the image or settings; every other plan waits for approval.
 */
export function PushDeployPanel({
  projectId,
  api,
  isAdmin,
}: {
  projectId: string;
  api: Api;
  isAdmin: boolean;
}) {
  const path = `/api/v1/projects/${encodeURIComponent(projectId)}/push-deploy`;
  const state = useAsync((signal) => api.request<PushDeploySetting>(path, { signal }), [api, path]);
  const [secret, setSecret] = useState('');
  const [busy, setBusy] = useState(false);
  const approval = useOwnProgress(busy);
  const [error, setError] = useState('');
  const detail = state.data && Array.isArray(state.data.pushes) ? state.data : null;

  async function change(method: 'PUT' | 'DELETE', body?: object) {
    setBusy(true);
    setError('');
    try {
      const result = await api.request<PushDeploySetting>(path, { method, body });
      // Keep a just-issued secret on screen until it is replaced or the setting is removed.
      if (method === 'DELETE') setSecret('');
      else if (result?.secret) setSecret(result.secret);
      state.reload();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Deploy on push could not be changed.');
    } finally {
      setBusy(false);
    }
  }

  // Optional, like the spend limit: if it cannot be read, the plan page shows nothing here.
  if (state.error) return null;

  return (
    <section className="panel push-deploy-panel" aria-labelledby="push-deploy-title">
      <div className="section-heading">
        <div>
          <p className="eyebrow">Deploy on push</p>
          <h2 id="push-deploy-title">
            {detail?.enabled ? `On for ${detail.repository ?? 'this repository'}` : 'Off'}
          </h2>
        </div>
      </div>
      <AsyncRegion
        loading={state.loading}
        error={state.error}
        onRetry={state.reload}
        label="deploy on push"
      >
        {detail ? (
          <>
            {!detail.repository ? (
              <p className="muted">Deploy on push needs a project from a GitHub repository.</p>
            ) : detail.enabled ? (
              <>
                <p>
                  {detail.auto_apply
                    ? 'A push that only changes the image or settings deploys under the standing approval. Any other change waits for approval.'
                    : 'Each push is packaged and planned, then waits for approval.'}
                </p>
                <dl className="push-deploy-webhook">
                  <div>
                    <dt>Payload URL</dt>
                    <dd>
                      <code>{detail.payload_url}</code>
                    </dd>
                  </div>
                  <div>
                    <dt>Content type</dt>
                    <dd>
                      <code>{detail.content_type}</code>
                    </dd>
                  </div>
                </dl>
              </>
            ) : (
              <p className="muted">
                Packages, plans and, with your standing approval, deploys each push to the deployed
                branch.
              </p>
            )}
            {secret ? (
              <div className="notice" role="status">
                <p>
                  In GitHub, open the repository’s Settings, then Webhooks, and add a webhook with
                  the payload URL above, content type <code>application/json</code>, the push event
                  only, and this secret. It is shown once.
                </p>
                <code className="push-deploy-secret">{secret}</code>
              </div>
            ) : null}
            {isAdmin && detail.repository ? (
              <div className="spend-limit-actions">
                <label>
                  <input
                    type="checkbox"
                    checked={detail.auto_apply}
                    disabled={busy || !detail.enabled}
                    onChange={(event) => {
                      approval.mark();
                      void change('PUT', { auto_apply: event.target.checked });
                    }}
                  />{' '}
                  Deploy image and settings changes without asking (my standing approval)
                </label>
                {approval.progress ? (
                  <ProgressBar label="Saving…" progress={approval.progress} />
                ) : null}
                {detail.enabled ? (
                  <>
                    <ActionButton
                      className="button button-secondary"
                      type="button"
                      busy={busy}
                      onClick={() =>
                        void change('PUT', { auto_apply: detail.auto_apply, rotate_secret: true })
                      }
                    >
                      New webhook secret
                    </ActionButton>
                    <ActionButton
                      className="button button-quiet"
                      type="button"
                      busy={busy}
                      onClick={() => void change('DELETE')}
                    >
                      Turn off
                    </ActionButton>
                  </>
                ) : (
                  <ActionButton
                    className="button button-primary"
                    type="button"
                    busy={busy}
                    onClick={() => void change('PUT', { auto_apply: false })}
                  >
                    Turn on
                  </ActionButton>
                )}
              </div>
            ) : null}
            {detail.pushes.length ? (
              <ul className="push-deploy-pushes">
                {detail.pushes.map((push) => (
                  <li key={push.id}>
                    <code>{push.commit.slice(0, 7)}</code> {STATE_TEXT[push.state] ?? push.state}
                    {push.detail ? <span className="muted"> · {push.detail}</span> : null}
                  </li>
                ))}
              </ul>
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
