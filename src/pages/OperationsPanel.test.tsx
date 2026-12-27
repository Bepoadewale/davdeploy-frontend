import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import type { ProjectOperations } from '../api/contracts';
import { ensureRegionInventory } from '../utils/regionInventory';
import { OperationsPanel } from './OperationsPanel';

function operations(overrides: Partial<ProjectOperations> = {}): ProjectOperations {
  return {
    project_id: 'project-1',
    hours: 24,
    deployed: true,
    health_history: [
      {
        apply_run_id: 'apply-2',
        revision_id: 'rev-1',
        state: 'APPLIED_HEALTHY',
        healthy: true,
        error_code: null,
        at: '2026-12-27T17:06:55Z',
      },
      {
        apply_run_id: 'apply-1',
        revision_id: 'rev-1',
        state: 'RECONCILIATION_REQUIRED',
        healthy: false,
        error_code: 'APPLY_BUILD_FAILED',
        at: '2026-12-27T15:06:55Z',
      },
    ],
    workload: {
      kind: 'container',
      name: 'davdeploy-abc',
      endpoint: 'https://da-1.ecs.us-east-1.on.aws',
      log_groups: ['/aws/ecs/davdeploy-abc'],
      functions: [],
    },
    logs: {
      log_groups: ['/aws/ecs/davdeploy-abc'],
      events: [
        { timestamp: 1798390000000, log_group: '/aws/ecs/davdeploy-abc', message: 'GET /home 200' },
      ],
    },
    metrics: {
      period_seconds: 3600,
      source: 'AWS/ApplicationELB',
      series: {
        requests: [{ hour: 1798387200, value: 40 }],
        errors: [{ hour: 1798387200, value: 2 }],
        latency_ms: [{ hour: 1798387200, value: 50 }],
      },
      totals: { requests: 40, errors: 2 },
    },
    role_update: null,
    unavailable: null,
    ...overrides,
  };
}

function apiWith(
  handler: (path: string, options?: { method?: string; body?: unknown }) => unknown,
) {
  const request = vi.fn((path: string, options?: { method?: string; body?: unknown }) =>
    Promise.resolve(handler(path, options)),
  );
  return { request } as unknown as Parameters<typeof OperationsPanel>[0]['api'] & {
    request: typeof request;
  };
}

function renderPanel(api: Parameters<typeof OperationsPanel>[0]['api']) {
  return render(
    <MemoryRouter initialEntries={['/plans/rev-1']}>
      <Routes>
        <Route path="/plans/rev-1" element={<OperationsPanel projectId="project-1" api={api} />} />
        <Route path="/plans/:revision" element={<p>plan page for the rollback</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('live service panel', () => {
  it('shows health, endpoint, requests, errors, logs and deploy history', async () => {
    const api = apiWith(() => operations());
    renderPanel(api);
    expect(
      await screen.findByRole('heading', { name: 'Deployed and healthy' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'https://da-1.ecs.us-east-1.on.aws' }),
    ).toBeInTheDocument();
    expect(screen.getByText('40')).toBeInTheDocument();
    expect(screen.getByText('Newest log lines (1)')).toBeInTheDocument();
    expect(screen.getByText(/GET \/home 200/)).toBeInTheDocument();
    expect(screen.getByText('Needs reconciling')).toBeInTheDocument();
    expect(screen.getByText(/APPLY_BUILD_FAILED/)).toBeInTheDocument();
    expect(api.request).toHaveBeenCalledWith(
      '/api/v1/projects/project-1/operations?hours=24',
      expect.anything(),
    );
  });

  it('names the stack update when the stack is older', async () => {
    const api = apiWith(() =>
      operations({
        logs: null,
        metrics: null,
        unavailable: 'role_update_required: the DavDeploy stack in AWS needs its latest update',
        role_update: {
          stack_name: 'davdeploy-connect',
          template_url: 'https://example.test/t.yaml',
          parameters: {},
        },
      }),
    );
    renderPanel(api);
    expect(await screen.findByText(/needs its latest update/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /davdeploy-connect/ })).toBeInTheDocument();
  });

  it('before a deploy, says what will appear', async () => {
    const api = apiWith(() =>
      operations({
        deployed: false,
        health_history: [],
        workload: null,
        logs: null,
        metrics: null,
      }),
    );
    renderPanel(api);
    expect(await screen.findByText('Not deployed yet')).toBeInTheDocument();
    expect(screen.getByText(/Deploy this plan to see its logs/)).toBeInTheDocument();
  });
});

describe('region discovery before a plan', () => {
  it('skips a region already discovered', async () => {
    const api = apiWith(() => [{ region: 'us-east-1' }]);
    await ensureRegionInventory(api, 'conn-1', 'us-east-1');
    expect(api.request).toHaveBeenCalledTimes(1);
  });

  it('discovers a new region first', async () => {
    const api = apiWith((path) => {
      if (path.endsWith('/inventory-snapshots')) return [{ region: 'us-east-1' }];
      return { id: 'job-1', state: 'SUCCEEDED' };
    });
    await ensureRegionInventory(api, 'conn-1', 'eu-west-1');
    expect(api.request).toHaveBeenCalledWith('/api/v1/cloud-connections/conn-1/aws-verify', {
      method: 'POST',
      body: { region: 'eu-west-1' },
      retrySafe: false,
    });
  });

  it('stops on a failed discovery', async () => {
    const api = apiWith((path) =>
      path.endsWith('/inventory-snapshots')
        ? []
        : { id: 'job-1', state: 'FAILED', error: 'AccessDenied' },
    );
    await expect(ensureRegionInventory(api, 'conn-1', 'eu-west-1')).rejects.toThrow(
      'Discovering eu-west-1 failed: AccessDenied',
    );
  });
});

describe('live service alarms', () => {
  it('lists each alarm, its state, and who AWS emails', async () => {
    const api = apiWith(() =>
      operations({
        alarms: [
          {
            name: 'a-1',
            description: 'app: no healthy task for 10 minutes',
            state: 'ALARM',
            since: '',
          },
          {
            name: 'a-2',
            description: 'app: 5 or more server errors in 5 minutes',
            state: 'OK',
            since: '',
          },
        ],
        alarm_recipients: ['team@example.com'],
      }),
    );
    renderPanel(api);
    expect(await screen.findByText('Firing')).toBeInTheDocument();
    expect(screen.getByText(/no healthy task for 10 minutes/)).toBeInTheDocument();
    expect(screen.getByText(/AWS emails team@example.com/)).toBeInTheDocument();
  });

  it('without recipients, says how to get alarms', async () => {
    const api = apiWith(() => operations({ alarms: [], alarm_recipients: [] }));
    renderPanel(api);
    expect(await screen.findByText(/Set a spend limit with alert emails/)).toBeInTheDocument();
  });
});

describe('rollback', () => {
  it('plans the previous healthy deploy and opens its plan for approval', async () => {
    const api = apiWith((path, options) =>
      path.endsWith('/rollback') && options?.method === 'POST'
        ? { id: 'run-9', revision_id: 'rev-0' }
        : operations({
            health_history: [
              {
                apply_run_id: 'a-3',
                revision_id: 'rev-1',
                state: 'APPLIED_HEALTHY',
                healthy: true,
                error_code: null,
                at: '2026-12-27T18:00:00Z',
              },
              {
                apply_run_id: 'a-2',
                revision_id: 'rev-0',
                state: 'APPLIED_HEALTHY',
                healthy: true,
                error_code: null,
                at: '2026-12-27T17:00:00Z',
              },
            ],
          }),
    );
    renderPanel(api);
    await userEvent.click(
      await screen.findByRole('button', { name: 'Roll back to the previous healthy deploy' }),
    );
    expect(await screen.findByText('plan page for the rollback')).toBeInTheDocument();
    expect(api.request).toHaveBeenCalledWith(
      '/api/v1/projects/project-1/rollback',
      expect.objectContaining({
        method: 'POST',
        retrySafe: false,
        idempotencyKey: expect.any(String),
      }),
    );
  });

  it('is not offered without an earlier healthy deploy', async () => {
    const api = apiWith(() =>
      operations({
        health_history: [
          {
            apply_run_id: 'a-1',
            revision_id: 'rev-1',
            state: 'APPLIED_HEALTHY',
            healthy: true,
            error_code: null,
            at: '2026-12-27T18:00:00Z',
          },
        ],
      }),
    );
    renderPanel(api);
    expect(
      await screen.findByRole('heading', { name: 'Deployed and healthy' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Roll back/ })).not.toBeInTheDocument();
  });
});
