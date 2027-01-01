import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ api: { request: vi.fn() } }));
vi.mock('../auth/AuthContext', () => ({ useAuth: () => ({ api: state.api }) }));

import GitHubCallbackPage from './GitHubCallbackPage';

function renderAt(url: string) {
  render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/connections/github/callback" element={<GitHubCallbackPage />} />
        <Route path="/connections" element={<p>Connections page</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('GitHub connection callback', () => {
  const assign = vi.fn();
  beforeEach(() => {
    state.api.request.mockReset();
    assign.mockReset();
    vi.stubGlobal('location', { ...window.location, assign });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('binds the installations with the code and the workspace-signed state', async () => {
    state.api.request.mockResolvedValue({ installations: [] });
    renderAt('/connections/github/callback?code=abc&state=signed.state&installation_id=7');
    expect(await screen.findByText('Connections page')).toBeInTheDocument();
    expect(state.api.request).toHaveBeenCalledWith('/api/v1/github/connect', {
      method: 'POST',
      body: { code: 'abc', state: 'signed.state' },
      retrySafe: false,
    });
  });

  it('sends a plain install redirect through authorization, dropping any unsigned code', async () => {
    state.api.request.mockResolvedValue({
      install_url: null,
      authorize_url: 'https://github.com/login/oauth/authorize?state=s',
    });
    renderAt('/connections/github/callback?code=unsigned&installation_id=7&setup_action=install');
    await waitFor(() =>
      expect(assign).toHaveBeenCalledWith('https://github.com/login/oauth/authorize?state=s'),
    );
    expect(state.api.request).toHaveBeenCalledTimes(1);
    expect(state.api.request).toHaveBeenCalledWith('/api/v1/github/connect');
  });

  it('shows the API refusal', async () => {
    state.api.request.mockRejectedValue(
      new Error('GitHub connection was started in another workspace'),
    );
    renderAt('/connections/github/callback?code=abc&state=other');
    expect(
      await screen.findByText('GitHub connection was started in another workspace'),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to connections' })).toBeInTheDocument();
  });
});
