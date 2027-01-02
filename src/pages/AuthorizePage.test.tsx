import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  auth: {
    api: { request: vi.fn() },
    profile: null as null | { workspace: { name: string } },
    loading: false,
  },
}));
vi.mock('../auth/AuthContext', () => ({ useAuth: () => state.auth }));

import { afterSignIn } from '../auth/pendingApproval';
import AuthorizePage from './AuthorizePage';

const SEARCH =
  '?client_id=reg_x&redirect_uri=https%3A%2F%2Fapp.example.com%2Fcb&response_type=code&code_challenge=c&code_challenge_method=S256&state=s&extra=ignored';
const details = {
  client_name: 'Example app',
  client_host: null,
  first_party: false,
  returns_to: 'app.example.com',
  returns_to_this_computer: false,
  days: 90,
  scopes: [
    { name: 'davdeploy:read', text: 'See your projects', requested: true, required: true },
    { name: 'davdeploy:plan', text: 'Create plans', requested: true, required: false },
    { name: 'davdeploy:deploy', text: 'Deploy approved plans', requested: true, required: false },
  ],
};

function open() {
  render(
    <MemoryRouter initialEntries={[`/authorize${SEARCH}`]}>
      <Routes>
        <Route path="/authorize" element={<AuthorizePage />} />
        <Route path="/login" element={<p>Sign-in page</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('approving an app', () => {
  const assign = vi.fn();
  const request = state.auth.api.request;
  beforeEach(() => {
    window.sessionStorage.clear();
    request.mockReset();
    assign.mockReset();
    state.auth.profile = { workspace: { name: 'Acme' } };
    vi.stubGlobal('location', { ...window.location, assign });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('asks the person to sign in first, then returns to the same request', async () => {
    state.auth.profile = null;
    open();
    expect(await screen.findByText('Sign-in page')).toBeInTheDocument();
    expect(afterSignIn()).toBe(`/authorize${SEARCH}`);
    expect(request).not.toHaveBeenCalled();
  });

  it('forgets a request left waiting too long', () => {
    window.sessionStorage.setItem(
      'davdeploy.pending-approval',
      JSON.stringify({ search: SEARCH, at: Date.now() - 31 * 60_000 }),
    );
    expect(afterSignIn()).toBe('/overview');
  });

  it('says an unverified name is unverified and never ticks deploying in advance', async () => {
    request.mockResolvedValue(details);
    open();
    expect(await screen.findByText(/Not verified/)).toBeInTheDocument();
    expect(screen.getByText('app.example.com')).toBeInTheDocument();
    expect(screen.getByLabelText('Create plans')).toBeChecked();
    expect(screen.getByLabelText('Deploy approved plans')).not.toBeChecked();
    expect(screen.getByLabelText('See your projects')).toBeDisabled();
  });

  it('sends only what was ticked and returns to the app', async () => {
    request.mockResolvedValueOnce(details);
    request.mockResolvedValueOnce({ redirect_to: 'https://app.example.com/cb?code=1' });
    open();
    fireEvent.click(await screen.findByLabelText('Create plans'));
    fireEvent.click(screen.getByLabelText('Deploy approved plans'));
    fireEvent.click(screen.getByRole('button', { name: 'Allow' }));
    await waitFor(() => expect(assign).toHaveBeenCalledWith('https://app.example.com/cb?code=1'));
    const body = request.mock.calls[1]?.[1].body;
    expect(body.approve).toBe(true);
    expect(body.scopes).toEqual(['davdeploy:read', 'davdeploy:deploy']);
    expect(body.request).not.toHaveProperty('extra');
    expect(screen.getByText('You can close this tab.')).toBeInTheDocument();
  });

  it('can refuse', async () => {
    request.mockResolvedValueOnce(details);
    request.mockResolvedValueOnce({ redirect_to: 'https://app.example.com/cb?error=x' });
    open();
    fireEvent.click(await screen.findByRole('button', { name: 'Don’t allow' }));
    await waitFor(() => expect(assign).toHaveBeenCalled());
    expect(request.mock.calls[1]?.[1].body.approve).toBe(false);
  });

  it('never follows an unsafe address and shows a refused request', async () => {
    request.mockResolvedValueOnce(details);
    request.mockResolvedValueOnce({ redirect_to: 'javascript:alert(1)' });
    open();
    fireEvent.click(await screen.findByRole('button', { name: 'Allow' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('not safe');
    expect(assign).not.toHaveBeenCalled();
  });

  it('shows why a request is not valid and offers no way to allow it', async () => {
    request.mockRejectedValue(new Error('DavDeploy does not know this app'));
    open();
    expect(await screen.findByText('DavDeploy does not know this app')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Allow' })).not.toBeInTheDocument();
  });
});
