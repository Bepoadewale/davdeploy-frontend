import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { ActionButton, WaitProgress } from '../components/Progress';
import { useNavigate } from 'react-router-dom';
import { parseEmails, tokenEmail } from '../utils/tokenEmail';
import { useAuth } from '../auth/AuthContext';
import { ensureRegionInventory } from '../utils/regionInventory';
import { ApiError, newIdempotencyKey } from '../api/client';
import type {
  CloudConnection,
  CustomerPlanRevision,
  GitHubConnection,
  GitHubRepository,
  PlanGenerationResult,
  ProjectSummary,
} from '../api/contracts';
import { AsyncRegion } from '../components/AsyncRegion';
import { StatusBadge } from '../components/StatusBadge';
import { ProductVisual } from '../components/ProductVisual';
import { connectionForPlanning } from './cloudConnectionChoice';
import { useAsync } from '../hooks/useAsync';

interface FormState {
  repository: string;
  publicRepository: string;
  projectName: string;
  branch: string;
  cloudAccountId: string;
  region: string;
  dataClassification: string;
  budget: string;
  alertEmails: string;
  environment: string;
  availability: string;
  workload: string;
  averageRps: string;
  peakMultiplier: string;
  prompt: string;
}

interface PlanningFeedback {
  title: string;
  message: string;
  technicalDetail?: string;
}

const initialForm: FormState = {
  repository: '',
  publicRepository: '',
  projectName: '',
  branch: '',
  cloudAccountId: '',
  region: 'us-east-1',
  dataClassification: 'restricted',
  budget: '250',
  alertEmails: '',
  environment: 'production',
  availability: '99.9%',
  workload: 'Web application',
  averageRps: '5',
  peakMultiplier: '4',
  prompt:
    'Deploy this product in the cloud. Keep customer data private. Enable monitoring and operational alerts.',
};

function explainPlanningFailure(reason: unknown, budget: string): PlanningFeedback {
  const technicalDetail = reason instanceof Error ? reason.message : 'Plan generation failed.';
  if (reason instanceof ApiError && reason.code === 'organization_rate_limited') {
    const limit =
      reason.limitPerMinute !== undefined && reason.burstAllowance !== undefined
        ? `Your organization can generate up to ${reason.limitPerMinute} plans per minute, with a burst allowance of ${reason.burstAllowance}. `
        : 'Plan generation is temporarily limited for your organization. ';
    const retry =
      reason.retryAfterSeconds !== undefined
        ? `Try again in about ${reason.retryAfterSeconds} ${
            reason.retryAfterSeconds === 1 ? 'second' : 'seconds'
          }. `
        : 'Wait for the retry period shown by the API, then try again. ';
    return {
      title: 'Plan generation is temporarily limited.',
      message: `${limit}${retry}This request did not deploy or change your AWS infrastructure.`,
    };
  }
  if (technicalDetail.includes('connections are coming soon')) {
    return {
      title: 'This cloud provider is coming soon.',
      message: 'Choose AWS to create a plan today.',
      technicalDetail,
    };
  }
  if (technicalDetail.includes('Connect Account')) {
    return {
      title: 'Finish AWS setup first.',
      message: 'Select Connect Account, complete the AWS review, then return to create this plan.',
      technicalDetail,
    };
  }
  if (technicalDetail.includes('no viable architecture')) {
    if (technicalDetail.includes('hard monthly budget')) {
      const nextBudget = Number(budget) < 250 ? '$250 or more' : 'a higher budget';
      return {
        title: 'This plan needs a larger budget.',
        message: `The workload and required monitoring do not fit within the $${budget}/month limit. Choose ${nextBudget}, then try again.`,
        technicalDetail,
      };
    }
    return {
      title: 'These choices do not fit together yet.',
      message: 'Adjust the workload, reliability target, or budget, then create the plan again.',
      technicalDetail,
    };
  }
  if (technicalDetail.includes('cannot answer general questions')) {
    return {
      title: "This request is outside DavDeploy's scope.",
      message:
        'DavDeploy plans infrastructure for software workloads, not general questions or investment advice. Describe the application or workload you want to deploy.',
    };
  }
  return {
    title: 'We could not create this plan.',
    message: 'Check the information above and try again.',
    technicalDetail,
  };
}

/** One step of building a plan, and the share of the whole it covers. */
interface PlanStep {
  label: string;
  from: number;
  to: number;
  halfLife: number;
}

export default function NewPlanPage() {
  const { api, token, profile } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState(() => ({ ...initialForm, alertEmails: tokenEmail(token) }));
  const [repositories, setRepositories] = useState<GitHubRepository[]>([]);
  const [repositorySource, setRepositorySource] = useState<'authorized' | 'public'>('authorized');
  const [publicRepository, setPublicRepository] = useState<GitHubRepository | null>(null);
  const [branches, setBranches] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState<PlanStep | null>(null);
  const [repositoriesLoading, setRepositoriesLoading] = useState(false);
  const [branchesLoading, setBranchesLoading] = useState(false);
  const [compatibilitySummary, setCompatibilitySummary] = useState('');
  const [error, setError] = useState<PlanningFeedback | null>(null);
  const state = useAsync(
    async (signal) => {
      const [github, cloud] = await Promise.all([
        api.request<GitHubConnection>('/api/v1/github/connection', { signal }),
        api.request<CloudConnection[]>('/api/v1/cloud-connections', { signal }),
      ]);
      return { github, cloud };
    },
    [api],
  );
  const installation = state.data?.github.installations[0];

  useEffect(() => {
    if (!installation) return;
    const controller = new AbortController();
    setRepositoriesLoading(true);
    api
      .request<GitHubRepository[]>(
        `/api/v1/github/installations/${encodeURIComponent(installation.id)}/repositories`,
        { signal: controller.signal },
      )
      .then((items) => {
        setRepositories(items);
        if (items[0])
          setForm((current) => ({
            ...current,
            repository: current.repository || items[0].html_url,
            branch: current.branch || items[0].default_branch,
          }));
      })
      .catch((reason: unknown) =>
        setError({
          title: 'Repository discovery failed.',
          message: 'Check the repository connection and try again.',
          technicalDetail: reason instanceof Error ? reason.message : undefined,
        }),
      )
      .finally(() => {
        if (!controller.signal.aborted) setRepositoriesLoading(false);
      });
    return () => controller.abort();
  }, [api, installation]);

  const repository = useMemo(
    () => repositories.find((item) => item.html_url === form.repository),
    [form.repository, repositories],
  );
  const selectedCloudConnection = useMemo(
    () => connectionForPlanning(state.data?.cloud, form.cloudAccountId),
    [form.cloudAccountId, state.data?.cloud],
  );
  useEffect(() => {
    if (!installation || !repository) return;
    const controller = new AbortController();
    setBranchesLoading(true);
    const encoded = repository.full_name.split('/').map(encodeURIComponent).join('/');
    api
      .request<{ branches: string[] }>(
        `/api/v1/github/installations/${encodeURIComponent(installation.id)}/repositories/${encoded}/branches`,
        { signal: controller.signal },
      )
      .then((result) => {
        setBranches(result.branches);
        setForm((current) => ({
          ...current,
          branch: result.branches.includes(current.branch)
            ? current.branch
            : repository.default_branch || result.branches[0] || '',
        }));
      })
      .catch((reason: unknown) =>
        setError({
          title: 'Branch discovery failed.',
          message: 'Choose another repository or branch, then try again.',
          technicalDetail: reason instanceof Error ? reason.message : undefined,
        }),
      )
      .finally(() => {
        if (!controller.signal.aborted) setBranchesLoading(false);
      });
    return () => controller.abort();
  }, [api, installation, repository]);

  const update = (field: keyof FormState, value: string) => {
    if (field === 'repository') setCompatibilitySummary('');
    setForm((current) => ({ ...current, [field]: value }));
  };

  async function inspectPublicRepository() {
    setBusy(true);
    setError(null);
    setCompatibilitySummary('');
    setPublicRepository(null);
    try {
      const result = await api.request<GitHubRepository & { branches: string[] }>(
        `/api/v1/github/public-repository?repository_url=${encodeURIComponent(form.publicRepository.trim())}`,
      );
      setPublicRepository(result);
      setBranches(result.branches);
      setForm((current) => ({ ...current, branch: result.default_branch }));
    } catch (reason) {
      setError({
        title: 'Repository check failed.',
        message: 'Check the public GitHub URL and try again.',
        technicalDetail: reason instanceof Error ? reason.message : undefined,
      });
    } finally {
      setBusy(false);
    }
  }

  function beginAWSSetup() {
    if (!/^\d{12}$/.test(form.cloudAccountId)) {
      setError({
        title: 'Enter a 12-digit AWS account ID.',
        message: 'Use the account where you want DavDeploy to plan the deployment.',
      });
      return;
    }
    navigate(`/connections?account=${encodeURIComponent(form.cloudAccountId)}`);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setCompatibilitySummary('');
    try {
      const selectedRepository =
        repositorySource === 'public' ? publicRepository?.html_url : form.repository;
      if (!/^\d{12}$/.test(form.cloudAccountId))
        throw new Error('Enter the 12-digit AWS account ID where you want this plan to run.');
      if (!selectedCloudConnection)
        throw new Error(
          'Connect Account for this AWS account and complete verification before creating a targeted plan.',
        );
      if (!selectedRepository || !form.branch)
        throw new Error('Choose an authorized repository and branch.');
      if (form.prompt.trim().length < 20)
        throw new Error('Describe the intended outcome in at least 20 characters.');
      const averageRps = Number(form.averageRps);
      const peakRps = averageRps * Number(form.peakMultiplier);
      if (!averageRps || !peakRps)
        throw new Error('Choose the expected traffic level and peak pattern.');
      setStep({ label: 'Creating tenant-scoped project…', from: 0, to: 10, halfLife: 2 });
      const project = await api.request<ProjectSummary>('/api/v1/projects', {
        method: 'POST',
        retrySafe: false,
        body: {
          name: form.projectName.trim(),
          repository_url: selectedRepository,
          repository_branch: form.branch,
        },
      });
      setStep({ label: 'Checking supported application files…', from: 10, to: 25, halfLife: 4 });
      const discovery = await api.request<{
        compatibility?: {
          status?: string;
          supported_paths?: string[];
          evidence?: string[];
          limitations?: string[];
        };
      }>(`/api/v1/projects/${project.id}/repository-discovery`, { method: 'GET' });
      if (discovery.compatibility?.status !== 'SUPPORTED_LAYOUT_FOUND') {
        setError({
          title: 'This repository layout is not supported yet.',
          message:
            discovery.compatibility?.limitations?.[0] ??
            'Choose a repository with a supported root application layout, then try again.',
        });
        return;
      }
      const checkedPaths = discovery.compatibility?.supported_paths ?? [];
      setCompatibilitySummary(
        `Supported application layout: ${checkedPaths.join(', ') || 'builder validation required'}.`,
      );
      // Reject unsupported source layouts before making even read-only customer AWS calls.
      // Connecting discovers us-east-1. The first plan in another region discovers it,
      // with the same read-only role, before planning reads its inventory.
      setStep({
        label: `Discovering ${form.region} in your AWS account…`,
        from: 25,
        to: 55,
        halfLife: 8,
      });
      await ensureRegionInventory(api, selectedCloudConnection.id, form.region);
      // The plan's monthly budget is also the project's spend limit: AWS Budgets in the
      // customer's account emails these addresses. A failure here never stops planning.
      const alertEmails = parseEmails(form.alertEmails);
      if (alertEmails.length && profile?.user.role === 'administrator') {
        setStep({ label: 'Setting the spend limit…', from: 55, to: 60, halfLife: 2 });
        await api
          .request(`/api/v1/projects/${encodeURIComponent(project.id)}/spend-limit`, {
            method: 'PUT',
            body: { monthly_limit_usd: Number(form.budget), alert_emails: alertEmails },
          })
          .catch(() => undefined);
      }
      setStep({ label: 'Interpreting constraints…', from: 60, to: 72, halfLife: 3 });
      const constraints = `\n\nExplicit constraints: region=${form.region}; data=${form.dataClassification}; monthly budget USD=${form.budget}; environments=${form.environment}; availability=${form.availability}; workload=${form.workload}; average_rps=${averageRps}; peak_rps=${peakRps}.`;
      const intent = await api.request<{ id: string }>('/api/v1/intents', {
        method: 'POST',
        idempotencyKey: newIdempotencyKey(),
        body: {
          project_id: project.id,
          prompt: `${form.prompt.trim()}${constraints}`,
          source_repository: selectedRepository,
          cloud_connection_id: selectedCloudConnection.id,
          idempotency_key: newIdempotencyKey(),
        },
      });
      setStep({
        label: 'Comparing minimum-necessary architectures…',
        from: 72,
        to: 90,
        halfLife: 4,
      });
      const plan = await api.request<PlanGenerationResult>(`/api/v1/intents/${intent.id}/plans`, {
        method: 'POST',
        retrySafe: false,
      });
      setStep({ label: 'Creating immutable customer review…', from: 90, to: 100, halfLife: 2 });
      const review = await api.request<CustomerPlanRevision>(
        `/api/v1/deployment-plans/${plan.id}/customer-review`,
        { method: 'POST', retrySafe: false },
      );
      navigate(`/plans/${review.id}`);
    } catch (reason) {
      setError(explainPlanningFailure(reason, form.budget));
    } finally {
      setBusy(false);
      setStep(null);
    }
  }

  return (
    <div className="page narrow-page">
      <div className="page-heading visual-page-heading">
        <div>
          <p className="eyebrow">New infrastructure plan</p>
          <h1>Start with the outcome.</h1>
          <p>Describe the outcome. Review the architecture before anything changes.</p>
        </div>
        <ProductVisual kind="plan" />
        <span className="mode-pill">
          <i /> Plan before change
        </span>
      </div>
      <AsyncRegion
        loading={state.loading}
        error={state.error}
        onRetry={state.reload}
        label="planning connections"
      >
        {state.data ? (
          <form className="planning-form" onSubmit={(event) => void submit(event)}>
            <section className="panel">
              <div className="section-heading">
                <div>
                  <p className="eyebrow">01 · Evidence</p>
                  <h2>Source and target</h2>
                </div>
                {state.data.github.execution ? (
                  <StatusBadge state={state.data.github.execution} />
                ) : null}
              </div>
              <div className="repository-source-switch" aria-label="Repository access method">
                <button
                  type="button"
                  className={repositorySource === 'authorized' ? 'is-active' : ''}
                  aria-pressed={repositorySource === 'authorized'}
                  onClick={() => {
                    setRepositorySource('authorized');
                    setBranches(repository ? [repository.default_branch] : []);
                    setForm((current) => ({
                      ...current,
                      branch: repository?.default_branch ?? '',
                    }));
                  }}
                >
                  Connected repositories
                </button>
                <button
                  type="button"
                  className={repositorySource === 'public' ? 'is-active' : ''}
                  aria-pressed={repositorySource === 'public'}
                  onClick={() => {
                    setRepositorySource('public');
                    setBranches(publicRepository ? [publicRepository.default_branch] : []);
                    setForm((current) => ({
                      ...current,
                      branch: publicRepository?.default_branch ?? '',
                    }));
                  }}
                >
                  Public GitHub URL
                </button>
              </div>
              <div className="form-grid two">
                <div className="form-field">
                  <label htmlFor="project-name">Project name</label>
                  <input
                    id="project-name"
                    value={form.projectName}
                    onChange={(event) => update('projectName', event.target.value)}
                    placeholder="Payments API"
                    minLength={3}
                    maxLength={64}
                    pattern="[A-Za-z0-9][A-Za-z0-9 .,'()&-]{2,63}"
                    aria-describedby="project-name-help"
                    required
                  />
                  <small id="project-name-help">Use a name your team will recognise.</small>
                </div>
                {repositorySource === 'authorized' ? (
                  <label>
                    GitHub repository
                    <select
                      value={form.repository}
                      onChange={(event) => update('repository', event.target.value)}
                      required
                    >
                      <option value="">Choose repository</option>
                      {repositories.map((item) => (
                        <option value={item.html_url} key={item.full_name}>
                          {item.full_name}
                        </option>
                      ))}
                    </select>
                    <WaitProgress active={repositoriesLoading} label="Loading repositories…" />
                  </label>
                ) : (
                  <div className="form-field">
                    <label htmlFor="public-repository-url">Public GitHub repository</label>
                    <span className="repository-url-control">
                      <input
                        id="public-repository-url"
                        type="url"
                        value={form.publicRepository}
                        onChange={(event) => {
                          update('publicRepository', event.target.value);
                          setPublicRepository(null);
                          setBranches([]);
                          update('branch', '');
                        }}
                        placeholder="https://github.com/owner/repository"
                        required
                      />
                      <ActionButton
                        className="button button-secondary"
                        type="button"
                        busy={busy}
                        disabled={!form.publicRepository.trim()}
                        onClick={() => void inspectPublicRepository()}
                      >
                        Check repository
                      </ActionButton>
                    </span>
                    <small>
                      {publicRepository
                        ? `${publicRepository.full_name} verified read-only`
                        : 'Only public metadata and bounded manifest files are read.'}
                    </small>
                  </div>
                )}
                <label>
                  Branch
                  <select
                    value={form.branch}
                    onChange={(event) => update('branch', event.target.value)}
                    required
                  >
                    <option value="">Choose branch</option>
                    {branches.map((branch) => (
                      <option key={branch}>{branch}</option>
                    ))}
                  </select>
                  <WaitProgress active={branchesLoading} label="Loading branches…" />
                </label>
                <div className="span-two cloud-target-fields">
                  <label>
                    AWS account ID
                    <input
                      inputMode="numeric"
                      maxLength={12}
                      value={form.cloudAccountId}
                      onChange={(event) =>
                        update('cloudAccountId', event.target.value.replace(/\D/g, ''))
                      }
                      placeholder="123456789012"
                      required
                    />
                  </label>
                  <div className="cloud-target-action">
                    <button
                      className="button button-secondary"
                      type="button"
                      disabled={busy || !form.cloudAccountId || Boolean(selectedCloudConnection)}
                      onClick={beginAWSSetup}
                    >
                      {selectedCloudConnection ? 'AWS account verified' : 'Connect Account'}
                    </button>
                    <small>
                      {selectedCloudConnection
                        ? 'This account is ready for planning.'
                        : 'DavDeploy never asks your browser for cloud credentials.'}
                    </small>
                  </div>
                </div>
              </div>
            </section>
            <section className="panel">
              <div className="section-heading">
                <div>
                  <p className="eyebrow">02 · Customer intent</p>
                  <h2>What should DavDeploy plan?</h2>
                </div>
              </div>
              <label>
                Desired outcome
                <textarea
                  rows={7}
                  value={form.prompt}
                  onChange={(event) => update('prompt', event.target.value)}
                  required
                />
              </label>
              <section
                className="planning-requirements"
                aria-labelledby="planning-requirements-heading"
              >
                <div className="section-heading compact-section-heading">
                  <div>
                    <p className="eyebrow">Required planning inputs</p>
                    <h3 id="planning-requirements-heading">Choose the closest fit</h3>
                    <small>Estimates are enough. DavDeploy uses them to avoid overbuilding.</small>
                  </div>
                </div>
                <div className="form-grid three">
                  <label>
                    AWS region
                    <select
                      value={form.region}
                      onChange={(event) => update('region', event.target.value)}
                      required
                    >
                      <option value="us-east-1">US East, N. Virginia</option>
                      <option value="eu-west-1">Europe, Ireland</option>
                    </select>
                  </label>
                  <label>
                    Data sensitivity
                    <select
                      value={form.dataClassification}
                      onChange={(event) => update('dataClassification', event.target.value)}
                      required
                    >
                      <option value="restricted">Customer or sensitive data</option>
                      <option value="internal">Company-internal data</option>
                      <option value="public">Public data only</option>
                    </select>
                  </label>
                  <label>
                    Monthly budget
                    <select
                      value={form.budget}
                      onChange={(event) => update('budget', event.target.value)}
                      required
                    >
                      <option value="100">Lean start, up to $100</option>
                      <option value="250">Small production, up to $250</option>
                      <option value="500">Growing product, up to $500</option>
                      <option value="1000">Established product, up to $1,000</option>
                      <option value="2500">Larger operation, up to $2,500</option>
                      <option value="5000">Scale budget, up to $5,000</option>
                    </select>
                  </label>
                  <label>
                    Spend alert emails
                    <input
                      type="text"
                      value={form.alertEmails}
                      onChange={(event) => update('alertEmails', event.target.value)}
                      placeholder="you@example.com"
                      aria-describedby="spend-alert-help"
                    />
                    <small id="spend-alert-help" className="muted">
                      AWS emails these addresses at 50%, 75%, 90% and 100% of the monthly budget,
                      and if spend is forecast to pass it. Leave empty for no alerts.
                    </small>
                  </label>
                  <label>
                    Environments
                    <select
                      value={form.environment}
                      onChange={(event) => update('environment', event.target.value)}
                      required
                    >
                      <option value="production">Production only</option>
                      <option value="staging,production">Staging and production</option>
                    </select>
                  </label>
                  <label>
                    Reliability target
                    <select
                      value={form.availability}
                      onChange={(event) => update('availability', event.target.value)}
                      required
                    >
                      <option value="99.5%">Cost-first, occasional downtime is acceptable</option>
                      <option value="99.9%">Standard production, recommended</option>
                      <option value="99.95%">Business-critical</option>
                      <option value="99.99%">Mission-critical</option>
                    </select>
                  </label>
                  <label>
                    Product type
                    <select
                      value={form.workload}
                      onChange={(event) => update('workload', event.target.value)}
                      required
                    >
                      <option value="AI API">AI or model-powered API</option>
                      <option value="Web API">Web or mobile API</option>
                      <option value="Web application">Customer-facing web application</option>
                      <option value="Static website">Static website (HTML, no server)</option>
                      <option value="Background worker">Background jobs or automation</option>
                      <option value="Data pipeline">Data processing pipeline</option>
                    </select>
                  </label>
                  <label>
                    Expected usage
                    <select
                      value={form.averageRps}
                      onChange={(event) => update('averageRps', event.target.value)}
                      required
                    >
                      <option value="1">Pilot or internal use</option>
                      <option value="5">Early product, recommended if unsure</option>
                      <option value="20">Growing product</option>
                      <option value="100">Busy product</option>
                      <option value="500">Large-scale product</option>
                    </select>
                    <small>No traffic forecast is required. Choose the closest stage.</small>
                  </label>
                  <label>
                    Peak pattern
                    <select
                      value={form.peakMultiplier}
                      onChange={(event) => update('peakMultiplier', event.target.value)}
                      required
                    >
                      <option value="2">Mostly steady traffic</option>
                      <option value="4">Normal daily bursts, recommended</option>
                      <option value="8">Campaigns or sharp spikes</option>
                      <option value="12">Highly unpredictable traffic</option>
                    </select>
                    <small>DavDeploy converts this into safe capacity assumptions.</small>
                  </label>
                </div>
              </section>
            </section>
            {error ? (
              <div className="notice notice-error" role="alert">
                <div>
                  <strong>{error.title}</strong>
                  <p>{error.message}</p>
                  {error.technicalDetail ? (
                    <details className="planning-error-detail">
                      <summary>Technical details</summary>
                      <p>{error.technicalDetail}</p>
                    </details>
                  ) : null}
                </div>
              </div>
            ) : null}
            {step ? (
              <div className="notice">
                <WaitProgress active {...step} hint={null} />
              </div>
            ) : null}
            {compatibilitySummary ? (
              <div className="notice" role="status">
                {compatibilitySummary}
              </div>
            ) : null}
            <div className="form-actions">
              <button className="button button-primary" type="submit" disabled={busy}>
                {busy ? 'Building review…' : 'Analyze and create plan'}
              </button>
              <span>Creates a draft review record. No cloud resources are created.</span>
            </div>
          </form>
        ) : null}
      </AsyncRegion>
    </div>
  );
}
