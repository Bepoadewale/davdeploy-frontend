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
});
