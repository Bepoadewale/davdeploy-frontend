import { useCallback, useEffect, useState } from 'react';
import { ActionButton, WaitProgress } from '../components/Progress';
import { Link } from 'react-router-dom';
import BrandMark from '../components/BrandMark';
import PublicFooter from '../components/PublicFooter';
import { usePublicMetadata } from '../hooks/usePublicMetadata';

// The API's health endpoint is public and allows this site's origin. The check runs in the
// visitor's browser, so it reflects what a customer can reach right now; Route 53 health
// checkers in three regions also watch the site and the API and alert the operator.
export const STATUS_API_URL = `${(import.meta.env.VITE_API_BASE_URL?.trim() || 'https://api.davdeploy.tech').replace(/\/+$/, '')}/healthz`;

type Check = 'checking' | 'operational' | 'unavailable';

const LABEL: Record<Check, string> = {
  checking: 'Checking…',
  operational: 'Operational',
  unavailable: 'Not reachable',
};

export default function StatusPage() {
  usePublicMetadata({
    title: 'Status | DavDeploy',
    description: 'Current availability of the DavDeploy website and API.',
    path: '/status',
  });
  const [api, setApi] = useState<Check>('checking');
  const [checkedAt, setCheckedAt] = useState<Date | null>(null);

  const check = useCallback(async () => {
    setApi('checking');
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 10_000);
    try {
      const response = await fetch(STATUS_API_URL, {
        signal: controller.signal,
        cache: 'no-store',
      });
      const body = (await response.json().catch(() => ({}))) as { status?: string };
      setApi(response.ok && body.status === 'ok' ? 'operational' : 'unavailable');
    } catch {
      setApi('unavailable');
    } finally {
      window.clearTimeout(timer);
      setCheckedAt(new Date());
    }
  }, []);

  useEffect(() => {
    void check();
  }, [check]);

  const components: [string, string, Check][] = [
    ['Website', 'davdeploy.tech', 'operational'],
    ['API and deployments', 'api.davdeploy.tech', api],
  ];

  return (
    <main className="ac3-page ac3-editorial-page">
      <header className="ac3-header">
        <Link className="ac3-brand" to="/" aria-label="DavDeploy home">
          <BrandMark />
          <span>DavDeploy</span>
        </Link>
        <Link className="ac3-header-action" to="/">
          Home
        </Link>
      </header>
      <article
        className="ac3-editorial ac3-about ac3-customer-info"
        aria-labelledby="status-heading"
      >
        <p className="ac3-eyebrow">Service status</p>
        <h1 id="status-heading">
          {api === 'unavailable'
            ? 'Some services are not reachable'
            : api === 'operational'
              ? 'All systems operational'
              : 'Checking service status…'}
        </h1>
        <WaitProgress active={api === 'checking'} label="Checking the API…" hint={null} />
        <section aria-labelledby="status-components">
          <h2 id="status-components">Services</h2>
          <ul className="status-list">
            {components.map(([name, host, state]) => (
              <li key={name} data-state={state}>
                <div>
                  <b>{name}</b> <small>{host}</small>
                </div>{' '}
                <span>{LABEL[state]}</span>
              </li>
            ))}
          </ul>
          <div className="status-check">
            <p>
              {checkedAt ? `Checked from your browser at ${checkedAt.toLocaleTimeString()}.` : null}
            </p>
            <ActionButton
              type="button"
              busy={api === 'checking'}
              className="ac3-button ac3-button-secondary"
              onClick={() => void check()}
            >
              Check again
            </ActionButton>
          </div>
        </section>
        <section aria-labelledby="status-monitoring">
          <h2 id="status-monitoring">Monitoring</h2>
          <p>
            Both are checked every 30 seconds from three AWS regions, and the on-call operator is
            alerted after three failed checks in a row. Resources already deployed to your own AWS
            account keep running if DavDeploy is unavailable.
          </p>
        </section>
        <p className="ac3-customer-info-contact">
          Seeing a problem? <a href="mailto:support@davdeploy.tech">support@davdeploy.tech</a>
        </p>
      </article>
      <PublicFooter />
    </main>
  );
}
