import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ api: { request: vi.fn() } }));
vi.mock('../auth/AuthContext', () => ({ useAuth: () => ({ api: state.api }) }));

import AgentsPage from './AgentsPage';

const app = {
  id: 'grant-1',
  name: 'Claude',
  host: 'claude.ai',
  scopes: [{ name: 'davdeploy:read', text: 'See your projects' }],
  connected_at: '2027-01-02T10:00:00',
  last_used_at: null,
  expires_at: '2027-04-02T10:00:00',
};

describe('Agents and CLI', () => {
  beforeEach(() => state.api.request.mockReset());

  it('gives the address and the install command', async () => {
    state.api.request.mockResolvedValue([]);
    render(<AgentsPage />);
    expect(await screen.findByText('Nothing is connected yet.')).toBeInTheDocument();
    expect(screen.getByLabelText('Claude Code setup')).toHaveTextContent(
      'claude mcp add --transport http davdeploy https://api.davdeploy.tech/mcp',
    );
    expect(screen.getByLabelText('CLI install setup')).toHaveTextContent(
      'uv tool install https://',
    );
  });

  it('disconnects an app', async () => {
    state.api.request.mockResolvedValueOnce([app]);
    state.api.request.mockResolvedValueOnce(undefined);
    state.api.request.mockResolvedValueOnce([]);
    render(<AgentsPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Disconnect Claude' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Claude is disconnected');
    expect(state.api.request).toHaveBeenCalledWith('/api/v1/agent-access/connections/grant-1', {
      method: 'DELETE',
      retrySafe: false,
    });
    await waitFor(() => expect(screen.queryByText('claude.ai')).not.toBeInTheDocument());
  });

  it('changes what an app may do, after a warning about deploying', async () => {
    const choices = [
      { name: 'davdeploy:read', text: 'See your projects', required: true },
      { name: 'davdeploy:deploy', text: 'Deploy approved plans', required: false },
    ];
    state.api.request.mockResolvedValueOnce([{ ...app, choices }]);
    state.api.request.mockRejectedValueOnce(new Error('Try again'));
    state.api.request.mockResolvedValueOnce(undefined);
    state.api.request.mockResolvedValueOnce([{ ...app, choices, scopes: choices }]);
    render(<AgentsPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Change permissions for Claude' }));
    const save = screen.getByRole('button', { name: 'Save permissions' });
    expect(save).toBeDisabled();
    expect(screen.getByRole('checkbox', { name: 'See your projects' })).toBeDisabled();
    const deploy = screen.getByRole('checkbox', { name: 'Deploy approved plans' });
    fireEvent.click(deploy);
    expect(screen.getByText(/add to your AWS bill/)).toBeInTheDocument();
    fireEvent.click(deploy);
    expect(screen.queryByText(/add to your AWS bill/)).not.toBeInTheDocument();
    fireEvent.click(deploy);
    fireEvent.click(save);
    expect(await screen.findByText('Try again')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Save permissions' }));
    expect(await screen.findByRole('status')).toHaveTextContent('permissions are changed');
    expect(state.api.request).toHaveBeenCalledWith('/api/v1/agent-access/connections/grant-1', {
      method: 'PUT',
      body: { scopes: ['davdeploy:read', 'davdeploy:deploy'] },
    });
    expect(screen.queryByRole('button', { name: 'Save permissions' })).not.toBeInTheDocument();
  });

  it('offers no change for the CLI, and cancelling changes nothing', async () => {
    const choices = [{ name: 'davdeploy:read', text: 'See your projects', required: true }];
    state.api.request.mockResolvedValue([
      { ...app, choices },
      { ...app, id: 'grant-2', name: 'DavDeploy CLI', choices: [] },
    ]);
    render(<AgentsPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Change permissions for Claude' }));
    expect(
      screen.queryByRole('button', { name: 'Change permissions for DavDeploy CLI' }),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('button', { name: 'Save permissions' })).not.toBeInTheDocument();
    expect(state.api.request).toHaveBeenCalledTimes(1);
  });
});
