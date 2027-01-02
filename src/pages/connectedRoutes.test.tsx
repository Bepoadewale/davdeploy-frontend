import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  api: { request: vi.fn() },
  profile: { user: { role: 'developer' as 'developer' | 'administrator' } },
}));

vi.mock('../auth/AuthContext', () => ({
  useAuth: () => ({ api: state.api, profile: state.profile }),
}));

import ConnectionsPage from './ConnectionsPage';
import HistoryPage from './HistoryPage';

const openWindow = vi.spyOn(window, 'open').mockImplementation(() => null);

describe('authenticated connected-route acceptance', () => {
  beforeEach(() => {
    state.api.request.mockReset();
    state.profile.user.role = 'developer';
    openWindow.mockClear();
  });

  it('keeps GitHub authorization explicit and validates cloud setup before contacting the API', async () => {
    state.api.request.mockImplementation((path: string, options?: { method?: string }) => {
      if (path === '/api/v1/github/connection') {
        return Promise.resolve({
          execution: 'LIVE_READ_ONLY',
          installations: [{ id: 'install-1', account_login: 'acme', account_type: 'Organization' }],
          install_url: 'https://github.com/apps/davdeploy/installations/new',
          authorize_url: 'https://github.com/login/oauth/authorize?client_id=Iv1.x&state=s',
        });
      }
      if (path === '/api/v1/cloud-connections' && !options?.method) return Promise.resolve([]);
      if (path === '/api/v1/cloud-connections' && options?.method === 'POST')
        return Promise.resolve({ id: 'connection-1', display_name: 'Cloud account 123456789012' });
      if (path.endsWith('/aws-quick-create'))
        return Promise.resolve({
          quick_create_url: 'https://console.aws.amazon.com/cloudformation/review',
        });
      throw new Error(`Unexpected ${path}`);
    });
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <ConnectionsPage />
      </MemoryRouter>,
    );

    expect(await screen.findByText('acme')).toBeInTheDocument();
    expect(document.querySelector('.connection-stack')).toBeInTheDocument();
    expect(document.querySelector('.two-column')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Install the GitHub app' })).toHaveAttribute(
      'href',
      'https://github.com/apps/davdeploy/installations/new',
    );
    expect(screen.getByRole('link', { name: 'Refresh repository access' })).toHaveAttribute(
      'href',
      'https://github.com/login/oauth/authorize?client_id=Iv1.x&state=s',
    );

    expect(screen.queryByRole('combobox', { name: 'Cloud provider' })).not.toBeInTheDocument();
    expect(screen.getByText(/no cloud connection/i)).toBeInTheDocument();
    expect(state.api.request).not.toHaveBeenCalledWith(
      '/api/v1/cloud-connections',
      expect.objectContaining({ method: 'POST' }),
    );

    await user.type(screen.getByRole('textbox', { name: 'AWS account ID' }), '123456789012');
    // One stack for planning and deploys is the default, after the customer acknowledges the roles.
    expect(screen.getByRole('button', { name: 'Connect account' })).toBeDisabled();
    await user.click(screen.getByRole('checkbox', { name: /review the roles/i }));
    await user.click(screen.getByRole('button', { name: 'Connect account' }));
    await waitFor(() =>
      expect(openWindow).toHaveBeenCalledWith(
        'https://console.aws.amazon.com/cloudformation/review',
        '_blank',
        'noopener,noreferrer',
      ),
    );
    expect(
      await screen.findByText(/create the stack in AWS, then verify it here/i),
    ).toBeInTheDocument();
    expect(state.api.request).toHaveBeenCalledWith(
      expect.stringMatching(/\/aws-quick-create$/),
      expect.objectContaining({
        body: expect.objectContaining({
          access_mode: 'connect',
          acknowledge_nova_apply_role_setup: true,
        }),
      }),
    );
    expect(state.api.request).toHaveBeenCalledWith(
      '/api/v1/cloud-connections',
      expect.objectContaining({
        method: 'POST',
        body: { display_name: 'AWS account 123456789012', provider: 'aws' },
      }),
    );

    expect(screen.queryByText(/coming soon/i)).not.toBeInTheDocument();
  });

  it('does not offer broad administrator access to customers', async () => {
    state.api.request.mockImplementation((path: string) => {
      if (path === '/api/v1/github/connection')
        return Promise.resolve({ execution: 'LIVE_READ_ONLY', installations: [] });
      if (path === '/api/v1/cloud-connections') return Promise.resolve([]);
      throw new Error(`Unexpected ${path}`);
    });
    render(
      <MemoryRouter>
        <ConnectionsPage />
      </MemoryRouter>,
    );

    await screen.findByText('AWS accounts');
    expect(screen.queryByText(/AdministratorAccess/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /deployment pilot/i })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Read-only access/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Plan and deploy/ })).toBeInTheDocument();
    expect(state.api.request).not.toHaveBeenCalledWith(
      '/api/v1/cloud-connections',
      expect.objectContaining({ method: 'POST' }),
    );
  });

  it('says a one-stack connection already has its deploy role', async () => {
    state.profile.user.role = 'administrator';
    state.api.request.mockImplementation((path: string) => {
      if (path === '/api/v1/github/connection')
        return Promise.resolve({ execution: 'LIVE_READ_ONLY', installations: [] });
      if (path === '/api/v1/cloud-connections')
        return Promise.resolve([
          {
            id: 'connection-1',
            display_name: 'AWS account 123456789012',
            provider: 'aws',
            mode: 'byoc_one_stack',
            account_id: '123456789012',
            setup_state: 'VERIFIED',
            plan_role_arn: 'arn:aws:iam::123456789012:role/davdeployPlan-connection-1',
            plan_role_setup_state: 'PROFILE_VERIFIED',
            plan_role_setup_available: false,
            apply_role_setup_available: false,
          },
        ]);
      throw new Error(`Unexpected ${path}`);
    });
    render(
      <MemoryRouter>
        <ConnectionsPage />
      </MemoryRouter>,
    );

    expect(await screen.findByText(/applies only plans you approve/i)).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /set up or update deploy role/i }),
    ).not.toBeInTheDocument();
  });

  it('does not offer plan-only role setup to a non-administrator', async () => {
    state.api.request.mockImplementation((path: string) => {
      if (path === '/api/v1/github/connection')
        return Promise.resolve({ execution: 'LIVE_READ_ONLY', installations: [] });
      if (path === '/api/v1/cloud-connections')
        return Promise.resolve([
          {
            id: 'connection-1',
            display_name: 'AWS account 123456789012',
            provider: 'aws',
            account_id: '123456789012',
            setup_state: 'VERIFIED',
            plan_role_setup_available: true,
          },
        ]);
      throw new Error(`Unexpected ${path}`);
    });
    render(
      <MemoryRouter>
        <ConnectionsPage />
      </MemoryRouter>,
    );

    await screen.findByText('AWS accounts');
    expect(screen.queryByRole('button', { name: 'Set up plan-only role' })).not.toBeInTheDocument();
  });

  it('keeps incomplete role setup disabled and shows a clear API failure', async () => {
    state.api.request.mockImplementation((path: string, options?: { method?: string }) => {
      if (path === '/api/v1/github/connection')
        return Promise.resolve({ execution: 'LIVE_READ_ONLY', installations: [] });
      if (path === '/api/v1/cloud-connections' && !options?.method) return Promise.resolve([]);
      if (path === '/api/v1/cloud-connections' && options?.method === 'POST')
        return Promise.resolve({ id: 'connection-1' });
      if (path.endsWith('/aws-existing-role'))
        return Promise.reject(new Error('Role trust needs the external ID.'));
      throw new Error(`Unexpected ${path}`);
    });
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <ConnectionsPage />
      </MemoryRouter>,
    );

    await user.click(await screen.findByRole('button', { name: /attach an existing role/i }));
    await user.type(screen.getByRole('textbox', { name: 'AWS account ID' }), '123456789012');
    expect(screen.getByRole('button', { name: 'Attach read-only role' })).toBeDisabled();
    await user.type(
      screen.getByRole('textbox', { name: 'Discovery role ARN' }),
      'arn:aws:iam::123456789012:role/DavDeployDiscovery',
    );
    await user.click(screen.getByRole('button', { name: 'Attach read-only role' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Role trust needs the external ID.');
  });

  it('lets only an administrator set up and verify an eligible plan-only role', async () => {
    state.profile.user.role = 'administrator';
    let connectionReads = 0;
    state.api.request.mockImplementation((path: string, options?: { method?: string }) => {
      if (path === '/api/v1/github/connection')
        return Promise.resolve({ execution: 'LIVE_READ_ONLY', installations: [] });
      if (path === '/api/v1/cloud-connections' && !options?.method) {
        connectionReads += 1;
        return Promise.resolve([
          connectionReads === 1
            ? {
                id: 'connection-1',
                display_name: 'AWS account 123456789012',
                provider: 'aws',
                account_id: '123456789012',
                setup_state: 'VERIFIED',
                plan_role_setup_available: true,
                plan_role_setup_state: 'NOT_CONFIGURED',
              }
            : {
                id: 'connection-1',
                display_name: 'AWS account 123456789012',
                provider: 'aws',
                account_id: '123456789012',
                setup_state: 'VERIFIED',
                plan_role_setup_available: false,
                plan_role_arn: 'arn:aws:iam::123456789012:role/davdeployPlan-connection-1',
                plan_role_setup_state: connectionReads === 2 ? 'SETUP_LINK_GENERATED' : 'VERIFIED',
                plan_role_policy_status:
                  connectionReads === 2 ? 'EXPECTED_UNVERIFIED' : 'POLICY_UNATTESTED',
              },
        ]);
      }
      if (path === '/api/v1/cloud-connections/connection-1/aws-quick-create')
        return Promise.resolve({
          quick_create_url: 'https://console.aws.amazon.com/cloudformation/plan-role',
        });
      if (path === '/api/v1/cloud-connections/connection-1/aws-verify')
        return Promise.resolve({ id: 'job-1', state: 'QUEUED' });
      if (path === '/api/v1/cloud-connections/connection-1/aws-verification-jobs/job-1')
        return Promise.resolve({ id: 'job-1', state: 'SUCCEEDED' });
      throw new Error(`Unexpected ${path}`);
    });
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <ConnectionsPage />
      </MemoryRouter>,
    );

    await user.click(await screen.findByRole('button', { name: 'Set up plan-only role' }));
    await waitFor(() =>
      expect(openWindow).toHaveBeenCalledWith(
        'https://console.aws.amazon.com/cloudformation/plan-role',
        '_blank',
        'noopener,noreferrer',
      ),
    );
    expect(state.api.request).toHaveBeenCalledWith(
      '/api/v1/cloud-connections/connection-1/aws-quick-create',
      expect.objectContaining({
        method: 'POST',
        body: { account_id: '123456789012', access_mode: 'plan-only' },
      }),
    );

    await user.click(await screen.findByRole('button', { name: 'Verify plan-only role' }));
    expect(await screen.findByRole('status', {}, { timeout: 5_000 })).toHaveTextContent(
      'Plan-only role identity verified.',
    );
    expect(state.api.request).toHaveBeenCalledWith(
      '/api/v1/cloud-connections/connection-1/aws-verification-jobs/job-1',
    );
    expect(await screen.findByText(/account identity verified/)).toBeInTheDocument();
    expect(
      screen.getByText(/effective AWS permissions have not been verified/),
    ).toBeInTheDocument();
  });

  it('reports a failed AWS verification instead of saying it is queued', async () => {
    state.profile.user.role = 'administrator';
    state.api.request.mockImplementation((path: string, options?: { method?: string }) => {
      if (path === '/api/v1/github/connection')
        return Promise.resolve({ execution: 'LIVE_READ_ONLY', installations: [] });
      if (path === '/api/v1/cloud-connections' && !options?.method)
        return Promise.resolve([
          {
            id: 'connection-1',
            display_name: 'AWS account 123456789012',
            provider: 'aws',
            account_id: '123456789012',
            setup_state: 'SETUP_LINK_GENERATED',
          },
        ]);
      if (path === '/api/v1/cloud-connections/connection-1/aws-verify')
        return Promise.resolve({ id: 'job-1', state: 'QUEUED' });
      if (path === '/api/v1/cloud-connections/connection-1/aws-verification-jobs/job-1')
        return Promise.resolve({
          id: 'job-1',
          state: 'FAILED',
          error: 'AccessDenied on AssumeRole',
        });
      throw new Error(`Unexpected ${path}`);
    });
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <ConnectionsPage />
      </MemoryRouter>,
    );

    await user.click(await screen.findByRole('button', { name: 'Verify setup' }));
    expect(await screen.findByRole('alert', {}, { timeout: 5_000 })).toHaveTextContent(
      'Verification failed: AccessDenied on AssumeRole',
    );
    expect(screen.queryByText(/verification queued/i)).not.toBeInTheDocument();
  });

  it('sets up the deploy role only after the administrator acknowledges its review', async () => {
    state.profile.user.role = 'administrator';
    state.api.request.mockImplementation((path: string, options?: { method?: string }) => {
      if (path === '/api/v1/github/connection')
        return Promise.resolve({ execution: 'LIVE_READ_ONLY', installations: [] });
      if (path === '/api/v1/cloud-connections' && !options?.method)
        return Promise.resolve([
          {
            id: 'connection-1',
            display_name: 'AWS account 123456789012',
            provider: 'aws',
            account_id: '123456789012',
            setup_state: 'VERIFIED',
            plan_role_arn: 'arn:aws:iam::123456789012:role/davdeployPlan-connection-1',
            plan_role_setup_state: 'PROFILE_VERIFIED',
            plan_role_policy_status: 'PROFILE_VERIFIED',
            plan_role_setup_available: false,
            apply_role_setup_available: true,
          },
        ]);
      if (path === '/api/v1/cloud-connections/connection-1/aws-quick-create')
        return Promise.resolve({
          quick_create_url: 'https://console.aws.amazon.com/cloudformation/deploy-role',
        });
      throw new Error(`Unexpected ${path}`);
    });
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <ConnectionsPage />
      </MemoryRouter>,
    );

    expect(await screen.findByText(/verified for planning/)).toBeInTheDocument();
    const setup = screen.getByRole('button', { name: 'Set up or update deploy role' });
    expect(setup).toBeDisabled();
    await user.click(screen.getByRole('checkbox', { name: /review the deploy role/i }));
    await user.click(setup);
    await waitFor(() =>
      expect(openWindow).toHaveBeenCalledWith(
        'https://console.aws.amazon.com/cloudformation/deploy-role',
        '_blank',
        'noopener,noreferrer',
      ),
    );
    expect(state.api.request).toHaveBeenCalledWith(
      '/api/v1/cloud-connections/connection-1/aws-quick-create',
      expect.objectContaining({
        method: 'POST',
        body: {
          account_id: '123456789012',
          access_mode: 'nova-apply',
          acknowledge_nova_apply_role_setup: true,
        },
      }),
    );
  });

  it('shows plan history without exposing opaque member IDs', async () => {
    state.api.request.mockImplementation((path: string) => {
      if (path === '/api/v1/workspace/plan-history?offset=0&limit=10')
        return Promise.resolve({
          total_projects: 1,
          projects: [
            {
              project: { id: 'project-1', name: 'Payments' },
              revisions: {
                project_id: 'project-1',
                next_cursor: null,
                items: [
                  {
                    id: 'revision-1',
                    plan_id: 'plan-1',
                    project_id: 'project-1',
                    title: 'Payments API',
                    revision: 1,
                    state: 'SUBMITTED',
                    content_digest: 'a'.repeat(64),
                    created_at: '2026-10-25T12:00:00Z',
                  },
                  {
                    id: 'revision-2',
                    plan_id: 'plan-1',
                    project_id: 'project-1',
                    title: 'Payments API',
                    revision: 2,
                    state: 'APPROVED',
                    content_digest: 'b'.repeat(64),
                    created_at: '2026-10-25T13:00:00Z',
                  },
                ],
              },
              plan_runs: {
                project_id: 'project-1',
                next_cursor: null,
                items: [
                  {
                    id: 'run-2',
                    project_id: 'project-1',
                    revision_id: 'revision-2',
                    revision_sha256: 'b'.repeat(64),
                    proposal_sha256: 'c'.repeat(64),
                    state: 'PLAN_READY_REVIEW_ONLY',
                    plan_title: 'Payments API',
                    revision_number: 2,
                  },
                  {
                    id: 'run-1',
                    project_id: 'project-1',
                    revision_id: 'revision-1',
                    revision_sha256: 'a'.repeat(64),
                    proposal_sha256: 'd'.repeat(64),
                    state: 'BUILD_STARTED',
                    plan_title: 'Payments API',
                    revision_number: 1,
                  },
                ],
              },
              apply_runs: {
                project_id: 'project-1',
                next_cursor: null,
                items: [
                  {
                    id: 'apply-2',
                    project_id: 'project-1',
                    plan_title: 'Payments API',
                    revision_id: 'revision-2',
                    revision_number: 2,
                    source_plan_run_id: 'run-2',
                    artifact_id: 'artifact-2',
                    plan_mode: 'apply',
                    state: 'APPLIED_HEALTHY',
                    error_summary: null,
                  },
                  {
                    id: 'apply-1',
                    project_id: 'project-1',
                    plan_title: 'Payments API',
                    revision_id: 'revision-1',
                    revision_number: 1,
                    source_plan_run_id: 'run-1',
                    artifact_id: 'artifact-1',
                    plan_mode: 'destroy',
                    state: 'BUILD_STARTED',
                    error_summary: null,
                  },
                ],
              },
            },
          ],
        });
      throw new Error(`Unexpected ${path}`);
    });
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <HistoryPage />
      </MemoryRouter>,
    );

    expect(await screen.findByText('2 shown · 2 loaded')).toBeInTheDocument();
    expect(await screen.findByText('Plan ready · not applied')).toBeInTheDocument();
    expect(screen.getByText('Deployment plan in progress')).toBeInTheDocument();
    expect(await screen.findByText('Deployed · healthy')).toBeInTheDocument();
    expect(screen.getByText('Teardown in progress')).toBeInTheDocument();
    await user.type(screen.getByRole('textbox', { name: 'Search' }), 'admin-1');
    expect(screen.queryByText(/Revision 1/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Revision 2/)).not.toBeInTheDocument();
    expect(screen.queryByText('admin-1')).not.toBeInTheDocument();
    expect(screen.queryByText('dev-1')).not.toBeInTheDocument();
    await user.clear(screen.getByRole('textbox', { name: 'Search' }));
    await user.type(screen.getByRole('textbox', { name: 'Search' }), 'not applied');
    expect(screen.getByText('Payments API')).toBeInTheDocument();
    expect(screen.queryByText(/Revision 1/)).not.toBeInTheDocument();
  });

  it('loads older plan revisions from the project history cursor', async () => {
    state.api.request.mockImplementation((path: string) => {
      if (path === '/api/v1/workspace/plan-history?offset=0&limit=10')
        return Promise.resolve({
          total_projects: 1,
          projects: [
            {
              project: { id: 'project-1', name: 'Payments' },
              revisions: {
                project_id: 'project-1',
                next_cursor: '00000000-0000-4000-8000-000000000002',
                items: [
                  {
                    id: 'revision-2',
                    plan_id: 'plan-1',
                    project_id: 'project-1',
                    title: 'Payments API',
                    revision: 2,
                    state: 'APPROVED',
                    content_digest: 'b'.repeat(64),
                    created_at: '2026-10-25T13:00:00Z',
                  },
                ],
              },
              plan_runs: { project_id: 'project-1', items: [], next_cursor: null },
              apply_runs: { project_id: 'project-1', items: [], next_cursor: null },
            },
          ],
        });
      if (
        path ===
        '/api/v1/projects/project-1/customer-plan-revisions?limit=20&cursor=00000000-0000-4000-8000-000000000002'
      )
        return Promise.resolve({
          project_id: 'project-1',
          next_cursor: null,
          items: [
            {
              id: 'revision-1',
              plan_id: 'plan-1',
              project_id: 'project-1',
              title: 'Payments API',
              revision: 1,
              state: 'SUBMITTED',
              content_digest: 'a'.repeat(64),
              created_at: '2026-10-25T12:00:00Z',
            },
          ],
        });
      throw new Error(`Unexpected ${path}`);
    });
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <HistoryPage />
      </MemoryRouter>,
    );

    expect(await screen.findByText(/Revision 2/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Load older revisions' }));
    expect(await screen.findByText(/Revision 1/)).toBeInTheDocument();
    expect(state.api.request).toHaveBeenCalledWith(
      '/api/v1/projects/project-1/customer-plan-revisions?limit=20&cursor=00000000-0000-4000-8000-000000000002',
    );
    expect(screen.getByText('2 shown · 2 loaded')).toBeInTheDocument();
  });

  it('loads a large workspace one page per request', async () => {
    const entry = (index: number) => ({
      project: { id: `p${index}`, name: `Project ${index}` },
      revisions: {
        project_id: `p${index}`,
        next_cursor: null,
        items: [{ id: `r${index}`, title: `Plan ${index}`, revision: 1, state: 'APPROVED' }],
      },
      plan_runs: { project_id: `p${index}`, items: [], next_cursor: null },
      apply_runs: { project_id: `p${index}`, items: [], next_cursor: null },
    });
    const range = (from: number, to: number) =>
      Array.from({ length: to - from }, (_, index) => entry(from + index));
    state.api.request
      .mockResolvedValueOnce({ total_projects: 12, projects: range(0, 10) })
      .mockRejectedValueOnce(new Error('offline'))
      // A new project moved project 9 onto the second page; it is shown once.
      .mockResolvedValueOnce({ total_projects: 12, projects: range(9, 12) });
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <HistoryPage />
      </MemoryRouter>,
    );

    expect(await screen.findByText('Plan 9')).toBeInTheDocument();
    expect(state.api.request).toHaveBeenCalledTimes(1);
    const more = screen.getByRole('button', { name: 'Show more projects (2 left)' });
    await user.click(more);
    expect(await screen.findByText(/Unable to load more projects/)).toBeInTheDocument();
    await user.click(more);
    expect(await screen.findByText('Plan 11')).toBeInTheDocument();
    expect(screen.getAllByText('Plan 9')).toHaveLength(1);
    expect(screen.queryByRole('button', { name: /Show more projects/ })).not.toBeInTheDocument();
    expect(screen.queryByText(/Unable to load more projects/)).not.toBeInTheDocument();
    expect(state.api.request).toHaveBeenLastCalledWith(
      '/api/v1/workspace/plan-history?offset=10&limit=10',
      { signal: undefined },
    );
  });

  it('explains the remaining customer-owned AWS access before disconnecting metadata', async () => {
    state.api.request.mockImplementation((path: string) => {
      if (path === '/api/v1/github/connection')
        return Promise.resolve({ execution: 'LIVE_READ_ONLY', installations: [] });
      if (path === '/api/v1/cloud-connections')
        return Promise.resolve([
          {
            id: 'connection-1',
            display_name: 'Production account',
            provider: 'aws',
            setup_state: 'VERIFIED',
            mode: 'byoc_one_stack',
          },
        ]);
      throw new Error(`Unexpected ${path}`);
    });
    render(
      <MemoryRouter>
        <ConnectionsPage />
      </MemoryRouter>,
    );

    expect(await screen.findByText('Production account')).toBeInTheDocument();
    expect(
      screen.getByText(
        /tear down active deployments.*delete the DavDeploy stack in CloudFormation/i,
      ),
    ).toBeInTheDocument();
    expect(screen.getByText(/uninstall the DavDeploy app in GitHub/i)).toBeInTheDocument();
  });
});
