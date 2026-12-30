import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SpendLimit } from '../api/contracts';
import { parseEmails, tokenEmail } from '../utils/tokenEmail';
import { SpendLimitPanel } from './SpendLimitPanel';

const path = '/api/v1/projects/project-1/spend-limit';
const constants = {
  alert_thresholds_percent: [50, 75, 90, 100],
  forecast_alert_percent: 100,
  alerts_sent_by: 'AWS Budgets',
};

function limit(
  overrides: Partial<NonNullable<SpendLimit['budget']>> = {},
  spend?: SpendLimit['spend'],
) {
  return {
    project_id: 'project-1',
    configured: true,
    monthly_limit_usd: 300,
    alert_emails: ['owner@example.com', 'team@example.com'],
    ...constants,
    budget: {
      name: 'davdeploy-project-1',
      state: 'ACTIVE',
      account_id: '123456789012',
      connection_id: 'connection-1',
      cost_tag_state: 'ACTIVE',
      last_error: null,
      synced_at: '2026-12-27T08:00:00Z',
      ...overrides,
    },
    spend: spend ?? null,
  } satisfies SpendLimit;
}

function apiWith(
  handler: (path: string, options?: { method?: string; body?: unknown }) => unknown,
) {
  const request = vi.fn((requested: string, options?: { method?: string; body?: unknown }) =>
    Promise.resolve(handler(requested, options)),
  );
  return { request } as unknown as Parameters<typeof SpendLimitPanel>[0]['api'] & {
    request: typeof request;
  };
}

describe('spend limit panel', () => {
  afterEach(() => vi.restoreAllMocks());

  it('shows the limit, who AWS emails, and this month as AWS reports it', async () => {
    const api = apiWith(() =>
      limit(
        {},
        {
          actual_usd: '12.35',
          forecast_usd: '38.10',
          source: 'AWS Budgets calculated spend',
          period: 'current_month',
          retrieved_at: '2026-12-30T10:00:00Z',
        },
      ),
    );
    render(
      <SpendLimitPanel
        projectId="project-1"
        api={api}
        isAdmin={false}
        estimate={{ range: { monthly_low: 65, monthly_high: 180 } }}
      />,
    );
    expect(await screen.findByRole('heading', { name: '$300 a month' })).toBeInTheDocument();
    expect(screen.getByText('owner@example.com, team@example.com')).toBeInTheDocument();
    expect(screen.getByText(/50%, 75%, 90% and 100% of the limit/)).toBeInTheDocument();
    expect(screen.getByText('$12.35')).toBeInTheDocument();
    expect(screen.getByText('$38.10')).toBeInTheDocument();
    expect(screen.getByText('Plan estimate for a full month')).toBeInTheDocument();
    expect(screen.getByText('$65–$180 a month')).toBeInTheDocument();
    expect(
      screen.getByText(/Source: AWS Budgets calculated spend; period: current month/),
    ).toBeInTheDocument();
    expect(screen.getByText(/not an exact bill for this plan/i)).toBeInTheDocument();
    // Only an administrator changes the limit.
    expect(screen.queryByRole('button', { name: 'Change' })).not.toBeInTheDocument();
  });

  it('keeps missing AWS actuals unavailable instead of displaying zero', async () => {
    const api = apiWith(() =>
      limit({}, { actual_usd: null, forecast_usd: null, period: 'current_month' }),
    );
    render(
      <SpendLimitPanel
        projectId="project-1"
        api={api}
        isAdmin={false}
        estimate={{ range: { monthly_low: 20, monthly_high: 40 } }}
      />,
    );
    expect(await screen.findByText('Not reported yet')).toBeInTheDocument();
    expect(screen.getByText(/unavailable instead of treating it as \$0/i)).toBeInTheDocument();
  });

  it('lets an administrator set a limit and the addresses AWS emails', async () => {
    let saved: SpendLimit | null = null;
    const api = apiWith((requested, options) => {
      expect(requested).toBe(path);
      if (options?.method === 'PUT') {
        saved = limit({ state: 'WAITING_FOR_DEPLOYMENT' });
        return saved;
      }
      return saved ?? { project_id: 'project-1', configured: false, ...constants };
    });
    render(<SpendLimitPanel projectId="project-1" api={api} isAdmin />);
    expect(await screen.findByText(/DavDeploy never sends these emails/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Set a limit' }));
    await userEvent.type(screen.getByLabelText('Monthly limit (USD)'), '300');
    await userEvent.type(
      screen.getByLabelText('Alert emails'),
      'owner@example.com; team@example.com',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Save limit' }));
    await waitFor(() =>
      expect(api.request).toHaveBeenCalledWith(path, {
        method: 'PUT',
        body: { monthly_limit_usd: 300, alert_emails: ['owner@example.com', 'team@example.com'] },
      }),
    );
    expect(await screen.findByText(/first deployed/)).toBeInTheDocument();
  });

  it('refuses a limit that is not whole dollars before asking the server', async () => {
    const api = apiWith(() => limit());
    render(<SpendLimitPanel projectId="project-1" api={api} isAdmin />);
    await userEvent.click(await screen.findByRole('button', { name: 'Change' }));
    const amount = screen.getByLabelText('Monthly limit (USD)');
    await userEvent.clear(amount);
    await userEvent.type(amount, '0');
    await userEvent.click(screen.getByRole('button', { name: 'Save limit' }));
    // The field's own minimum and whole-dollar step stop the form being sent.
    expect(amount).toBeInvalid();
    expect(api.request).toHaveBeenCalledTimes(1);
  });

  it('names the one stack update an earlier deploy role stack needs', async () => {
    const api = apiWith(() =>
      limit({
        state: 'ROLE_UPDATE_REQUIRED',
        role_update: {
          stack_name: 'davdeploy-Connect-connection-1',
          template_url: 'https://templates.example/connect-v2.yaml',
          parameters: { ApplyTemplateUrl: 'https://templates.example/role-v6.yaml' },
        },
      }),
    );
    render(<SpendLimitPanel projectId="project-1" api={api} isAdmin={false} />);
    expect(await screen.findByText(/needs its latest update/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'davdeploy-Connect-connection-1' })).toHaveAttribute(
      'href',
      expect.stringContaining('filteringText=davdeploy-Connect-connection-1'),
    );
    expect(screen.getByText('https://templates.example/connect-v2.yaml')).toBeInTheDocument();
    expect(screen.getByText('ApplyTemplateUrl')).toBeInTheDocument();
    expect(screen.getByText('https://templates.example/role-v6.yaml')).toBeInTheDocument();
    // There is no second stack to add.
    expect(screen.queryByRole('button', { name: /turn on spend alerts/i })).not.toBeInTheDocument();
  });

  it('explains an organization account whose cost tag only the management account can turn on', async () => {
    const api = apiWith(() => limit({ cost_tag_state: 'NEEDS_MANAGEMENT_ACCOUNT' }));
    render(<SpendLimitPanel projectId="project-1" api={api} isAdmin={false} />);
    expect(await screen.findByText(/management account/)).toBeInTheDocument();
  });

  it('shows nothing when the limit cannot be read', async () => {
    const request = vi.fn(() => Promise.reject(new Error('not found')));
    const api = { request } as unknown as Parameters<typeof SpendLimitPanel>[0]['api'];
    const { container } = render(<SpendLimitPanel projectId="project-1" api={api} isAdmin />);
    await waitFor(() => expect(request).toHaveBeenCalled());
    await waitFor(() => expect(container).toBeEmptyDOMElement());
  });
});

describe('alert email helpers', () => {
  it('reads the email claim from an identity token, and nothing from a malformed one', () => {
    const payload = btoa(JSON.stringify({ email: 'owner@example.com', sub: 'x' }))
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
    expect(tokenEmail(`header.${payload}.signature`)).toBe('owner@example.com');
    expect(tokenEmail('not-a-token')).toBe('');
    expect(tokenEmail(null)).toBe('');
  });

  it('splits addresses on commas, semicolons and spaces', () => {
    expect(parseEmails(' a@example.com, b@example.org;c@example.net  ')).toEqual([
      'a@example.com',
      'b@example.org',
      'c@example.net',
    ]);
    expect(parseEmails('')).toEqual([]);
  });
});
