import type { useAuth } from '../auth/AuthContext';
import { ActionButton } from '../components/Progress';
import { AsyncRegion } from '../components/AsyncRegion';
import { useAsync } from '../hooks/useAsync';

type Api = ReturnType<typeof useAuth>['api'];

export interface CustomDomainRecord {
  name: string;
  type: string;
  value: string;
  purpose: string;
  published: boolean;
}

export interface CustomDomainStatus {
  hostname: string | null;
  stage:
    | 'NONE'
    | 'DEPLOY_TO_REQUEST_CERTIFICATE'
    | 'AWAITING_DNS'
    | 'READY_TO_ATTACH'
    | 'ATTACHING'
    | 'ATTACHED';
  certificate_status?: string | null;
  records: CustomDomainRecord[];
}

// What each stage means for the customer, and what they do next.
const STAGE_TEXT: Record<CustomDomainStatus['stage'], string> = {
  NONE: 'This plan has no custom domain.',
  DEPLOY_TO_REQUEST_CERTIFICATE:
    'Deploy this plan to request the certificate. DavDeploy then shows the DNS records to add.',
  AWAITING_DNS:
    'Add these records at your DNS provider. DavDeploy checks public DNS each time you open or refresh this panel.',
  READY_TO_ATTACH:
    'The validation record resolves. Deploy again: the next plan waits for AWS to issue the certificate and serves it at your hostname.',
  ATTACHING:
    'The deployment names your hostname, but it does not serve HTTPS with its certificate yet. If the last deploy failed, plan and deploy again; otherwise check again in a few minutes.',
  ATTACHED: 'Served at your hostname.',
};

/**
 * The service's own hostname: where it stands and the records to add,
 * each checked in public DNS by the control plane. DavDeploy never edits DNS.
 */
export function CustomDomainPanel({ revisionId, api }: { revisionId: string; api: Api }) {
  const state = useAsync(
    (signal) =>
      api.request<CustomDomainStatus>(
        `/api/v1/customer-plan-revisions/${encodeURIComponent(revisionId)}/custom-domain`,
        { signal },
      ),
    [api, revisionId],
  );
  const status = state.data;
  return (
    <section className="panel custom-domain-panel" aria-labelledby="custom-domain-title">
      <div className="section-heading">
        <div>
          <p className="eyebrow">Custom domain</p>
          <h2 id="custom-domain-title">{status?.hostname ?? 'Your hostname'}</h2>
        </div>
        <ActionButton className="button" type="button" onClick={state.reload} busy={state.loading}>
          Check DNS again
        </ActionButton>
      </div>
      <AsyncRegion
        loading={state.loading}
        error={state.error}
        onRetry={state.reload}
        label="custom domain"
      >
        {status ? (
          <>
            <p>{STAGE_TEXT[status.stage]}</p>
            {status.stage === 'ATTACHED' && status.hostname ? (
              <p>
                <a href={`https://${status.hostname}/`} target="_blank" rel="noreferrer">
                  https://{status.hostname}/
                </a>
              </p>
            ) : null}
            {status.records.length ? (
              <ul className="custom-domain-records">
                {status.records.map((record) => (
                  <li key={`${record.type}:${record.name}`}>
                    <p>
                      <strong>{record.type}</strong> <code>{record.name}</code> →{' '}
                      <code>{record.value}</code>
                    </p>
                    <p className="muted">{record.purpose}</p>
                    <p>
                      {record.published ? 'Found in public DNS' : 'Not found in public DNS yet'}
                    </p>
                  </li>
                ))}
              </ul>
            ) : null}
          </>
        ) : null}
      </AsyncRegion>
    </section>
  );
}
