import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/client';

const auth = vi.hoisted(() => ({
  profile: {
    user: { subject: 'developer', role: 'developer' as 'developer' | 'administrator' },
    workspace: { id: 'workspace-1', name: 'Founder workspace' },
  },
  api: { request: vi.fn() },
}));
const download = vi.hoisted(() => ({ json: vi.fn() }));
vi.mock('../auth/AuthContext', () => ({ useAuth: () => auth }));
vi.mock('../utils/downloadJson', () => ({ downloadJson: download.json }));

import ActivityPage from './ActivityPage';
import NewPlanPage from './NewPlanPage';
import PlanPage from './PlanPage';
import SettingsPage from './SettingsPage';

const review = {
  id: 'revision-1',
  plan_id: 'customer-plan-1',
  project_id: 'project-1',
  revision: 1,
  state: 'SUBMITTED',
  creator_subject: 'developer',
  content_digest: 'a'.repeat(64),
  content: {
    summary: { selected_profile: 'App Runner', why: 'Lowest-complexity viable profile' },
    resource_breakdown: [
      { name: 'Application', service: 'Managed application runtime', purpose: 'Managed compute' },
    ],
    security: ['Private customer data'],
    cost_estimate: { monthly_low: 20, monthly_high: 50, assumptions: ['Fixture estimate'] },
    observability: { prometheus: true, grafana: true },
    risks_and_limitations: ['Live deployment is not enabled'],
  },
};

const verifiedAwsConnection = {
  id: 'connection-1',
  display_name: 'AWS account 123456789012',
  account_id: '123456789012',
  setup_state: 'VERIFIED',
};

type RequestMock = (
  path: string,
  options?: { method?: string; body?: unknown },
) => Promise<unknown>;

/** Answers the combined Settings request from a mock of each separate list. */
function mockSettingsApi(answer: RequestMock) {
  const list = (path: string) => answer(path).catch(() => []);
  auth.api.request.mockImplementation(async (path: string, options?: { method?: string }) =>
    path === '/api/v1/workspace/settings'
      ? {
          members: await list('/api/v1/workspace/members'),
          invitations: await list('/api/v1/workspace/invitations'),
          credentials: await list('/api/v1/api-credentials'),
          usage: await list('/api/v1/usage'),
          data_lifecycle: await list('/api/v1/data-lifecycle'),
          support_tickets: await list('/api/v1/support/tickets'),
        }
      : answer(path, options),
  );
}

describe('customer workflows', () => {
  it('completes the supported repository-to-review planning contract', async () => {
    auth.profile.user.role = 'developer';
    let releaseInventory: (() => void) | undefined;
    const inventoryReady = new Promise<unknown>((resolve) => {
      releaseInventory = () => resolve([{ region: 'us-east-1' }]);
    });
    auth.api.request.mockImplementation((path: string) => {
      if (path === '/api/v1/github/connection')
        return Promise.resolve({
          execution: 'SIMULATED',
          installations: [{ id: 'install-1', account_login: 'demo', account_type: 'Organization' }],
        });
      if (path === '/api/v1/cloud-connections') return Promise.resolve([verifiedAwsConnection]);
      if (path.endsWith('/repositories'))
        return Promise.resolve([
          {
            full_name: 'example/support-api',
            html_url: 'https://github.com/example/support-api',
            default_branch: 'main',
          },
        ]);
      if (path.endsWith('/branches')) return Promise.resolve({ branches: ['main'] });
      if (path === '/api/v1/projects')
        return Promise.resolve({ id: 'project-1', name: 'project-1' });
      if (path.endsWith('/repository-discovery'))
        return Promise.resolve({
          compatibility: {
            status: 'SUPPORTED_LAYOUT_FOUND',
            supported_paths: ['Dockerfile'],
            limitations: [],
          },
          evidence: [],
        });
      if (path.endsWith('/inventory-snapshots')) return inventoryReady;
      if (path === '/api/v1/intents') return Promise.resolve({ id: 'intent-1' });
      if (path === '/api/v1/intents/intent-1/plans')
        return Promise.resolve({
          id: 'deployment-1',
          selected_architecture: { profile: 'App Runner', components: [] },
        });
      if (path === '/api/v1/deployment-plans/deployment-1/customer-review')
        return Promise.resolve({ ...review, state: 'DRAFT' });
      return Promise.reject(new Error(`Unexpected ${path}`));
    });
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route path="/" element={<NewPlanPage />} />
          <Route path="/plans/:revisionId" element={<div>Review opened</div>} />
        </Routes>
      </MemoryRouter>,
    );
    expect(await screen.findByRole('option', { name: 'example/support-api' })).toBeInTheDocument();
    await user.type(screen.getByRole('textbox', { name: 'Project name' }), 'Support API');
    await user.type(screen.getByRole('textbox', { name: 'AWS account ID' }), '123456789012');
    await user.click(screen.getByRole('button', { name: /analyze and create plan/i }));
    expect(await screen.findByText('Supported application layout: Dockerfile.')).toBeVisible();
    expect(screen.getByText('Discovering us-east-1 in your AWS account…')).toBeVisible();
    releaseInventory?.();
    expect(await screen.findByText('Review opened')).toBeInTheDocument();
    expect(auth.api.request).toHaveBeenCalledWith(
      '/api/v1/projects',
      expect.objectContaining({
        method: 'POST',
        body: expect.objectContaining({ name: 'Support API' }),
      }),
    );
    expect(auth.api.request).toHaveBeenCalledWith(
      '/api/v1/projects/project-1/repository-discovery',
      expect.objectContaining({ method: 'GET' }),
    );
    expect(auth.api.request).toHaveBeenCalledWith(
      '/api/v1/intents',
      expect.objectContaining({
        method: 'POST',
        idempotencyKey: expect.any(String),
        body: expect.objectContaining({
          project_id: 'project-1',
          cloud_connection_id: 'connection-1',
          source_repository: 'https://github.com/example/support-api',
          prompt: expect.stringContaining('average_rps=5; peak_rps=20'),
        }),
      }),
    );
  });

  it('explains organization plan limits and retry timing when planning is throttled', async () => {
    auth.profile.user.role = 'developer';
    auth.api.request.mockImplementation((path: string) => {
      if (path === '/api/v1/github/connection')
        return Promise.resolve({
          execution: 'SIMULATED',
          installations: [{ id: 'install-1', account_login: 'demo', account_type: 'Organization' }],
        });
      if (path === '/api/v1/cloud-connections') return Promise.resolve([verifiedAwsConnection]);
      if (path.endsWith('/repositories'))
        return Promise.resolve([
          {
            full_name: 'example/support-api',
            html_url: 'https://github.com/example/support-api',
            default_branch: 'main',
          },
        ]);
      if (path.endsWith('/branches')) return Promise.resolve({ branches: ['main'] });
      if (path === '/api/v1/projects') return Promise.resolve({ id: 'project-1' });
      if (path.endsWith('/repository-discovery'))
        return Promise.resolve({
          compatibility: { status: 'SUPPORTED_LAYOUT_FOUND', limitations: [] },
          evidence: [],
        });
      if (path.endsWith('/inventory-snapshots')) return Promise.resolve([{ region: 'us-east-1' }]);
      if (path === '/api/v1/intents') return Promise.resolve({ id: 'intent-1' });
      if (path === '/api/v1/intents/intent-1/plans')
        return Promise.reject(
          new ApiError('Plan generation is temporarily limited for this organization.', {
            status: 429,
            code: 'organization_rate_limited',
            retryAfterSeconds: 12,
            limitPerMinute: 5,
            burstAllowance: 2,
          }),
        );
      return Promise.reject(new Error(`Unexpected ${path}`));
    });
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route path="/" element={<NewPlanPage />} />
        </Routes>
      </MemoryRouter>,
    );

    await screen.findByRole('option', { name: 'example/support-api' });
    await user.type(screen.getByRole('textbox', { name: 'Project name' }), 'Support API');
    await user.type(screen.getByRole('textbox', { name: 'AWS account ID' }), '123456789012');
    await user.click(screen.getByRole('button', { name: /analyze and create plan/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Your organization can generate up to 5 plans per minute, with a burst allowance of 2. Try again in about 12 seconds. This request did not deploy or change your AWS infrastructure.',
    );
    expect(
      auth.api.request.mock.calls.filter(
        ([path, options]) => path.endsWith('/plans') && options?.method === 'POST',
      ),
    ).toHaveLength(1);
  });

  it('collects visible customer-friendly material requirements', async () => {
    auth.api.request.mockImplementation((path: string) => {
      if (path === '/api/v1/github/connection')
        return Promise.resolve({ execution: 'SIMULATED', installations: [] });
      if (path === '/api/v1/cloud-connections') return Promise.resolve([verifiedAwsConnection]);
      return Promise.resolve([]);
    });

    render(
      <MemoryRouter>
        <NewPlanPage />
      </MemoryRouter>,
    );

    expect(await screen.findByRole('heading', { name: 'Choose the closest fit' })).toBeVisible();
    expect(screen.getByRole('textbox', { name: 'Project name' })).toHaveAttribute(
      'maxlength',
      '64',
    );
    expect(screen.getByRole('textbox', { name: 'Project name' })).toBeRequired();
    expect(screen.queryByRole('combobox', { name: 'Cloud provider' })).not.toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'AWS account ID' })).toBeRequired();
    expect(screen.getByRole('combobox', { name: /expected usage/i })).toHaveValue('5');
    expect(screen.getByRole('combobox', { name: /peak pattern/i })).toHaveValue('4');
    expect(screen.getByRole('combobox', { name: /monthly budget/i })).toHaveValue('250');
    expect(screen.getByRole('combobox', { name: /product type/i })).toHaveValue('Web application');
    expect(screen.getByText(/no traffic forecast is required/i)).toBeInTheDocument();
  });

  it('offers only the currently available cloud provider', async () => {
    auth.api.request.mockImplementation((path: string) => {
      if (path === '/api/v1/github/connection')
        return Promise.resolve({ execution: 'SIMULATED', installations: [] });
      if (path === '/api/v1/cloud-connections') return Promise.resolve([]);
      return Promise.resolve([]);
    });
    render(
      <MemoryRouter>
        <NewPlanPage />
      </MemoryRouter>,
    );

    expect(await screen.findByRole('textbox', { name: 'AWS account ID' })).toBeInTheDocument();
    expect(screen.queryByText(/coming soon/i)).not.toBeInTheDocument();
  });

  it('routes account setup from Create Plan into Connections', async () => {
    auth.api.request.mockImplementation((path: string, options?: { method?: string }) => {
      if (path === '/api/v1/github/connection')
        return Promise.resolve({ execution: 'SIMULATED', installations: [] });
      if (path === '/api/v1/cloud-connections' && options?.method === 'POST')
        return Promise.resolve({ id: 'connection-2', setup_state: 'PENDING' });
      if (path === '/api/v1/cloud-connections') return Promise.resolve([]);
      if (path === '/api/v1/cloud-connections/connection-2/aws-quick-create')
        return Promise.resolve({
          quick_create_url: 'https://console.aws.amazon.com/cloudformation',
        });
      return Promise.reject(new Error(`Unexpected ${path}`));
    });
    const open = vi.spyOn(window, 'open').mockImplementation(() => null);
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <NewPlanPage />
      </MemoryRouter>,
    );

    await user.type(await screen.findByRole('textbox', { name: 'AWS account ID' }), '123456789012');
    await user.click(screen.getByRole('button', { name: 'Connect Account' }));

    expect(auth.api.request).not.toHaveBeenCalledWith(
      '/api/v1/cloud-connections',
      expect.objectContaining({ method: 'POST' }),
    );
    expect(open).not.toHaveBeenCalled();
    open.mockRestore();
  });

  it('explains an unworkable budget in plain English and keeps technical detail optional', async () => {
    auth.api.request.mockImplementation((path: string) => {
      if (path === '/api/v1/github/connection')
        return Promise.resolve({ execution: 'SIMULATED', installations: [] });
      if (path === '/api/v1/cloud-connections') return Promise.resolve([verifiedAwsConnection]);
      if (path.startsWith('/api/v1/github/public-repository?'))
        return Promise.resolve({
          full_name: 'example/support-api',
          html_url: 'https://github.com/example/support-api',
          default_branch: 'main',
          branches: ['main'],
        });
      if (path === '/api/v1/projects') return Promise.resolve({ id: 'project-1' });
      if (path.endsWith('/repository-discovery'))
        return Promise.resolve({
          compatibility: { status: 'SUPPORTED_LAYOUT_FOUND', limitations: [] },
          evidence: [],
        });
      if (path.endsWith('/inventory-snapshots')) return Promise.resolve([{ region: 'us-east-1' }]);
      if (path === '/api/v1/intents') return Promise.resolve({ id: 'intent-1' });
      if (path.endsWith('/plans'))
        return Promise.reject(
          new Error(
            'no viable architecture: estimated upper cost including required Prometheus/Grafana monitoring exceeds the hard monthly budget',
          ),
        );
      return Promise.reject(new Error(`Unexpected ${path}`));
    });
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <NewPlanPage />
      </MemoryRouter>,
    );
    await user.click(await screen.findByRole('button', { name: 'Public GitHub URL' }));
    await user.type(
      screen.getByRole('textbox', { name: 'Public GitHub repository' }),
      'https://github.com/example/support-api',
    );
    await user.click(screen.getByRole('button', { name: 'Check repository' }));
    await user.selectOptions(screen.getByRole('combobox', { name: 'Monthly budget' }), '100');
    await user.type(screen.getByRole('textbox', { name: 'Project name' }), 'Support API');
    await user.type(screen.getByRole('textbox', { name: 'AWS account ID' }), '123456789012');
    await user.click(await screen.findByRole('button', { name: /analyze and create plan/i }));
    expect(await screen.findByText('This plan needs a larger budget.')).toBeInTheDocument();
    expect(screen.getByText(/choose \$250 or more, then try again/i)).toBeInTheDocument();
    expect(screen.getByText('Technical details')).toBeInTheDocument();
  });

  it('explains that unrelated requests are out of scope without showing a generic planning failure', async () => {
    auth.api.request.mockImplementation((path: string) => {
      if (path === '/api/v1/github/connection')
        return Promise.resolve({ execution: 'SIMULATED', installations: [] });
      if (path === '/api/v1/cloud-connections') return Promise.resolve([verifiedAwsConnection]);
      if (path.startsWith('/api/v1/github/public-repository?'))
        return Promise.resolve({
          full_name: 'example/support-api',
          html_url: 'https://github.com/example/support-api',
          default_branch: 'main',
          branches: ['main'],
        });
      if (path === '/api/v1/projects') return Promise.resolve({ id: 'project-1' });
      if (path.endsWith('/repository-discovery'))
        return Promise.resolve({
          compatibility: { status: 'SUPPORTED_LAYOUT_FOUND', limitations: [] },
          evidence: [],
        });
      if (path.endsWith('/inventory-snapshots')) return Promise.resolve([{ region: 'us-east-1' }]);
      if (path === '/api/v1/intents')
        return Promise.reject(
          new Error(
            'DavDeploy helps plan and manage AWS infrastructure for software workloads. It cannot answer general questions or provide stock or investment advice. Describe the application or workload you want to deploy.',
          ),
        );
      return Promise.reject(new Error(`Unexpected ${path}`));
    });
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <NewPlanPage />
      </MemoryRouter>,
    );
    await user.click(await screen.findByRole('button', { name: 'Public GitHub URL' }));
    await user.type(
      screen.getByRole('textbox', { name: 'Public GitHub repository' }),
      'https://github.com/example/support-api',
    );
    await user.click(screen.getByRole('button', { name: 'Check repository' }));
    await user.type(screen.getByRole('textbox', { name: 'Project name' }), 'Support API');
    await user.type(screen.getByRole('textbox', { name: 'AWS account ID' }), '123456789012');
    await user.clear(screen.getByRole('textbox', { name: /desired outcome/i }));
    await user.type(
      screen.getByRole('textbox', { name: /desired outcome/i }),
      'Should I buy a particular stock this week?',
    );
    await user.click(await screen.findByRole('button', { name: /analyze and create plan/i }));

    expect(
      await screen.findByText("This request is outside DavDeploy's scope."),
    ).toBeInTheDocument();
    expect(screen.getByText(/not general questions or investment advice/i)).toBeInTheDocument();
    expect(screen.queryByText('Technical details')).not.toBeInTheDocument();
    expect(auth.api.request.mock.calls.map(([path]) => path)).not.toContain(
      '/api/v1/intents/intent-1/plans',
    );
  });

  it('verifies and plans from a customer-selected public repository', async () => {
    auth.profile.user.role = 'administrator';
    auth.api.request.mockImplementation((path: string) => {
      if (path === '/api/v1/github/connection')
        return Promise.resolve({ execution: 'SIMULATED', installations: [] });
      if (path === '/api/v1/cloud-connections') return Promise.resolve([verifiedAwsConnection]);
      if (path.startsWith('/api/v1/github/public-repository?'))
        return Promise.resolve({
          full_name: 'Bepoadewale/ai-platform-control-plane',
          html_url: 'https://github.com/Bepoadewale/ai-platform-control-plane',
          default_branch: 'main',
          branches: ['main'],
          execution: 'EXECUTED_PUBLIC_READ_ONLY',
        });
      if (path === '/api/v1/projects')
        return Promise.resolve({ id: 'public-project', name: 'public-project' });
      if (path.endsWith('/repository-discovery'))
        return Promise.resolve({
          compatibility: { status: 'SUPPORTED_LAYOUT_FOUND', limitations: [] },
          evidence: [],
        });
      if (path.endsWith('/inventory-snapshots')) return Promise.resolve([{ region: 'us-east-1' }]);
      if (path === '/api/v1/intents') return Promise.resolve({ id: 'public-intent' });
      if (path === '/api/v1/intents/public-intent/plans')
        return Promise.resolve({
          id: 'public-deployment-plan',
          selected_architecture: { profile: 'AWS Lambda API', components: [] },
        });
      if (path === '/api/v1/deployment-plans/public-deployment-plan/customer-review')
        return Promise.resolve({ ...review, state: 'DRAFT' });
      return Promise.reject(new Error(`Unexpected ${path}`));
    });
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route path="/" element={<NewPlanPage />} />
          <Route path="/plans/:revisionId" element={<div>Public review opened</div>} />
        </Routes>
      </MemoryRouter>,
    );

    await user.click(await screen.findByRole('button', { name: 'Public GitHub URL' }));
    await user.type(
      screen.getByRole('textbox', { name: 'Public GitHub repository' }),
      'https://github.com/Bepoadewale/ai-platform-control-plane',
    );
    await user.click(screen.getByRole('button', { name: 'Check repository' }));
    expect(
      await screen.findByText('Bepoadewale/ai-platform-control-plane verified read-only'),
    ).toBeInTheDocument();
    await user.type(screen.getByRole('textbox', { name: 'Project name' }), 'AI Control Plane');
    await user.type(screen.getByRole('textbox', { name: 'AWS account ID' }), '123456789012');
    await user.click(screen.getByRole('button', { name: /analyze and create plan/i }));

    expect(await screen.findByText('Public review opened')).toBeInTheDocument();
    expect(auth.api.request).toHaveBeenCalledWith(
      '/api/v1/projects',
      expect.objectContaining({
        body: expect.objectContaining({
          repository_url: 'https://github.com/Bepoadewale/ai-platform-control-plane',
          repository_branch: 'main',
        }),
      }),
    );
  });

  it('stops on an unsupported repository layout before any customer AWS reads', async () => {
    auth.profile.user.role = 'administrator';
    auth.api.request.mockImplementation((path: string) => {
      if (path === '/api/v1/github/connection')
        return Promise.resolve({ execution: 'SIMULATED', installations: [] });
      if (path === '/api/v1/cloud-connections') return Promise.resolve([verifiedAwsConnection]);
      if (path.startsWith('/api/v1/github/public-repository?'))
        return Promise.resolve({
          full_name: 'example/unsupported',
          html_url: 'https://github.com/example/unsupported',
          default_branch: 'main',
          branches: ['main'],
          execution: 'EXECUTED_PUBLIC_READ_ONLY',
        });
      if (path === '/api/v1/projects')
        return Promise.resolve({ id: 'unsupported-project', name: 'unsupported-project' });
      if (path.endsWith('/repository-discovery'))
        return Promise.resolve({
          compatibility: {
            status: 'UNSUPPORTED_LAYOUT',
            limitations: [
              'Use a root Dockerfile, index.py, index.html, or package.json with a build script.',
            ],
          },
          evidence: [],
        });
      return Promise.reject(new Error(`Unexpected ${path}`));
    });
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route path="/" element={<NewPlanPage />} />
        </Routes>
      </MemoryRouter>,
    );

    await user.click(await screen.findByRole('button', { name: 'Public GitHub URL' }));
    await user.type(
      screen.getByRole('textbox', { name: 'Public GitHub repository' }),
      'https://github.com/example/unsupported',
    );
    await user.click(screen.getByRole('button', { name: 'Check repository' }));
    await user.type(screen.getByRole('textbox', { name: 'Project name' }), 'Unsupported App');
    await user.type(screen.getByRole('textbox', { name: 'AWS account ID' }), '123456789012');
    await user.click(screen.getByRole('button', { name: /analyze and create plan/i }));

    expect(await screen.findByText('This repository layout is not supported yet.')).toBeVisible();
    expect(
      auth.api.request.mock.calls.some(([path]) => path.includes('/inventory-snapshots')),
    ).toBe(false);
    expect(auth.api.request.mock.calls.some(([path]) => path.endsWith('/intents'))).toBe(false);
  });

  it('submits an exact-digest administrator approval and reports backend success', async () => {
    auth.profile.user.role = 'administrator';
    auth.api.request.mockImplementation((path: string, options?: { method?: string }) => {
      if (options?.method === 'POST') return Promise.resolve({ ...review, state: 'APPROVED' });
      return Promise.resolve(review);
    });
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/plans/revision-1']}>
        <Routes>
          <Route path="/plans/:revisionId" element={<PlanPage />} />
        </Routes>
      </MemoryRouter>,
    );
    await screen.findByRole('button', { name: /approve exact digest/i });
    expect(screen.queryByText('Lowest-complexity viable profile')).not.toBeInTheDocument();
    await user.click(await screen.findByRole('button', { name: /approve exact digest/i }));
    await waitFor(() =>
      expect(auth.api.request).toHaveBeenCalledWith(
        '/api/v1/customer-plan-revisions/revision-1/decisions',
        expect.objectContaining({
          method: 'POST',
          body: { decision: 'APPROVED', content_digest: 'a'.repeat(64) },
        }),
      ),
    );
    expect(await screen.findByText(/approval persisted/i)).toBeInTheDocument();
  });

  it('keeps a failed plan decision visible and understandable', async () => {
    auth.profile.user.role = 'administrator';
    auth.api.request.mockImplementation((_path: string, options?: { method?: string }) => {
      if (options?.method === 'POST')
        return Promise.reject(new Error('The plan changed. Refresh it first.'));
      return Promise.resolve(review);
    });
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/plans/revision-1']}>
        <Routes>
          <Route path="/plans/:revisionId" element={<PlanPage />} />
        </Routes>
      </MemoryRouter>,
    );

    await user.click(await screen.findByRole('button', { name: /approve exact digest/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The plan changed. Refresh it first.',
    );
  });

  it('keeps plan evidence compact until a reviewer chooses to read details', async () => {
    auth.profile.user.role = 'developer';
    auth.api.request.mockResolvedValue({
      ...review,
      state: 'DRAFT',
      content: {
        ...review.content,
        application_analysis: { repository: 'example/support-api', workload: 'API' },
      },
    });
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/plans/revision-1']}>
        <Routes>
          <Route path="/plans/:revisionId" element={<PlanPage />} />
        </Routes>
      </MemoryRouter>,
    );

    const applicationDetails = (await screen.findByText('Interpreted requirements')).closest(
      'details',
    );
    expect(applicationDetails).not.toHaveAttribute('open');
    expect(screen.getAllByText('Read details')).toHaveLength(5);
    await user.click(screen.getAllByText('Read details')[0]);
    expect(applicationDetails).toHaveAttribute('open');
    expect(screen.getByText('example/support-api')).toBeVisible();
    await user.click(screen.getAllByRole('button', { name: 'Close details' })[0]);
    expect(applicationDetails).not.toHaveAttribute('open');
  });

  it('shows one truthful progress path after approval and hides pilot controls', async () => {
    auth.api.request.mockResolvedValue({ ...review, state: 'APPROVED' });
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/plans/revision-1']}>
        <Routes>
          <Route path="/plans/:revisionId" element={<PlanPage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByRole('heading', { name: 'Approval status' })).toBeInTheDocument();
    expect(await screen.findByText('Approved. No deployment has started.')).toBeInTheDocument();
    expect(screen.getByText(/approval does not start deployment/i)).toBeInTheDocument();
    expect(screen.queryByText('Terraform plan')).not.toBeInTheDocument();
    expect(screen.queryByText('Application health')).not.toBeInTheDocument();
    expect(screen.queryByText('Teardown')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Find this plan later' })).toHaveAttribute(
      'href',
      '/history',
    );
    expect(screen.queryByRole('button', { name: 'Queue local dry-run' })).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Apply reviewed deployment' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Create reviewed destroy plan' }),
    ).not.toBeInTheDocument();
    const runHistoryPath =
      '/api/v1/projects/project-1/generated-plan-runs?revision_id=revision-1&limit=10';
    await waitFor(() =>
      expect(
        auth.api.request.mock.calls.filter(([path]) => path === runHistoryPath).length,
      ).toBeGreaterThan(0),
    );
    const runHistoryCallsBeforeRefresh = auth.api.request.mock.calls.filter(
      ([path]) => path === runHistoryPath,
    ).length;
    await user.click(screen.getByRole('button', { name: 'Refresh status' }));
    await waitFor(() =>
      expect(
        auth.api.request.mock.calls.filter(([path]) => path === runHistoryPath).length,
      ).toBeGreaterThan(runHistoryCallsBeforeRefresh),
    );
  });

  it('retrieves Nova status for this exact revision and labels a ready plan as unapplied', async () => {
    auth.api.request.mockImplementation((path: string) => {
      if (path === '/api/v1/customer-plan-revisions/revision-1')
        return Promise.resolve({ ...review, state: 'APPROVED' });
      if (path === '/api/v1/projects/project-1/generated-plan-runs?revision_id=revision-1&limit=10')
        return Promise.resolve({
          project_id: 'project-1',
          items: [
            {
              id: 'run-1',
              project_id: 'project-1',
              revision_id: 'revision-1',
              revision_sha256: 'a'.repeat(64),
              proposal_sha256: 'b'.repeat(64),
              state: 'PLAN_READY_REVIEW_ONLY',
              plan_title: 'Support API',
              revision_number: 1,
            },
          ],
          next_cursor: null,
        });
      if (
        path ===
        '/api/v1/projects/project-1/generated-plan-apply-runs?revision_id=revision-1&limit=10'
      )
        return Promise.resolve({ project_id: 'project-1', items: [], next_cursor: null });
      return Promise.reject(new Error(`Unexpected ${path}`));
    });
    render(
      <MemoryRouter initialEntries={['/plans/revision-1']}>
        <Routes>
          <Route path="/plans/:revisionId" element={<PlanPage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(
      await screen.findByText('Terraform plan is ready for review. It has not been applied.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Plan created; costed review is still needed')).toBeInTheDocument();
    expect(
      screen.getByText(/cost review and final approval are separate steps/i),
    ).toBeInTheDocument();
    expect(screen.getByText('Nova plan request · revision 1')).toBeInTheDocument();
    const stageDisclosure = screen.getByText('View all deployment stages');
    const stageDetails = stageDisclosure.closest('details');
    expect(stageDetails).not.toHaveAttribute('open');
    await userEvent.setup().click(stageDisclosure);
    expect(stageDetails).toHaveAttribute('open');
    const progress = await screen.findByRole('list', { name: 'Deployment progress' });
    const steps = within(progress).getAllByRole('listitem');
    expect(steps[0]).toHaveTextContent('Administrator approval');
    expect(within(steps[0]).getByText('Complete')).toBeInTheDocument();
    expect(steps[1]).toHaveTextContent('Terraform plan');
    expect(within(steps[1]).getByText('Complete')).toBeInTheDocument();
    expect(steps[2]).toHaveTextContent('Deployment');
    expect(within(steps[2]).getByText('Not started')).toBeInTheDocument();
    expect(steps[3]).toHaveTextContent('Application health');
    expect(within(steps[3]).getByText('Not started')).toBeInTheDocument();
    expect(steps[4]).toHaveTextContent('Teardown');
    expect(within(steps[4]).getByText('Not started')).toBeInTheDocument();
    expect(
      screen.getByText(/not started.*informational.*action is available/i),
    ).toBeInTheDocument();
    expect(auth.api.request).toHaveBeenCalledWith(
      '/api/v1/projects/project-1/generated-plan-runs?revision_id=revision-1&limit=10',
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
  });

  it('shows a healthy exact-plan deployment with its health result', async () => {
    const applyHistoryPath =
      '/api/v1/projects/project-1/generated-plan-apply-runs?revision_id=revision-1&limit=10';
    auth.api.request.mockImplementation((path: string) => {
      if (path === '/api/v1/customer-plan-revisions/revision-1')
        return Promise.resolve({ ...review, state: 'APPROVED' });
      if (path === applyHistoryPath)
        return Promise.resolve({
          project_id: 'project-1',
          items: [
            {
              id: 'apply-1',
              project_id: 'project-1',
              revision_id: 'revision-1',
              revision_number: 1,
              source_plan_run_id: 'plan-run-1',
              artifact_id: 'artifact-1',
              plan_title: 'Support API',
              plan_mode: 'apply',
              state: 'APPLIED_HEALTHY',
              endpoint: 'https://d1abcdef234567.cloudfront.net',
            },
          ],
          next_cursor: null,
        });
      if (path === '/api/v1/projects/project-1/generated-plan-runs?revision_id=revision-1&limit=10')
        return Promise.resolve({
          project_id: 'project-1',
          items: [
            {
              id: 'run-1',
              project_id: 'project-1',
              revision_id: 'revision-1',
              revision_sha256: 'a'.repeat(64),
              proposal_sha256: 'b'.repeat(64),
              state: 'PLAN_READY_REVIEW_ONLY',
              artifact_id: 'artifact-1',
              plan_title: 'Support API',
              revision_number: 1,
            },
          ],
          next_cursor: null,
        });
      return Promise.reject(new Error(`Unexpected ${path}`));
    });
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/plans/revision-1']}>
        <Routes>
          <Route path="/plans/:revisionId" element={<PlanPage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByText('Deployed. Health checks passed.')).toBeInTheDocument();
    expect(screen.getByText('Deployed and healthy')).toBeInTheDocument();
    const live = screen.getByRole('link', { name: 'https://d1abcdef234567.cloudfront.net' });
    expect(live).toHaveAttribute('href', 'https://d1abcdef234567.cloudfront.net');
    expect(live).toHaveAttribute('rel', 'noopener noreferrer');
    await user.click(screen.getByText('View all deployment stages'));
    const progress = screen.getByRole('list', { name: 'Deployment progress' });
    const steps = within(progress).getAllByRole('listitem');
    expect(steps[2]).toHaveTextContent('Deployment');
    expect(steps[2]).toHaveTextContent('Complete');
    expect(steps[3]).toHaveTextContent('Application health');
    expect(steps[3]).toHaveTextContent('Healthy');
    expect(steps[3]).toHaveTextContent('every health check passed');
    expect(steps[4]).toHaveTextContent('Teardown');
    expect(steps[4]).toHaveTextContent('Not started');
    expect(auth.api.request).toHaveBeenCalledWith(
      applyHistoryPath,
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
  });

  it('does not claim apply has not started when exact apply status cannot be loaded', async () => {
    auth.api.request.mockImplementation((path: string) => {
      if (path === '/api/v1/customer-plan-revisions/revision-1')
        return Promise.resolve({ ...review, state: 'APPROVED' });
      if (path === '/api/v1/projects/project-1/generated-plan-runs?revision_id=revision-1&limit=10')
        return Promise.resolve({
          project_id: 'project-1',
          items: [
            {
              id: 'run-1',
              project_id: 'project-1',
              revision_id: 'revision-1',
              revision_sha256: 'a'.repeat(64),
              proposal_sha256: 'b'.repeat(64),
              state: 'PLAN_READY_REVIEW_ONLY',
              plan_title: 'Support API',
              revision_number: 1,
            },
          ],
          next_cursor: null,
        });
      if (
        path ===
        '/api/v1/projects/project-1/generated-plan-apply-runs?revision_id=revision-1&limit=10'
      )
        return Promise.reject(new Error('status unavailable'));
      return Promise.reject(new Error(`Unexpected ${path}`));
    });
    render(
      <MemoryRouter initialEntries={['/plans/revision-1']}>
        <Routes>
          <Route path="/plans/:revisionId" element={<PlanPage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByText('Apply status could not be confirmed')).toBeInTheDocument();
    expect(
      screen.getByText(/cannot tell whether an apply has started or finished/i),
    ).toBeInTheDocument();
    expect(screen.queryByText('Approved. No deployment has started.')).not.toBeInTheDocument();
    await userEvent.setup().click(screen.getByText('View all deployment stages'));
    const progress = screen.getByRole('list', { name: 'Deployment progress' });
    const steps = within(progress).getAllByRole('listitem');
    expect(steps[2]).toHaveTextContent('Needs attention');
    expect(steps[2]).toHaveTextContent('Apply status could not be loaded');
    expect(steps[3]).toHaveTextContent('Unavailable');
  });

  it('exports a customer plan summary without internal revision records', async () => {
    download.json.mockClear();
    auth.api.request.mockResolvedValue({
      ...review,
      state: 'APPROVED',
      local_executions: [{ id: 'local-run-1' }],
      cloud_execution_runs: [{ id: 'internal-run-1' }],
    });
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/plans/revision-1']}>
        <Routes>
          <Route path="/plans/:revisionId" element={<PlanPage />} />
        </Routes>
      </MemoryRouter>,
    );

    await user.click(await screen.findByRole('button', { name: 'Download plan evidence' }));
    expect(download.json).toHaveBeenCalledWith(
      'davdeploy-plan-revision-1.json',
      expect.objectContaining({
        export_type: 'customer-plan-summary',
        plan: expect.objectContaining({ revision: 1, title: 'App Runner' }),
      }),
    );
    const exported = JSON.stringify(download.json.mock.calls[0]);
    expect(exported).not.toContain('creator_subject');
    expect(exported).not.toContain('local_executions');
    expect(exported).not.toContain('internal-run-1');
    expect(exported).not.toContain('content_digest');
  });

  it('shows recorded apply and teardown evidence without claiming health or absence', async () => {
    auth.api.request.mockResolvedValue({
      ...review,
      state: 'APPROVED',
      terraform_plan_reviews: [{ id: 'plan-review-1', state: 'AUTHENTICATED_PLAN_REVIEWED' }],
      cloud_execution_runs: [
        {
          id: 'apply-1',
          mode: 'AUTHENTICATED_APP_RUNNER_APPLY',
          state: 'SUCCEEDED_AWAITING_OBSERVATION',
        },
        {
          id: 'destroy-1',
          mode: 'AUTHENTICATED_APP_RUNNER_DESTROY',
          state: 'SUCCEEDED_AWAITING_OBSERVATION',
        },
      ],
    });
    render(
      <MemoryRouter initialEntries={['/plans/revision-1']}>
        <Routes>
          <Route path="/plans/:revisionId" element={<PlanPage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(
      await screen.findByText(
        'A customer-account plan review was recorded. Final costed approval is still required.',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Apply finished. Application health has not been verified.'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('No independent health result is attached to this record.'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Destroy finished. Resource absence has not been verified.'),
    ).toBeInTheDocument();
  });

  it('does not say operations are idle while apply or teardown is running', async () => {
    auth.api.request.mockResolvedValue({
      ...review,
      state: 'APPROVED',
      cloud_execution_runs: [
        { id: 'apply-1', mode: 'AUTHENTICATED_APP_RUNNER_APPLY', state: 'RUNNING' },
        { id: 'destroy-1', mode: 'AUTHENTICATED_APP_RUNNER_DESTROY', state: 'IN_PROGRESS' },
      ],
    });
    render(
      <MemoryRouter initialEntries={['/plans/revision-1']}>
        <Routes>
          <Route path="/plans/:revisionId" element={<PlanPage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByText('Teardown in progress')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Resources may still exist while deletion runs. Do not assume teardown is complete yet.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('Deployment is in progress.')).toBeInTheDocument();
    expect(screen.queryByText(/nothing is being deployed/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/no resources are being deleted/i)).not.toBeInTheDocument();
  });

  it('shows an active deployment as in progress instead of idle', async () => {
    auth.api.request.mockResolvedValue({
      ...review,
      state: 'APPROVED',
      cloud_execution_runs: [
        { id: 'apply-1', mode: 'AUTHENTICATED_APP_RUNNER_APPLY', state: 'RUNNING' },
      ],
    });
    render(
      <MemoryRouter initialEntries={['/plans/revision-1']}>
        <Routes>
          <Route path="/plans/:revisionId" element={<PlanPage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByText('Deployment in progress')).toBeInTheDocument();
    expect(
      screen.getByText(
        'The recorded deployment operation is still running. Application health has not been confirmed.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(/nothing is being deployed/i)).not.toBeInTheDocument();
  });

  it('directs failed lifecycle operations to customer support instead of hidden technical records', async () => {
    auth.api.request.mockResolvedValue({
      ...review,
      state: 'APPROVED',
      cloud_execution_runs: [
        { id: 'apply-1', mode: 'AUTHENTICATED_APP_RUNNER_APPLY', state: 'FAILED' },
      ],
    });
    render(
      <MemoryRouter initialEntries={['/plans/revision-1']}>
        <Routes>
          <Route path="/plans/:revisionId" element={<PlanPage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByText('An operation needs attention')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Contact workspace support' })).toHaveAttribute(
      'href',
      '/settings',
    );
    expect(screen.queryByText(/technical records|evidence inventory/i)).not.toBeInTheDocument();
  });

  it('groups audit evidence and exposes inspectable event detail', async () => {
    download.json.mockClear();
    auth.api.request.mockResolvedValue({
      total: 2,
      next_cursor: null,
      items: [
        {
          id: 'event-1',
          action: 'plan_submitted',
          at: '2026-10-16T12:00:00Z',
          actor_subject: 'developer',
          entity_type: 'plan',
          metadata: { digest: 'abc', project_name: 'Payments', environment: 'production' },
        },
        {
          id: 'event-2',
          action: 'plan_created',
          at: '2026-10-16T10:00:00Z',
          actor_subject: 'developer',
          entity_type: 'plan',
          metadata: { project_name: 'Analytics', environment: 'staging' },
        },
      ],
    });
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <ActivityPage />
      </MemoryRouter>,
    );
    await user.click(await screen.findByRole('button', { name: /plan submitted/i }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByRole('heading', { name: /plan submitted/i })).toBeInTheDocument();
    expect(within(dialog).getByText('Payments')).toBeInTheDocument();
    expect(within(dialog).queryByText('developer')).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Close' }));

    await user.selectOptions(screen.getByLabelText('Project'), 'Payments');
    await user.selectOptions(screen.getByLabelText('Environment'), 'production');
    expect(screen.queryByRole('button', { name: /plan created/i })).not.toBeInTheDocument();
    const downloadButton = screen.getByRole('button', { name: 'Download activity summary' });
    expect(downloadButton).toBeEnabled();
    await user.click(downloadButton);
    const exported = JSON.stringify(download.json.mock.calls[0]);
    expect(exported).not.toContain('actor_subject');
    expect(exported).not.toContain('developer');
    expect(exported).not.toContain('event-1');
  });

  it('loads older activity a page at a time and can retry', async () => {
    const event = (id: string, action: string) => ({ id, action, at: '2026-10-16T12:00:00Z' });
    let failures = 1;
    auth.api.request.mockReset();
    auth.api.request.mockImplementation((path: string) => {
      if (path === '/api/v1/workspace/activity?limit=100')
        return Promise.resolve({
          total: 3,
          items: [event('3', 'newest_event'), event('2', 'middle_event')],
          next_cursor: '2',
        });
      if (path === '/api/v1/workspace/activity?limit=100&cursor=2') {
        if (failures-- > 0) return Promise.reject(new Error('offline'));
        return Promise.resolve({
          total: 3,
          items: [event('1', 'oldest_event')],
          next_cursor: null,
        });
      }
      return Promise.reject(new Error(`Unexpected ${path}`));
    });
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <ActivityPage />
      </MemoryRouter>,
    );
    const more = await screen.findByRole('button', { name: 'Show older activity (1 left)' });
    expect(screen.getByText(/cover the 2 newest events/)).toBeInTheDocument();
    await user.click(more);
    expect(await screen.findByRole('alert')).toHaveTextContent('Unable to load older activity');
    await user.click(screen.getByRole('button', { name: 'Show older activity (1 left)' }));
    expect(await screen.findByRole('button', { name: /oldest event/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /newest event/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /show older/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('opens settings with one request', async () => {
    auth.profile.user.role = 'administrator';
    auth.api.request.mockReset();
    mockSettingsApi(() => Promise.resolve([]));
    render(
      <MemoryRouter>
        <SettingsPage />
      </MemoryRouter>,
    );
    expect(await screen.findByText('Metered product activity')).toBeInTheDocument();
    expect(auth.api.request.mock.calls.map(([path]) => path)).toEqual([
      '/api/v1/workspace/settings',
    ]);
  });

  it('records a support request without claiming it sends an email', async () => {
    auth.profile.user.role = 'developer';
    mockSettingsApi((path: string, options?: { method?: string }) => {
      if (path.endsWith('/members'))
        return Promise.resolve([{ subject: 'developer', role: 'developer' }]);
      if (path.endsWith('/usage')) return Promise.resolve({});
      if (path === '/api/v1/support/tickets' && !options?.method) return Promise.resolve([]);
      if (path === '/api/v1/support/tickets' && options?.method === 'POST')
        return Promise.resolve({ id: 'support-1', state: 'OPEN' });
      return Promise.reject(new Error(`Unexpected ${path}`));
    });
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <SettingsPage />
      </MemoryRouter>,
    );

    await screen.findByRole('heading', { name: 'Support requests' });
    await user.type(screen.getByLabelText('Subject'), 'Need help with a plan');
    await user.type(screen.getByLabelText('Details'), 'The review needs clarification.');
    await user.click(screen.getByRole('button', { name: 'Record support request' }));

    await waitFor(() =>
      expect(auth.api.request).toHaveBeenCalledWith(
        '/api/v1/support/tickets',
        expect.objectContaining({
          method: 'POST',
          body: { subject: 'Need help with a plan', body: 'The review needs clarification.' },
        }),
      ),
    );
    expect(screen.getByRole('link', { name: 'Email support instead' })).toHaveAttribute(
      'href',
      'mailto:support@davdeploy.tech',
    );
    expect(await screen.findByRole('status')).toHaveTextContent('recorded as open');
  });

  it('lets workspace support managers update a ticket status without exposing another workspace', async () => {
    auth.profile.user.role = 'administrator';
    mockSettingsApi((path: string, options?: { method?: string }) => {
      if (path.endsWith('/members')) return Promise.resolve([]);
      if (path.endsWith('/workspace/invitations')) return Promise.resolve([]);
      if (path.endsWith('/usage')) return Promise.resolve({});
      if (path === '/api/v1/data-lifecycle') return Promise.resolve([]);
      if (path === '/api/v1/support/tickets' && !options?.method)
        return Promise.resolve([
          {
            id: 'support-1',
            subject: 'Need plan help',
            body: 'Please review the plan.',
            state: 'OPEN',
            created_by_subject: 'developer',
          },
        ]);
      if (path === '/api/v1/support/tickets/support-1' && options?.method === 'PATCH')
        return Promise.resolve({ id: 'support-1', state: 'RESOLVED' });
      return Promise.reject(new Error(`Unexpected ${path}`));
    });
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <SettingsPage />
      </MemoryRouter>,
    );

    await user.selectOptions(await screen.findByLabelText('Status for Need plan help'), 'RESOLVED');
    await waitFor(() =>
      expect(auth.api.request).toHaveBeenCalledWith(
        '/api/v1/support/tickets/support-1',
        expect.objectContaining({ method: 'PATCH', body: { state: 'RESOLVED' } }),
      ),
    );
  });

  it('requires an explicit typed confirmation before a deletion request is processed', async () => {
    auth.profile.user.role = 'administrator';
    let requests: Array<{
      id: string;
      request_type: 'EXPORT' | 'DELETE';
      state: string;
      confirmation_phrase?: string;
    }> = [];
    mockSettingsApi((path: string, options?: { method?: string; body?: unknown }) => {
      if (path.endsWith('/members') || path.endsWith('/workspace/invitations'))
        return Promise.resolve([]);
      if (path.endsWith('/usage')) return Promise.resolve({});
      if (path === '/api/v1/data-lifecycle' && !options?.method) return Promise.resolve(requests);
      if (path === '/api/v1/data-lifecycle' && options?.method === 'POST') {
        requests = [
          {
            id: 'request-1',
            request_type: 'DELETE',
            state: 'AWAITING_CONFIRMATION',
            confirmation_phrase: 'DELETE Example workspace',
          },
        ];
        return Promise.resolve(requests[0]);
      }
      if (path.endsWith('/confirm-delete') && options?.method === 'POST') {
        return Promise.resolve({ id: 'request-1', request_type: 'DELETE', state: 'CONFIRMED' });
      }
      if (path === '/api/v1/support/tickets') return Promise.resolve([]);
      return Promise.reject(new Error(`Unexpected ${path}`));
    });
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <SettingsPage />
      </MemoryRouter>,
    );

    await user.click(await screen.findByRole('button', { name: 'Request data deletion' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Review the deletion scope');
    expect(await screen.findByText(/Data deletion:/)).toBeInTheDocument();
    expect(screen.getAllByText('AWAITING CONFIRMATION').length).toBeGreaterThan(0);
    expect(
      screen.getByText(/Customer AWS resources and GitHub App installations are not removed/),
    ).toBeInTheDocument();
    const confirm = screen.getByRole('button', { name: 'Confirm workspace deletion' });
    expect(confirm).toBeDisabled();
    await user.type(
      screen.getByLabelText(/Type DELETE Example workspace to confirm/),
      'DELETE Example workspace',
    );
    await user.click(confirm);
    await waitFor(() =>
      expect(auth.api.request).toHaveBeenCalledWith(
        '/api/v1/data-lifecycle/request-1/confirm-delete',
        expect.objectContaining({
          method: 'POST',
          body: { confirmation_phrase: 'DELETE Example workspace' },
        }),
      ),
    );
    expect(screen.getByRole('link', { name: 'Contact support' })).toHaveAttribute(
      'href',
      'mailto:support@davdeploy.tech?subject=DELETE%20request%20request-1',
    );
  });

  it('creates an authenticated short-lived link for a ready workspace export', async () => {
    auth.profile.user.role = 'administrator';
    const request = {
      id: 'export-1',
      request_type: 'EXPORT' as const,
      state: 'READY',
      created_at: '2026-12-30T00:00:00Z',
      export: {
        sha256: 'a'.repeat(64),
        byte_count: 1024,
        expires_at: '2027-01-06T00:00:00Z',
        format_version: 1,
      },
    };
    let downloadCalls = 0;
    mockSettingsApi((path: string) => {
      if (path.endsWith('/members') || path.endsWith('/workspace/invitations'))
        return Promise.resolve([]);
      if (path.endsWith('/usage')) return Promise.resolve({});
      if (path === '/api/v1/data-lifecycle') return Promise.resolve([request]);
      if (path === '/api/v1/support/tickets') return Promise.resolve([]);
      if (path === '/api/v1/data-lifecycle/export-1/download') {
        downloadCalls += 1;
        return Promise.resolve({
          request_id: 'export-1',
          url: `https://exports.example.test/signed-${downloadCalls}`,
          expires_at: downloadCalls === 1 ? '2000-12-30T00:15:00Z' : '2099-12-30T00:15:00Z',
        });
      }
      return Promise.reject(new Error(`Unexpected ${path}`));
    });
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <SettingsPage />
      </MemoryRouter>,
    );

    await user.click(await screen.findByRole('button', { name: 'Get download link' }));
    await screen.findByRole('link', { name: /Download file/ });
    await user.click(await screen.findByRole('button', { name: 'Get a fresh download link' }));
    const download = await screen.findByRole('link', { name: /Download file/ });
    expect(download).toHaveAttribute('href', 'https://exports.example.test/signed-2');
    expect(download).toHaveTextContent('link expires');
    expect(auth.api.request).toHaveBeenCalledWith('/api/v1/data-lifecycle/export-1/download');
    expect(downloadCalls).toBe(2);
  });

  it('filters support history by status without exposing internal requester IDs', async () => {
    auth.profile.user.role = 'administrator';
    mockSettingsApi((path: string) => {
      if (path.endsWith('/members') || path.endsWith('/workspace/invitations'))
        return Promise.resolve([]);
      if (path.endsWith('/usage')) return Promise.resolve({});
      if (path === '/api/v1/data-lifecycle') return Promise.resolve([]);
      if (path === '/api/v1/support/tickets')
        return Promise.resolve([
          {
            id: 'support-open',
            subject: 'Open request',
            body: 'Need help',
            state: 'OPEN',
            created_by_subject: 'developer',
            created_at: '2026-10-28T12:00:00Z',
          },
          {
            id: 'support-resolved',
            subject: 'Resolved request',
            body: 'Done',
            state: 'RESOLVED',
            created_by_subject: 'operator',
            created_at: '2026-10-27T12:00:00Z',
          },
        ]);
      return Promise.reject(new Error(`Unexpected ${path}`));
    });
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <SettingsPage />
      </MemoryRouter>,
    );

    expect(await screen.findByText('Open request')).toBeInTheDocument();
    expect(
      within(screen.getByLabelText('Support request history')).queryByText('developer'),
    ).not.toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText('Filter support status'), 'RESOLVED');
    expect(screen.queryByText('Open request')).not.toBeInTheDocument();
    expect(screen.getByText('Resolved request')).toBeInTheDocument();
  });

  it('keeps internal entitlement names and payment collection out of customer settings', async () => {
    auth.profile.user.role = 'developer';
    mockSettingsApi((path: string) => {
      if (path.endsWith('/members'))
        return Promise.resolve([{ subject: 'developer', role: 'developer' }]);
      if (path.endsWith('/usage')) return Promise.resolve({ plans_created: 2 });
      if (path === '/api/v1/support/tickets') return Promise.resolve([]);
      return Promise.resolve({});
    });
    render(
      <MemoryRouter>
        <SettingsPage />
      </MemoryRouter>,
    );
    expect(await screen.findByText('Metered product activity')).toBeInTheDocument();
    expect(document.querySelector('.settings-stack')).toBeInTheDocument();
    expect(document.querySelector('.settings-grid')).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/card number/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/private-beta/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/billing-ready/i)).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /request data deletion/i }),
    ).not.toBeInTheDocument();
  });

  it('lets an administrator change another member role and revoke a credential', async () => {
    auth.profile.user.role = 'administrator';
    const requests: Array<{ path: string; method?: string; body?: unknown }> = [];
    let created = false;
    let revoked = false;
    mockSettingsApi((path: string, options?: { method?: string; body?: unknown }) => {
      requests.push({ path, method: options?.method, body: options?.body });
      if (path.endsWith('/members') && !options?.method)
        return Promise.resolve([
          { subject: 'developer', role: 'administrator', email: 'me@example.com' },
          { subject: 'teammate', role: 'developer', email: 'teammate@example.com' },
        ]);
      if (path === '/api/v1/workspace/invitations') return Promise.resolve([]);
      if (path.endsWith('/usage')) return Promise.resolve({});
      if (path === '/api/v1/data-lifecycle') return Promise.resolve([]);
      if (path === '/api/v1/support/tickets') return Promise.resolve([]);
      if (path === '/api/v1/workspace/members/teammate')
        return Promise.resolve({ subject: 'teammate', role: 'operator' });
      if (path === '/api/v1/api-credentials' && options?.method === 'POST') {
        created = true;
        return Promise.resolve({ id: 'credential-1', name: 'browser-key', token: 'dd_secret' });
      }
      if (path === '/api/v1/api-credentials')
        return Promise.resolve([
          ...(created
            ? [
                {
                  id: 'credential-1',
                  name: 'browser-key',
                  scopes: ['read'],
                  created_at: '2026-12-25T08:00:00Z',
                  revoked_at: revoked ? '2026-12-25T09:00:00Z' : null,
                },
              ]
            : []),
          {
            id: 'credential-0',
            name: 'old-ci',
            scopes: ['read'],
            created_at: '2026-11-01T08:00:00Z',
            revoked_at: '2026-11-02T08:00:00Z',
          },
        ]);
      if (path === '/api/v1/api-credentials/credential-1') {
        revoked = true;
        return Promise.resolve(undefined);
      }
      return Promise.reject(new Error(`Unexpected ${path}`));
    });
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <SettingsPage />
      </MemoryRouter>,
    );

    const role = await screen.findByRole('combobox', { name: 'Role for teammate@example.com' });
    expect(
      screen.queryByRole('combobox', { name: 'Role for me@example.com' }),
    ).not.toBeInTheDocument();
    await user.selectOptions(role, 'operator');
    await waitFor(() =>
      expect(requests).toContainEqual({
        path: '/api/v1/workspace/members/teammate',
        method: 'PATCH',
        body: { role: 'operator' },
      }),
    );

    const listed = await screen.findByRole('list', { name: 'API credentials' });
    expect(within(listed).getByText(/old-ci/)).toBeInTheDocument();
    expect(within(listed).queryByRole('button', { name: 'Revoke old-ci' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Create read-only credential' }));
    await user.click(await screen.findByRole('button', { name: 'Revoke browser-key' }));
    await waitFor(() =>
      expect(requests).toContainEqual({
        path: '/api/v1/api-credentials/credential-1',
        method: 'DELETE',
        body: undefined,
      }),
    );
    expect(await screen.findByText(/credential revoked/i)).toBeInTheDocument();
    expect(screen.queryByText('dd_secret')).not.toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Revoke browser-key' })).not.toBeInTheDocument(),
    );
  });

  it('lets administrators inspect, resend, and cancel email invitations', async () => {
    auth.profile.user.role = 'administrator';
    const requests: Array<{ path: string; method?: string }> = [];
    mockSettingsApi((path: string, options?: { method?: string }) => {
      requests.push({ path, method: options?.method });
      if (path.endsWith('/members'))
        return Promise.resolve([{ subject: 'administrator', role: 'administrator' }]);
      if (path === '/api/v1/workspace/invitations')
        return Promise.resolve([
          {
            id: 'invite-1',
            email: 'invitee@example.com',
            role: 'developer',
            state: 'PENDING',
            delivery_state: 'SENT',
            send_count: 1,
            expires_at: '2026-10-28T12:00:00Z',
          },
        ]);
      if (path.endsWith('/usage')) return Promise.resolve({});
      if (path === '/api/v1/data-lifecycle') return Promise.resolve([]);
      if (path === '/api/v1/support/tickets') return Promise.resolve([]);
      if (path.endsWith('/resend') || path.endsWith('/cancel')) return Promise.resolve({});
      return Promise.reject(new Error(`Unexpected ${path}`));
    });
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <SettingsPage />
      </MemoryRouter>,
    );

    expect(await screen.findByText('invitee@example.com')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Resend' }));
    await waitFor(() =>
      expect(requests).toContainEqual({
        path: '/api/v1/workspace/invitations/invite-1/resend',
        method: 'POST',
      }),
    );
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() =>
      expect(requests).toContainEqual({
        path: '/api/v1/workspace/invitations/invite-1/cancel',
        method: 'POST',
      }),
    );
  });
});
