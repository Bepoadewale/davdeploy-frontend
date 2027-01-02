import { useState, type FormEvent } from 'react';
import { ActionButton } from '../components/Progress';
import { useNavigate } from 'react-router-dom';
import type { CustomerPlanRevision } from '../api/contracts';
import type { useAuth } from '../auth/AuthContext';

type Api = ReturnType<typeof useAuth>['api'];

export const STATIC_SITE_PROFILE = 'aws-s3-cloudfront-static';
export const SERVERLESS_API_PROFILE = 'aws-lambda-api';
// Services DavDeploy serves through CloudFront, so they can take a custom domain.
const CUSTOM_DOMAIN_PROFILES = new Set([
  STATIC_SITE_PROFILE,
  'aws-ec2-managed',
  'aws-gpu-inference',
  'aws-eks-governed',
]);
// The Amazon Bedrock models DavDeploy grants without an access request (US inference profiles).
const MODEL_CHOICES: { id: string; label: string }[] = [
  { id: 'us.amazon.nova-micro-v1:0', label: 'Amazon Nova Micro (text, lowest cost)' },
  { id: 'us.amazon.nova-lite-v1:0', label: 'Amazon Nova Lite' },
  { id: 'us.amazon.nova-2-lite-v1:0', label: 'Amazon Nova 2 Lite' },
  { id: 'us.amazon.nova-pro-v1:0', label: 'Amazon Nova Pro' },
];
// Lower-case labels of letters, digits and inner hyphens, with at least one dot.
const HOSTNAME = /^(?=.{4,253}$)(?:(?!-)[a-z0-9-]{1,63}(?<!-)\.)+[a-z]{2,63}$/;

function workloadSpec(review: CustomerPlanRevision): Record<string, unknown> {
  const analysis = review.content.application_analysis;
  const spec =
    analysis && typeof analysis === 'object'
      ? (analysis as Record<string, unknown>).workload_spec
      : undefined;
  return spec && typeof spec === 'object' ? (spec as Record<string, unknown>) : {};
}

/**
 * Change the requirements of a draft, rejected or approved plan. The backend
 * re-derives the plan content into a new draft revision; nothing is deployed.
 */
export function ConstraintRevision({ review, api }: { review: CustomerPlanRevision; api: Api }) {
  const navigate = useNavigate();
  const spec = workloadSpec(review);
  const [budget, setBudget] = useState(
    typeof spec.monthly_budget_usd === 'number' ? String(spec.monthly_budget_usd) : '',
  );
  const [availability, setAvailability] = useState(
    spec.availability_target === '99.99%' ? '99.99%' : '99.9%',
  );
  const [classification, setClassification] = useState(
    typeof spec.data_classification === 'string' ? spec.data_classification : 'restricted',
  );
  const [publicAccess, setPublicAccess] = useState(spec.requires_private_connectivity === false);
  const domainable = CUSTOM_DOMAIN_PROFILES.has(review.content.summary.selected_profile ?? '');
  const currentDomain =
    typeof review.content.target?.custom_domain === 'string'
      ? review.content.target.custom_domain
      : '';
  const [customDomain, setCustomDomain] = useState(currentDomain);
  const serverlessApi = review.content.summary.selected_profile === SERVERLESS_API_PROFILE;
  const currentModel =
    typeof review.content.target?.model_access === 'string'
      ? review.content.target.model_access
      : '';
  const [model, setModel] = useState(currentModel);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const monthly = Number(budget);
    if (!Number.isInteger(monthly) || monthly < 1) {
      setError('Enter a whole-dollar monthly budget of at least $1.');
      return;
    }
    const hostname = customDomain.trim().toLowerCase();
    if (domainable && hostname && !HOSTNAME.test(hostname)) {
      setError('Enter a hostname such as www.example.com, without https:// or a path.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const revision = await api.request<CustomerPlanRevision>(
        `/api/v1/customer-plans/${encodeURIComponent(review.plan_id)}/constraint-revisions`,
        {
          method: 'POST',
          body: {
            monthly_budget_usd: monthly,
            availability_target: availability,
            data_classification: classification,
            public_access: publicAccess,
            // Sent only when it changes; an empty value removes the domain.
            ...(domainable && hostname !== currentDomain ? { custom_domain: hostname } : {}),
            // Likewise; "" removes model access.
            ...(serverlessApi && model !== currentModel ? { model_access: model } : {}),
          },
          retrySafe: false,
        },
      );
      navigate(`/plans/${encodeURIComponent(revision.id)}`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The revision could not be created.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className="constraint-revision">
      <summary>Change requirements</summary>
      <form className="constraint-revision-form" onSubmit={(event) => void submit(event)}>
        <p className="muted">
          {review.state === 'APPROVED' || review.state === 'SELF_APPROVED'
            ? 'Saving creates a new draft revision of this approved plan. Anything deployed from this plan stays as it is until the new revision is approved, planned and deployed.'
            : 'Saving creates a new draft revision of this plan for review. It does not deploy anything.'}
        </p>
        <label>
          Monthly budget (USD)
          <input
            type="number"
            min={1}
            step={1}
            inputMode="numeric"
            value={budget}
            onChange={(event) => setBudget(event.target.value)}
            required
          />
        </label>
        <label>
          Availability target
          <select value={availability} onChange={(event) => setAvailability(event.target.value)}>
            <option value="99.9%">99.9%</option>
            <option value="99.99%">99.99%</option>
          </select>
        </label>
        <label>
          Data classification
          <select
            value={classification}
            onChange={(event) => setClassification(event.target.value)}
          >
            <option value="public">Public</option>
            <option value="internal">Internal</option>
            <option value="restricted">Restricted</option>
          </select>
        </label>
        <label className="checkbox-label">
          <input
            type="checkbox"
            checked={publicAccess}
            onChange={(event) => setPublicAccess(event.target.checked)}
          />{' '}
          The application must be reachable from the internet
        </label>
        {domainable ? (
          <label>
            Custom domain (optional)
            <input
              type="text"
              inputMode="url"
              autoComplete="off"
              spellCheck={false}
              placeholder="www.example.com"
              value={customDomain}
              onChange={(event) => setCustomDomain(event.target.value)}
            />
            <span className="muted">
              After the next deploy, DavDeploy shows two DNS records to add at your DNS provider. It
              is served at this hostname once they resolve and you deploy again.
            </span>
          </label>
        ) : null}
        {serverlessApi ? (
          <label>
            Amazon Bedrock model (optional)
            <select value={model} onChange={(event) => setModel(event.target.value)}>
              <option value="">No model access</option>
              {MODEL_CHOICES.map((choice) => (
                <option key={choice.id} value={choice.id}>
                  {choice.label}
                </option>
              ))}
            </select>
            <span className="muted">
              The API&apos;s function may invoke only this model, and its code reads the model id
              from BEDROCK_MODEL_ID. Amazon Bedrock bills model use per token; it is not in the
              monthly estimate.
            </span>
          </label>
        ) : null}
        {error ? (
          <div className="notice notice-error" role="alert">
            {error}
          </div>
        ) : null}
        <ActionButton className="button button-primary" type="submit" busy={busy}>
          Create revised draft with these requirements
        </ActionButton>
      </form>
    </details>
  );
}
