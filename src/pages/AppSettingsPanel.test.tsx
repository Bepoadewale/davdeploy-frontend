import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AppSettings } from '../api/contracts';
import { parseVariables } from '../utils/appSettings';
import { AppSettingsPanel } from './AppSettingsPanel';

const base = '/api/v1/projects/project-1/app-settings';
const arn =
  'arn:aws:secretsmanager:us-east-1:123456789012:secret:davdeploy-0123456789abcdef0123/app/API_KEY-AbCdEf';

function settings(overrides: Partial<AppSettings> = {}): AppSettings {
  return {
    project_id: 'project-1',
    variables: { APP_MODE: 'live' },
    secrets: [{ name: 'API_KEY', secret_arn: arn, region: 'us-east-1' }],
    secret_values_stored_by_davdeploy: false,
    role_update: null,
    ...overrides,
  };
}

function apiWith(
  handler: (path: string, options?: { method?: string; body?: unknown }) => unknown,
) {
  const request = vi.fn((requested: string, options?: { method?: string; body?: unknown }) => {
    try {
      return Promise.resolve(handler(requested, options));
    } catch (reason) {
      return Promise.reject(reason);
    }
  });
  return { request } as unknown as Parameters<typeof AppSettingsPanel>[0]['api'] & {
    request: typeof request;
  };
}

describe('application settings panel', () => {
  afterEach(() => vi.restoreAllMocks());

  it('lists variables and secret names, never secret values', async () => {
    const api = apiWith(() => settings());
    render(<AppSettingsPanel projectId="project-1" api={api} isAdmin={false} />);
    expect(await screen.findByText('APP_MODE')).toBeInTheDocument();
    expect(screen.getByText('live')).toBeInTheDocument();
    expect(screen.getByText('API_KEY')).toBeInTheDocument();
    expect(screen.getByText(/stored in Secrets Manager \(us-east-1\)/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit variables' })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Secret value')).not.toBeInTheDocument();
  });

  it('saves variables as NAME=value lines', async () => {
    const api = apiWith(() => settings());
    render(<AppSettingsPanel projectId="project-1" api={api} isAdmin />);
    await userEvent.click(await screen.findByRole('button', { name: 'Edit variables' }));
    const box = screen.getByLabelText(/Variables, one NAME=value per line/);
    await userEvent.clear(box);
    await userEvent.type(box, 'APP_MODE=live{enter}GREETING=hello=world');
    await userEvent.click(screen.getByRole('button', { name: 'Save variables' }));
    await waitFor(() =>
      expect(api.request).toHaveBeenCalledWith(`${base}/variables`, {
        method: 'PUT',
        body: { variables: { APP_MODE: 'live', GREETING: 'hello=world' } },
      }),
    );
  });

  it('sends a secret once and clears its value from the page', async () => {
    const api = apiWith(() => settings({ secrets: [] }));
    render(<AppSettingsPanel projectId="project-1" api={api} isAdmin />);
    await userEvent.type(await screen.findByLabelText('Secret name'), 'stripe_api_key');
    await userEvent.type(screen.getByLabelText('Secret value'), 'sk_live_123');
    await userEvent.click(screen.getByRole('button', { name: 'Save secret' }));
    await waitFor(() =>
      expect(api.request).toHaveBeenCalledWith(`${base}/secrets/STRIPE_API_KEY`, {
        method: 'PUT',
        body: { value: 'sk_live_123' },
      }),
    );
    expect(screen.getByLabelText('Secret value')).toHaveValue('');
  });

  it('names the one stack update when the deploy role predates secrets', async () => {
    const update = {
      stack_name: 'davdeploy-NovaApply-connection-1',
      template_url: 'https://example.com/t.yaml',
    };
    const api = apiWith((path, options) => {
      if (options?.method === 'PUT')
        throw new Error('role_update_required: the stack needs its latest update');
      return settings({ secrets: [], role_update: update });
    });
    render(<AppSettingsPanel projectId="project-1" api={api} isAdmin />);
    await userEvent.type(await screen.findByLabelText('Secret name'), 'API_KEY');
    await userEvent.type(screen.getByLabelText('Secret value'), 'value');
    await userEvent.click(screen.getByRole('button', { name: 'Save secret' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('needs its latest update');
    expect(screen.getByRole('link', { name: update.stack_name })).toBeInTheDocument();
  });

  it('deletes a secret by name', async () => {
    const api = apiWith(() => settings());
    render(<AppSettingsPanel projectId="project-1" api={api} isAdmin />);
    await userEvent.click(await screen.findByRole('button', { name: 'Delete API_KEY' }));
    await waitFor(() =>
      expect(api.request).toHaveBeenCalledWith(`${base}/secrets/API_KEY`, { method: 'DELETE' }),
    );
  });

  it('parses only well-formed lines', () => {
    expect(parseVariables('# comment\n\nA=1\nB = two ').variables).toEqual({ A: '1', B: ' two' });
    expect(parseVariables('lower=1').error).toMatch(/Line 1/);
    expect(parseVariables('=1').error).toMatch(/Line 1/);
  });

  it('sets the health check path the service is probed at', async () => {
    const api = apiWith((path, options) => {
      if (options?.method === 'PUT') return settings({ health_path: '/home' });
      return settings();
    });
    render(<AppSettingsPanel projectId="project-1" api={api} isAdmin />);
    const field = await screen.findByLabelText('Health check path');
    await userEvent.type(field, '/home');
    await userEvent.click(screen.getByRole('button', { name: 'Save health check path' }));
    await waitFor(() =>
      expect(api.request).toHaveBeenCalledWith(`${base}/health-path`, {
        method: 'PUT',
        body: { health_path: '/home' },
      }),
    );
    // Saving reloads the panel, which replaces the field.
    await waitFor(() => expect(field).not.toBeInTheDocument());
    const reloaded = await screen.findByLabelText('Health check path');
    await userEvent.clear(reloaded);
    await userEvent.type(reloaded, 'home');
    await userEvent.click(screen.getByRole('button', { name: 'Save health check path' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('starts with /');
  });
});
