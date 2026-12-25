import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

const auth = vi.hoisted(() => ({
  profile: {
    user: { subject: 'creator', role: 'developer' as 'developer' | 'administrator' },
    workspace: { id: 'workspace-1', name: 'Workspace' },
  },
  api: { request: vi.fn() },
}));
vi.mock('../auth/AuthContext', () => ({ useAuth: () => auth }));

import PlanPage from './PlanPage';

function review(state: string, creator = 'creator') {
  return {
    id: 'revision-1',
    plan_id: 'plan-1',
    project_id: 'project-1',
    revision: 1,
    state,
    creator_subject: creator,
    content_digest: 'a'.repeat(64),
    content: {
      summary: { selected_profile: 'Serverless API' },
      resource_breakdown: [],
      application_analysis: {
        workload_spec: {
          monthly_budget_usd: 300,
          availability_target: '99.9%',
          data_classification: 'internal',
          requires_private_connectivity: true,
        },
      },
      security: [],
      cost_estimate: {},
      observability: {},
      risks_and_limitations: [],
    },
  };
}

function renderPlan() {
  render(
    <MemoryRouter initialEntries={['/plans/revision-1']}>
      <Routes>
        <Route path="/plans/:revisionId" element={<PlanPage />} />
        <Route path="/plans/revision-2" element={<div>Revision 2 opened</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('revising plan requirements', () => {
  afterEach(() => auth.api.request.mockReset());

  it('creates a revised draft from a rejected plan with the changed requirements', async () => {
    auth.api.request.mockImplementation((path: string, options?: { method?: string }) => {
      if (path === '/api/v1/customer-plan-revisions/revision-1')
        return Promise.resolve(review('REJECTED'));
      if (path === '/api/v1/customer-plans/plan-1/constraint-revisions' && options?.method)
        return Promise.resolve({ ...review('DRAFT'), id: 'revision-2', revision: 2 });
      return Promise.reject(new Error(`Unexpected ${path}`));
    });
    const user = userEvent.setup();
    renderPlan();

    await user.click(await screen.findByText('Change requirements'));
    const budget = screen.getByRole('spinbutton', { name: 'Monthly budget (USD)' });
    expect(budget).toHaveValue(300);
    expect(screen.getByRole('combobox', { name: 'Data classification' })).toHaveValue('internal');
    await user.clear(budget);
    await user.type(budget, '450');
    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Availability target' }),
      '99.99%',
    );
    await user.click(screen.getByRole('checkbox', { name: /reachable from the internet/i }));
    await user.click(
      screen.getByRole('button', { name: 'Create revised draft with these requirements' }),
    );

    expect(await screen.findByText('Revision 2 opened')).toBeInTheDocument();
    expect(auth.api.request).toHaveBeenCalledWith(
      '/api/v1/customer-plans/plan-1/constraint-revisions',
      expect.objectContaining({
        method: 'POST',
        body: {
          monthly_budget_usd: 450,
          availability_target: '99.99%',
          data_classification: 'internal',
          public_access: true,
        },
      }),
    );
  });

  it('is offered only to the plan creator, and not while a revision awaits a decision', async () => {
    auth.api.request.mockResolvedValue(review('SUBMITTED'));
    const { unmount } = render(
      <MemoryRouter initialEntries={['/plans/revision-1']}>
        <Routes>
          <Route path="/plans/:revisionId" element={<PlanPage />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(await screen.findByText('Serverless API', { selector: 'h1' })).toBeInTheDocument();
    expect(screen.queryByText('Change requirements')).not.toBeInTheDocument();
    unmount();

    auth.api.request.mockResolvedValue(review('DRAFT', 'someone-else'));
    renderPlan();
    expect(await screen.findByText('Serverless API', { selector: 'h1' })).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText('Change requirements')).not.toBeInTheDocument());
  });
});
