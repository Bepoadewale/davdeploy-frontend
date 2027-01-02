import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/client';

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
    target: { account_id: '123456789012', region: 'us-east-1' },
  },
  cloud_execution_runs: [sourcePackage()],
};

function sourcePackage(overrides: Record<string, unknown> = {}) {
  return {
    id: 'package-1',
    mode: 'AUTHENTICATED_SERVERLESS_CERTIFICATION',
    state: 'ARTIFACT_READY',
    command: { operation: 'build-artifact' },
    evidence: { execution_environment: { DAVDEPLOY_CUSTOMER_SOURCE_COMMIT: 'f'.repeat(40) } },
    outputs: {},
    ...overrides,
  };
}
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
  revision = {} as Record<string, unknown>,
  postError = undefined as unknown,
} = {}) {
  auth.api.request.mockImplementation((path: string, options?: { method?: string }) => {
    if (options?.method === 'POST')
      return postError ? Promise.reject(postError) : Promise.resolve({ id: 'created' });
    if (path === '/api/v1/customer-plan-revisions/revision-1')
      return Promise.resolve({ ...review, ...revision });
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
        }),
      ),
    );
    expect(await screen.findByText(/nothing changes in aws until you approve/i)).toBeVisible();
  });

  it('shows how far a running deployment is, counted from its own start', async () => {
    const at = new Date(Date.now() - 240_000).toISOString();
    mockApi({
      plans: [planRun()],
      applies: [applyRun({ state: 'BUILD_STARTED', started_at: at, created_at: at })],
    });
    renderPlan();
    const bar = await screen.findByRole('progressbar', { name: 'Deploying' });
    expect(Number(bar.getAttribute('aria-valuenow'))).toBeGreaterThanOrEqual(49);
  });

  it('explains organization limits and safe retry timing when plan generation is throttled', async () => {
    mockApi({
      postError: new ApiError('Plan generation is temporarily limited for this organization.', {
        status: 429,
        code: 'organization_rate_limited',
        retryAfterSeconds: 12,
        limitPerMinute: 5,
        burstAllowance: 2,
      }),
    });
    const user = userEvent.setup();
    renderPlan();
    await user.click(await screen.findByRole('button', { name: 'Create deployment plan' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Plan generation is limited to 5 requests per minute, with up to 2 extra requests for a short burst. Try again in about 12 seconds. This request did not deploy or change your AWS infrastructure.',
    );
    expect(
      auth.api.request.mock.calls.filter(([, options]) => options?.method === 'POST'),
    ).toHaveLength(1);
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
          missing_permissions: [],
          missing_role_actions: ['dynamodb:CreateTable', 'sqs:CreateQueue'],
          role_update: {
            template_url: 'https://templates.example/apply-role.yaml',
            stack_name: 'davdeploy-NovaApply-connection-1',
          },
        },
      }),
    });
    const user = userEvent.setup();
    renderPlan();
    expect(
      await screen.findByText(/your deploy role is missing 2 actions this plan needs/i),
    ).toBeVisible();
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

  it('shows permission gaps with affected resources and explains the customer repair path', async () => {
    mockApi({
      plans: [planRun()],
      artifactDetail: artifact({
        approval_allowed: false,
        approval_blockers: ['PERMISSION_PREFLIGHT_FAILED'],
        permission_preflight: {
          status: 'PERMISSION_GAP',
          blocker: 'PERMISSION_PREFLIGHT_FAILED',
          missing_permissions: [
            {
              action: 'kms:DescribeKey',
              resource: 'arn:aws:kms:us-east-1:123456789012:key/example',
              decision: 'explicitDeny',
            },
          ],
          missing_role_actions: [],
          role_update: null,
        },
      }),
    });
    renderPlan();
    expect(await screen.findByText(/ask the aws account administrator to review/i)).toBeVisible();
    expect(screen.getByText('kms:DescribeKey')).toBeVisible();
    expect(screen.getByText('arn:aws:kms:us-east-1:123456789012:key/example')).toBeVisible();
    expect(screen.getByText('explicitDeny')).toBeVisible();
    expect(screen.getByText(/will not retry deployment with broader access/i)).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Approve this plan' })).not.toBeInTheDocument();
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

  it('keeps the database snapshot by default and sends the choice to discard it', async () => {
    const teardownWithDatabase = artifact({
      plan_mode: 'destroy',
      summary: { create_count: 0, update_count: 0, replacement_count: 0, delete_count: 14 },
      state: 'APPROVED',
      approval_blockers: ['ALREADY_APPROVED'],
      approval: { is_self_approval: false },
      database_final_snapshot_choice: true,
    });
    mockApi({
      plans: [planRun({ id: 'run-2', plan_mode: 'destroy', artifact_id: 'artifact-1' })],
      applies: [applyRun({ artifact_id: 'artifact-0' })],
      artifactDetail: teardownWithDatabase,
    });
    const user = userEvent.setup();
    renderPlan();
    const keep = await screen.findByRole('radio', { name: /keep a final snapshot/i });
    expect(keep).toBeChecked();
    await user.click(
      screen.getByRole('radio', { name: /delete the database without a snapshot/i }),
    );
    await user.click(screen.getByRole('button', { name: 'Tear down and delete the data' }));
    await waitFor(() =>
      expect(posted('/api/v1/generated-plan-artifacts/artifact-1/apply')).toMatchObject({
        body: { manifest_sha256: 'c'.repeat(64), database_final_snapshot: 'DISCARD' },
        idempotencyKey: 'ui-apply-artifact-1-discard',
      }),
    );
  });

  it('asks nothing about a snapshot for a teardown without a database', async () => {
    mockApi({
      plans: [planRun({ id: 'run-2', plan_mode: 'destroy', artifact_id: 'artifact-1' })],
      applies: [applyRun({ artifact_id: 'artifact-0' })],
      artifactDetail: artifact({
        plan_mode: 'destroy',
        summary: { create_count: 0, update_count: 0, replacement_count: 0, delete_count: 5 },
        state: 'APPROVED',
        approval_blockers: ['ALREADY_APPROVED'],
        approval: { is_self_approval: false },
      }),
    });
    const user = userEvent.setup();
    renderPlan();
    await user.click(await screen.findByRole('button', { name: 'Tear down now' }));
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
    await waitFor(() =>
      expect(posted('/api/v1/generated-plan-artifacts/artifact-1/apply')).toMatchObject({
        body: { manifest_sha256: 'c'.repeat(64) },
        idempotencyKey: 'ui-apply-artifact-1',
      }),
    );
    expect(posted('/api/v1/generated-plan-artifacts/artifact-1/apply')?.body).not.toHaveProperty(
      'database_final_snapshot',
    );
  });

  it('names a kept snapshot, its cost and how to delete it after a teardown', async () => {
    mockApi({
      plans: [planRun({ id: 'run-2', plan_mode: 'destroy', artifact_id: 'artifact-2' })],
      applies: [
        applyRun({
          id: 'apply-2',
          plan_mode: 'destroy',
          artifact_id: 'artifact-2',
          state: 'DESTROYED_VERIFIED',
          database_snapshots: [
            { name: 'davdeploy-abc-final-1', status: 'RETAINED', region: 'us-east-1' },
          ],
        }),
        applyRun(),
      ],
    });
    renderPlan();
    expect(await screen.findByText(/final snapshot was kept/i)).toBeVisible();
    expect(screen.getByText(/bills its storage until you delete it/i)).toBeVisible();
    expect(
      screen.getByText(
        /aws rds delete-db-cluster-snapshot --db-cluster-snapshot-identifier davdeploy-abc-final-1/,
      ),
    ).toBeVisible();
  });

  it('confirms a database deleted without a snapshot', async () => {
    mockApi({
      plans: [planRun({ id: 'run-2', plan_mode: 'destroy', artifact_id: 'artifact-2' })],
      applies: [
        applyRun({
          id: 'apply-2',
          plan_mode: 'destroy',
          artifact_id: 'artifact-2',
          state: 'DESTROYED_VERIFIED',
          database_snapshots: [
            { name: 'davdeploy-abc-final-1', status: 'DISCARDED', region: 'us-east-1' },
          ],
        }),
        applyRun(),
      ],
    });
    renderPlan();
    expect(await screen.findByText(/deleted without a final snapshot, as chosen/i)).toBeVisible();
    expect(screen.queryByText(/delete-db-cluster-snapshot/)).not.toBeInTheDocument();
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

  it('shows each verified teardown survivor and its state', async () => {
    mockApi({
      plans: [planRun({ id: 'run-3', plan_mode: 'destroy', artifact_id: 'artifact-3' })],
      applies: [
        applyRun({
          id: 'apply-3',
          plan_mode: 'destroy',
          artifact_id: 'artifact-3',
          state: 'TEARDOWN_INCOMPLETE',
          teardown_outcome: {
            status: 'TEARDOWN_INCOMPLETE',
            checked: 6,
            survivors: [
              { kind: 'security_group', name: 'sg-1234abcd', code: 'STILL_PRESENT' },
              { kind: 'rds_cluster', name: 'davdeploy-demo-db', code: 'UNVERIFIED' },
            ],
            retained: [],
            discarded: [],
          },
        }),
        applyRun(),
      ],
    });
    renderPlan();
    expect(
      await screen.findByRole('region', { name: 'Resources remaining after teardown' }),
    ).toBeVisible();
    expect(screen.getByText('sg-1234abcd')).toBeVisible();
    expect(screen.getByText(/security group: still present/i)).toBeVisible();
    expect(screen.getByText(/davdeploy-demo-db/)).toBeVisible();
    expect(screen.getByText(/rds cluster: unverified/i)).toBeVisible();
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
      applies: [
        applyRun({
          state: 'RECONCILIATION_REQUIRED',
          error_code: 'APPLY_BUILD_IDENTITY_UNCONFIRMED',
        }),
      ],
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

  it('packages the approved branch before the first plan', async () => {
    mockApi({ revision: { cloud_execution_runs: [] } });
    const user = userEvent.setup();
    renderPlan();
    expect(
      screen.queryByRole('button', { name: 'Create deployment plan' }),
    ).not.toBeInTheDocument();
    await user.click(await screen.findByRole('button', { name: 'Package source code' }));
    await waitFor(() =>
      expect(posted('/api/v1/cloud-execution-runs/created/execute')).toEqual(
        expect.objectContaining({
          body: {
            content_digest: 'a'.repeat(64),
            confirmation: 'RUN_SERVERLESS_CERTIFICATION_PHASE',
          },
        }),
      ),
    );
    expect(posted('/api/v1/customer-plan-revisions/revision-1/cloud-execution-runs')).toEqual(
      expect.objectContaining({
        body: {
          content_digest: 'a'.repeat(64),
          expected_account_id: '123456789012',
          expected_region: 'us-east-1',
          mode: 'AUTHENTICATED_SERVERLESS_CERTIFICATION',
          serverless_operation: 'build-artifact',
        },
      }),
    );
  });

  it('shows packaging progress and a failed packaging attempt', async () => {
    mockApi({ revision: { cloud_execution_runs: [sourcePackage({ state: 'RUNNING' })] } });
    const { unmount } = renderPlan();
    expect(await screen.findByText(/packaging your code/i)).toBeVisible();
    unmount();
    mockApi({
      revision: {
        cloud_execution_runs: [
          sourcePackage({ state: 'FAILED', outputs: { failure_reason: 'The build failed.' } }),
        ],
      },
    });
    renderPlan();
    expect(await screen.findByText('The build failed.')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Package again' })).toBeVisible();
  });

  it('shows the packaged commit before creating the plan', async () => {
    mockApi();
    renderPlan();
    expect(await screen.findByText('ffffffffffff')).toBeVisible();
  });

  it('plans a new deployment after a verified teardown', async () => {
    mockApi({
      plans: [
        planRun({
          id: 'run-2',
          plan_mode: 'destroy',
          artifact_id: 'artifact-2',
          created_at: '2026-12-25T03:00:00',
        }),
        planRun(),
      ],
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
    const user = userEvent.setup();
    renderPlan();
    await user.click(await screen.findByRole('button', { name: 'Plan a new deployment' }));
    await waitFor(() =>
      expect(posted('/api/v1/generated-plan-runs/run-1/replan')).toEqual(
        expect.objectContaining({ idempotencyKey: expect.any(String) }),
      ),
    );
  });

  it('follows a re-planned deploy request even though it was created first', async () => {
    mockApi({
      plans: [
        planRun({
          id: 'run-2',
          plan_mode: 'destroy',
          artifact_id: 'artifact-2',
          created_at: '2026-12-25T03:00:00',
        }),
        planRun({ state: 'BUILD_STARTED', artifact_id: null, updated_at: '2026-12-25T04:00:00' }),
      ],
      applies: [
        applyRun({
          id: 'apply-2',
          plan_mode: 'destroy',
          artifact_id: 'artifact-2',
          state: 'DESTROYED_VERIFIED',
        }),
      ],
    });
    renderPlan();
    expect(
      await screen.findByText(/refreshes every few seconds while the plan is created/i),
    ).toBeVisible();
  });

  it("plans again after the plan's own apply failed", async () => {
    mockApi({
      plans: [planRun()],
      applies: [applyRun({ state: 'RECONCILIATION_REQUIRED', error_code: 'APPLY_BUILD_FAILED' })],
    });
    const user = userEvent.setup();
    renderPlan();
    expect(await screen.findByText(/a saved plan runs only once/i)).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Plan again' }));
    await waitFor(() => expect(posted('/api/v1/generated-plan-runs/run-1/replan')).toBeTruthy());
  });

  it('does not offer to plan again when the apply result is unverified', async () => {
    mockApi({
      plans: [planRun()],
      applies: [
        applyRun({
          state: 'RECONCILIATION_REQUIRED',
          error_code: 'APPLY_BUILD_IDENTITY_UNCONFIRMED',
        }),
      ],
    });
    renderPlan();
    expect(await screen.findByText(/cannot safely take another step/i)).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Plan again' })).toBeNull();
  });

  it('plans an expired plan again', async () => {
    mockApi({
      plans: [planRun()],
      artifactDetail: artifact({
        state: 'EXPIRED',
        approval_allowed: false,
        approval_blockers: ['PLAN_EXPIRED'],
      }),
    });
    const user = userEvent.setup();
    renderPlan();
    expect(await screen.findByText(/plans expire 30 days after they are created/i)).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Plan again' }));
    await waitFor(() => expect(posted('/api/v1/generated-plan-runs/run-1/replan')).toBeTruthy());
  });

  it('plans again when the plan was granted no apply scope', async () => {
    mockApi({
      plans: [planRun()],
      artifactDetail: artifact({
        approval_allowed: false,
        approval_blockers: ['PLANNING_BOUNDARY_BLOCKED'],
      }),
    });
    const user = userEvent.setup();
    renderPlan();
    expect(await screen.findByText(/could not limit its AWS access to this plan/i)).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Plan again' }));
    await waitFor(() => expect(posted('/api/v1/generated-plan-runs/run-1/replan')).toBeTruthy());
  });

  it('hands a replaced revision over to the revision that governs', async () => {
    mockApi({
      revision: {
        governs_deployment: false,
        plan_revisions: [
          { id: 'revision-2', revision: 3, state: 'APPROVED' },
          { id: 'revision-1', revision: 2, state: 'APPROVED' },
        ],
      },
    });
    renderPlan();
    expect(await screen.findByText(/a newer approved revision replaced this one/i)).toBeVisible();
    expect(screen.getByRole('link', { name: 'revision 3' })).toHaveAttribute(
      'href',
      '/plans/revision-2',
    );
    expect(screen.queryByRole('heading', { name: 'Next action' })).not.toBeInTheDocument();
  });

  it('keeps the deployment manageable while a change waits, and offers changes to the newest approved revision', async () => {
    mockApi({
      revision: {
        governs_deployment: true,
        plan_revisions: [
          { id: 'revision-2', revision: 3, state: 'DRAFT' },
          { id: 'revision-1', revision: 2, state: 'APPROVED' },
        ],
      },
    });
    const { unmount } = renderPlan();
    expect(await screen.findByText(/a change to this plan is in progress/i)).toBeVisible();
    expect(await screen.findByRole('button', { name: 'Create deployment plan' })).toBeVisible();
    expect(screen.queryByText('Change requirements')).not.toBeInTheDocument();
    unmount();
    mockApi({
      revision: {
        governs_deployment: true,
        plan_revisions: [{ id: 'revision-1', revision: 2, state: 'APPROVED' }],
      },
    });
    renderPlan();
    expect(await screen.findByText('Change requirements')).toBeVisible();
    expect(
      screen.getByText(/anything deployed from this plan stays as it is/i),
    ).toBeInTheDocument();
  });

  it('lets an administrator confirm a plan whose build was lost, without a second build', async () => {
    mockApi({
      plans: [
        planRun({
          state: 'RECONCILIATION_REQUIRED',
          error_code: 'BUILD_START_RECONCILIATION_REQUIRED',
          artifact_id: null,
        }),
      ],
    });
    const user = userEvent.setup();
    renderPlan();
    await user.click(await screen.findByRole('button', { name: 'Check the plan’s status' }));
    await waitFor(() =>
      expect(posted('/api/v1/generated-plan-runs/run-1/reconcile-build')).toEqual(
        expect.objectContaining({ retrySafe: false }),
      ),
    );
  });

  it('checks or discards an attempt whose input may not have been saved', async () => {
    mockApi({
      plans: [
        planRun({
          state: 'RECONCILIATION_REQUIRED',
          error_code: 'INPUT_STAGE_RECONCILIATION_REQUIRED',
          artifact_id: null,
        }),
      ],
    });
    const user = userEvent.setup();
    renderPlan();
    await user.click(await screen.findByRole('button', { name: 'Discard this attempt' }));
    await waitFor(() =>
      expect(posted('/api/v1/generated-plan-runs/run-1/reconcile-input')).toEqual(
        expect.objectContaining({ body: { abandon_attempt: true } }),
      ),
    );
  });

  it('discards an interrupted plan write and leaves recovery to administrators', async () => {
    mockApi({
      plans: [
        planRun({
          state: 'RECONCILIATION_REQUIRED',
          error_code: 'PROPOSAL_GENERATION_RECONCILIATION_REQUIRED',
          artifact_id: null,
        }),
      ],
    });
    const user = userEvent.setup();
    const { unmount } = renderPlan();
    await user.click(await screen.findByRole('button', { name: 'Discard this attempt' }));
    await waitFor(() =>
      expect(posted('/api/v1/generated-plan-runs/run-1/reconcile-generation')).toEqual(
        expect.objectContaining({ body: { abandon_attempt: true } }),
      ),
    );
    unmount();
    auth.profile.user.role = 'developer';
    renderPlan();
    expect(
      await screen.findByText(/a workspace administrator can check it from this page/i),
    ).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Discard this attempt' })).not.toBeInTheDocument();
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
