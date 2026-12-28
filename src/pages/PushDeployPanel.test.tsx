import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PushDeploySetting } from '../api/contracts';
import { PushDeployPanel } from './PushDeployPanel';

const path = '/api/v1/projects/project-1/push-deploy';

function setting(overrides: Partial<PushDeploySetting> = {}): PushDeploySetting {
  return {
    enabled: true,
    repository: 'example/app',
    payload_url: 'https://api.davdeploy.tech/api/v1/push-webhooks/abc',
    content_type: 'application/json',
    events: ['push'],
    auto_apply: true,
    approver_subject: 'admin',
    approved_at: '2026-12-28T08:00:00Z',
    pushes: [],
    ...overrides,
  };
}

function apiWith(
  handler: (path: string, options?: { method?: string; body?: unknown }) => unknown,
) {
  const request = vi.fn((requested: string, options?: { method?: string; body?: unknown }) =>
    Promise.resolve(handler(requested, options)),
  );
  return { request } as unknown as Parameters<typeof PushDeployPanel>[0]['api'] & {
    request: typeof request;
  };
}

describe('deploy on push panel', () => {
  afterEach(() => vi.restoreAllMocks());

  it('shows the webhook, the standing approval and each push', async () => {
    const api = apiWith(() =>
      setting({
        pushes: [
          {
            id: 'p1',
            commit: 'abcdef1234567890abcdef1234567890abcdef12',
            state: 'AWAITING_APPROVAL',
            detail: 'aws_security_group.web would create',
            plan_run_id: null,
            artifact_id: null,
            apply_run_id: null,
            created_at: null,
            updated_at: null,
          },
        ],
      }),
    );
    render(<PushDeployPanel projectId="project-1" api={api} isAdmin={false} />);
    expect(await screen.findByRole('heading', { name: 'On for example/app' })).toBeInTheDocument();
    expect(screen.getByText(/deploys under the standing approval/)).toBeInTheDocument();
    expect(
      screen.getByText('https://api.davdeploy.tech/api/v1/push-webhooks/abc'),
    ).toBeInTheDocument();
    expect(screen.getByText('abcdef1')).toBeInTheDocument();
    expect(screen.getByText(/Waiting for approval/)).toBeInTheDocument();
    expect(screen.getByText(/aws_security_group.web would create/)).toBeInTheDocument();
    // Only an administrator changes it.
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('turns it on and shows the new secret once, kept while the approval changes', async () => {
    let current = setting({ enabled: false, payload_url: null, auto_apply: false });
    const api = apiWith((_requested, options) => {
      if (options?.method === 'PUT') {
        const body = options.body as { auto_apply: boolean };
        const issued = !current.enabled;
        current = setting({ auto_apply: body.auto_apply });
        return issued ? { ...current, secret: 'f'.repeat(64) } : current;
      }
      return current;
    });
    render(<PushDeployPanel projectId="project-1" api={api} isAdmin />);
    await userEvent.click(await screen.findByRole('button', { name: 'Turn on' }));
    expect(api.request).toHaveBeenCalledWith(path, {
      method: 'PUT',
      body: { auto_apply: false },
    });
    expect(await screen.findByText('f'.repeat(64))).toBeInTheDocument();
    await userEvent.click(screen.getByRole('checkbox', { name: /standing approval/ }));
    expect(api.request).toHaveBeenCalledWith(path, { method: 'PUT', body: { auto_apply: true } });
    expect(await screen.findByText(/deploys under the standing approval/)).toBeInTheDocument();
    expect(screen.getByText('f'.repeat(64))).toBeInTheDocument();
  });

  it('says a project outside GitHub cannot deploy on push', async () => {
    const api = apiWith(() => setting({ enabled: false, repository: null }));
    render(<PushDeployPanel projectId="project-1" api={api} isAdmin />);
    expect(await screen.findByText(/needs a project from a GitHub repository/)).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
