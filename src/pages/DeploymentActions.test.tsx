import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

const auth = vi.hoisted(() => ({
  profile: {
    user: { subject: 'admin', role: 'administrator' as 'developer' | 'administrator' },
    workspace: { id: 'workspace-1', name: 'Workspace' },
  },
  api: { request: vi.fn() },
}));
vi.mock('../auth/AuthContext', () => ({ useAuth: () => auth }));

import PlanPage from './PlanPage';

const review = {
  id: 'revision-1',
  plan_id: 'plan-1',
  project_id: 'project-1',
  revision: 2,
  state: 'APPROVED',
  creator_subject: 'admin',
  content_digest: 'a'.repeat(64),
  content: {
    summary: { selected_profile: 'Serverless API', why: 'Fits the workload' },
    resource_breakdown: [],
    security: [],
    cost_estimate: {},
    observability: {},
    risks_and_limitations: [],
  },
};
const plansPath = '/api/v1/projects/project-1/generated-plan-runs?revision_id=revision-1&limit=10';
const appliesPath =
  '/api/v1/projects/project-1/generated-plan-apply-runs?revision_id=revision-1&limit=10';

function planRun(overrides: Record<string, unknown> = {}) {
  return {
    id: 'run-1',
    project_id: 'project-1',
    revision_id: 'revision-1',
    revision_sha256: 'a'.repeat(64),
    proposal_sha256: 'b'.repeat(64),
    plan_mode: 'apply',
    state: 'PLAN_READY_REVIEW_ONLY',
    artifact_id: 'artifact-1',
    plan_title: 'Support API',
    revision_number: 2,
    created_at: '2026-12-25T02:10:00',
    ...overrides,
  };
}

function applyRun(overrides: Record<string, unknown> = {}) {
  return {
    id: 'apply-1',
    project_id: 'project-1',
    plan_title: 'Support API',
    revision_id: 'revision-1',
    revision_number: 2,
    source_plan_run_id: 'run-1',
    artifact_id: 'artifact-1',
    plan_mode: 'apply',
    state: 'APPLIED_HEALTHY',
    created_at: '2026-12-25T02:12:00',
    ...overrides,
  };
}

function artifact(overrides: Record<string, unknown> = {}) {
  return {
    id: 'artifact-1',
    revision_id: 'revision-1',
    plan_mode: 'apply',
    manifest_sha256: 'c'.repeat(64),
    target: { account_id: '123456789012', region: 'us-east-1' },
    policy: {
      verdict: 'REVIEW_REQUIRED',
      findings: [{ code: 'review', message: 'Review data retention before approval.' }],
    },
    summary: { create_count: 20, update_count: 0, replacement_count: 0, delete_count: 0 },
    pricing: {
      status: 'COMPLETE',
      currency: 'USD',
      monthly_low_minor: 120,
      monthly_high_minor: 480,
      monthly_budget_minor: 30000,
    },
    approval_allowed: true,
    approval_blockers: [],
    permission_preflight: {
      status: 'PASSED',
      blocker: null,
      missing_permissions: [],
      missing_role_actions: [],
      role_update: null,
    },
    state: 'AWAITING_HUMAN_APPROVAL',
    approval: null,
    ...overrides,
  };
}

function mockApi({
  plans = [] as unknown[],
  applies = [] as unknown[],
  artifactDetail = undefined as unknown,
} = {}) {
  auth.api.request.mockImplementation((path: string, options?: { method?: string }) => {
    if (options?.method === 'POST') return Promise.resolve({ id: 'created' });
    if (path === '/api/v1/customer-plan-revisions/revision-1') return Promise.resolve(review);
    if (path === plansPath)
      return Promise.resolve({ project_id: 'project-1', items: plans, next_cursor: null });
    if (path === appliesPath)
      return Promise.resolve({ project_id: 'project-1', items: applies, next_cursor: null });
    if (path === '/api/v1/generated-plan-artifacts/artifact-1' && artifactDetail)
      return Promise.resolve(artifactDetail);
    return Promise.reject(new Error(`Unexpected ${path}`));
  });
}

function renderPlan() {
  return render(
    <MemoryRouter initialEntries={['/plans/revision-1']}>
      <Routes>
        <Route path="/plans/:revisionId" element={<PlanPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

function posted(path: string) {
  return auth.api.request.mock.calls.find(
    ([called, options]) => called === path && options?.method === 'POST',
  )?.[1];
}

describe('deploy and teardown actions on an approved revision', () => {
  afterEach(() => {
    auth.api.request.mockReset();
    auth.profile.user.role = 'administrator';
  });

  it('creates a deployment plan for the exact approved digest', async () => {
    mockApi();
    const user = userEvent.setup();
    renderPlan();
    await user.click(await screen.findByRole('button', { name: 'Create deployment plan' }));
    await waitFor(() =>
      expect(posted('/api/v1/customer-plan-revisions/revision-1/generated-plan-runs')).toEqual(
        expect.objectContaining({
          body: { content_digest: 'a'.repeat(64), mode: 'apply' },
          idempotencyKey: expect.any(String),
          retrySafe: false,
        }),
      ),
    );
    expect(await screen.findByText(/nothing changes in aws until you approve/i)).toBeVisible();
  });

  it('shows the plan, its cost and review notes, then approves the exact manifest', async () => {
    mockApi({ plans: [planRun()], artifactDetail: artifact() });
    const user = userEvent.setup();
    renderPlan();
    expect(await screen.findByText('20 to create')).toBeVisible();
    expect(screen.getByText('0 to delete')).toBeVisible();
    expect(screen.getByText(/\$1\.20–\$4\.80 a month/)).toBeVisible();
    expect(screen.getByText('Review data retention before approval.')).toBeVisible();
    expect(screen.getByText(/every permission this plan needs/i)).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Approve this plan' }));
    await waitFor(() =>
      expect(posted('/api/v1/generated-plan-artifacts/artifact-1/approve')).toEqual(
        expect.objectContaining({ body: { manifest_sha256: 'c'.repeat(64) } }),
      ),
    );
  });

  it('lists every missing permission and the one role update that adds them', async () => {
    mockApi({
      plans: [planRun()],
      artifactDetail: artifact({
        approval_allowed: false,
        approval_blockers: ['ROLE_UPDATE_REQUIRED'],
        permission_preflight: {
          status: 'ROLE_UPDATE_REQUIRED',
          blocker: 'ROLE_UPDATE_REQUIRED',
          missing_permissions: ['dynamodb:CreateTable', 'sqs:CreateQueue'],
          missing_role_actions: [],
          role_update: {
            template_url: 'https://templates.example/apply-role.yaml',
            stack_name: 'davdeploy-NovaApply-connection-1',
          },
        },
      }),
    });
    const user = userEvent.setup();
    renderPlan();
    expect(await screen.findByText(/missing 2 permissions/i)).toBeVisible();
    expect(screen.getByText('dynamodb:CreateTable')).toBeVisible();
    expect(screen.getByText('sqs:CreateQueue')).toBeVisible();
    expect(screen.getByRole('link', { name: 'davdeploy-NovaApply-connection-1' })).toHaveAttribute(
      'href',
      expect.stringContaining('filteringText=davdeploy-NovaApply-connection-1'),
    );
    expect(screen.getByText(/needs one update before this plan can be approved/i)).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Approve this plan' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Check permissions' }));
    await waitFor(() =>
      expect(posted('/api/v1/generated-plan-artifacts/artifact-1/permission-preflight')).toEqual(
        expect.objectContaining({ method: 'POST' }),
      ),
    );
  });

  it('leaves approval to an administrator', async () => {
    auth.profile.user.role = 'developer';
    mockApi({ plans: [planRun()], artifactDetail: artifact() });
    renderPlan();
    expect(
      await screen.findByText('Waiting for a workspace administrator to approve this plan.'),
    ).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Approve this plan' })).not.toBeInTheDocument();
  });

  it('deploys an approved plan once, keyed to that plan', async () => {
    mockApi({
      plans: [planRun()],
      artifactDetail: artifact({
        state: 'APPROVED',
        approval_allowed: false,
        approval_blockers: ['ALREADY_APPROVED'],
        approval: { is_self_approval: true },
      }),
    });
    const user = userEvent.setup();
    renderPlan();
    await user.click(await screen.findByRole('button', { name: 'Deploy now' }));
    await waitFor(() =>
      expect(posted('/api/v1/generated-plan-artifacts/artifact-1/apply')).toEqual(
        expect.objectContaining({
          body: { manifest_sha256: 'c'.repeat(64) },
          idempotencyKey: 'ui-apply-artifact-1',
        }),
      ),
    );
  });

  it('offers a teardown plan for a healthy deployment', async () => {
    mockApi({ plans: [planRun()], applies: [applyRun()] });
    const user = userEvent.setup();
    renderPlan();
    expect(await screen.findByText('Deployed and healthy')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Plan teardown' }));
    await waitFor(() =>
      expect(posted('/api/v1/customer-plan-revisions/revision-1/generated-plan-runs')).toEqual(
        expect.objectContaining({ body: { content_digest: 'a'.repeat(64), mode: 'destroy' } }),
      ),
    );
  });

  it('reviews an approved teardown plan and tears down on request', async () => {
    mockApi({
      plans: [planRun({ id: 'run-2', plan_mode: 'destroy', artifact_id: 'artifact-1' })],
      applies: [applyRun({ artifact_id: 'artifact-0' })],
      artifactDetail: artifact({
        plan_mode: 'destroy',
        summary: { create_count: 0, update_count: 0, replacement_count: 0, delete_count: 20 },
        state: 'APPROVED',
        approval_blockers: ['ALREADY_APPROVED'],
        approval: { is_self_approval: false },
      }),
    });
    const user = userEvent.setup();
    renderPlan();
    expect(await screen.findByText('Teardown plan')).toBeVisible();
    expect(screen.getByText('20 to delete')).toBeVisible();
    expect(screen.getByText('Teardown plan ready for review')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Tear down now' }));
    await waitFor(() =>
      expect(posted('/api/v1/generated-plan-artifacts/artifact-1/apply')).toBeDefined(),
    );
  });

  it('reports a verified teardown and offers nothing further', async () => {
    mockApi({
      plans: [planRun({ id: 'run-2', plan_mode: 'destroy', artifact_id: 'artifact-2' })],
      applies: [
        applyRun({
          id: 'apply-2',
          plan_mode: 'destroy',
          artifact_id: 'artifact-2',
          state: 'DESTROYED_VERIFIED',
        }),
        applyRun(),
      ],
    });
    renderPlan();
    expect(await screen.findByText('Torn down and verified')).toBeVisible();
    expect(screen.getByText(/nothing from this revision remains/i)).toBeVisible();
    expect(screen.getByRole('link', { name: 'start a new plan' })).toHaveAttribute(
      'href',
      '/plans/new',
    );
    expect(screen.queryByRole('button', { name: 'Plan teardown' })).not.toBeInTheDocument();
  });

  it('retries a deployment whose dispatch never started', async () => {
    mockApi({
      plans: [planRun()],
      applies: [
        applyRun({ state: 'RECONCILIATION_REQUIRED', error_code: 'APPLY_DISPATCH_LEASE_EXPIRED' }),
      ],
    });
    const user = userEvent.setup();
    renderPlan();
    await user.click(await screen.findByRole('button', { name: 'Retry starting it' }));
    await waitFor(() =>
      expect(posted('/api/v1/generated-plan-apply-runs/apply-1/retry-dispatch')).toBeDefined(),
    );
  });

  it('sends an uncertain build outcome to support instead of offering a retry', async () => {
    mockApi({
      plans: [planRun()],
      applies: [applyRun({ state: 'RECONCILIATION_REQUIRED', error_code: 'APPLY_BUILD_FAILED' })],
    });
    renderPlan();
    expect(await screen.findByText(/cannot safely take another step/i)).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Retry starting it' })).not.toBeInTheDocument();
  });

  it('retries a failed plan with a new request key', async () => {
    mockApi({ plans: [planRun({ state: 'FAILED', artifact_id: null })] });
    const user = userEvent.setup();
    renderPlan();
    await user.click(await screen.findByRole('button', { name: 'Retry plan' }));
    await waitFor(() =>
      expect(posted('/api/v1/generated-plan-runs/run-1/retry')).toEqual(
        expect.objectContaining({ idempotencyKey: expect.any(String) }),
      ),
    );
  });

  it('refreshes on its own while a deployment runs', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      mockApi({ plans: [planRun()], applies: [applyRun({ state: 'BUILD_STARTED' })] });
      renderPlan();
      expect(await screen.findByText('Deployment in progress')).toBeVisible();
      const before = auth.api.request.mock.calls.filter(([path]) => path === appliesPath).length;
      await vi.advanceTimersByTimeAsync(10_500);
      await waitFor(() =>
        expect(
          auth.api.request.mock.calls.filter(([path]) => path === appliesPath).length,
        ).toBeGreaterThan(before),
      );
    } finally {
      vi.useRealTimers();
    }
  });
});
