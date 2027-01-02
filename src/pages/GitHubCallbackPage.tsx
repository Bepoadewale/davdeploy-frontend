import { useEffect, useRef, useState } from 'react';
import { WaitProgress } from '../components/Progress';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import type { GitHubConnectLinks } from '../api/contracts';
import { ProductVisual } from '../components/ProductVisual';

// GitHub returns here after the DavDeploy app is installed or authorized. With a code and the
// signed state this workspace issued, the API binds the installations the GitHub user can
// reach. Without them (a plain install redirect), the browser is sent through authorization,
// which returns straight here with both.
export default function GitHubCallbackPage() {
  const { api } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);
  const code = params.get('code');
  const state = params.get('state');

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const run = async () => {
      try {
        if (code && state) {
          await api.request('/api/v1/github/connect', {
            method: 'POST',
            body: { code, state },
            retrySafe: false,
          });
          navigate('/connections?github=connected', { replace: true });
          return;
        }
        const links = await api.request<GitHubConnectLinks>('/api/v1/github/connect');
        if (!links.authorize_url) {
          setError('GitHub connection is not available yet. Contact support@davdeploy.tech.');
          return;
        }
        window.location.assign(links.authorize_url);
      } catch (caught) {
        setError(
          caught instanceof Error ? caught.message : 'GitHub connection could not be completed.',
        );
      }
    };
    void run();
  }, [api, code, navigate, state]);

  return (
    <main className="auth-page">
      <section className="auth-card">
        <ProductVisual kind="connections" compact />
        <p className="eyebrow">GitHub</p>
        <h1>{error ? 'GitHub could not be connected.' : 'Connecting GitHub…'}</h1>
        {error ? (
          <p role="alert">{error}</p>
        ) : (
          <WaitProgress
            active
            label="Checking which repositories your GitHub account can reach…"
            halfLife={4}
          />
        )}
        {error ? (
          <a className="button button-secondary" href="/connections">
            Back to connections
          </a>
        ) : null}
      </section>
    </main>
  );
}
