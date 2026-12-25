import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import type { CustomerPlanRevision } from '../api/contracts';
import type { useAuth } from '../auth/AuthContext';

type Api = ReturnType<typeof useAuth>['api'];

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
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const monthly = Number(budget);
    if (!Number.isInteger(monthly) || monthly < 1) {
      setError('Enter a whole-dollar monthly budget of at least $1.');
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
            ? 'Saving creates a new draft revision of this approved plan. Your current deployment stays as it is until the new revision is approved, planned and deployed, which updates it in place.'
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
        {error ? (
          <div className="notice notice-error" role="alert">
            {error}
          </div>
        ) : null}
        <button className="button button-primary" type="submit" disabled={busy}>
          Create revised draft with these requirements
        </button>
      </form>
    </details>
  );
}
