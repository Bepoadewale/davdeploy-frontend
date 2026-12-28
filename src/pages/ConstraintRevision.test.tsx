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

describe('a static website custom domain', () => {
  afterEach(() => auth.api.request.mockReset());

  function staticReview(state: string, target: Record<string, unknown> = {}) {
    const base = review(state);
    return {
      ...base,
      content: {
        ...base.content,
        summary: { selected_profile: 'aws-s3-cloudfront-static' },
        target: { region: 'us-east-1', ...target },
      },
    };
  }

  it('sends the hostname only for a static website, and refuses a URL', async () => {
    auth.api.request.mockImplementation((path: string, options?: { method?: string }) => {
      if (path === '/api/v1/customer-plan-revisions/revision-1')
        return Promise.resolve(staticReview('DRAFT'));
      if (path === '/api/v1/customer-plans/plan-1/constraint-revisions' && options?.method)
        return Promise.resolve({ ...staticReview('DRAFT'), id: 'revision-2', revision: 2 });
      return Promise.reject(new Error(`Unexpected ${path}`));
    });
    const user = userEvent.setup();
    renderPlan();

    await user.click(await screen.findByText('Change requirements'));
    const field = screen.getByRole('textbox', { name: /Custom domain/ });
    await user.type(field, 'https://shop.example.com/');
    await user.click(
      screen.getByRole('button', { name: 'Create revised draft with these requirements' }),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Enter a hostname such as www.example.com',
    );

    await user.clear(field);
    await user.type(field, 'Shop.Example.com');
    await user.click(
      screen.getByRole('button', { name: 'Create revised draft with these requirements' }),
    );
    expect(await screen.findByText('Revision 2 opened')).toBeInTheDocument();
    expect(auth.api.request).toHaveBeenCalledWith(
      '/api/v1/customer-plans/plan-1/constraint-revisions',
      expect.objectContaining({
        body: expect.objectContaining({ custom_domain: 'shop.example.com' }),
      }),
    );
  });

  it('lets a serverless API choose an Amazon Bedrock model, and remove it', async () => {
    const serverless = (target: Record<string, unknown> = {}) => ({
      ...review('APPROVED'),
      content: {
        ...review('APPROVED').content,
        summary: { selected_profile: 'aws-lambda-api' },
        target: { region: 'us-east-1', ...target },
      },
    });
    const current = serverless();
    auth.api.request.mockImplementation((path: string, options?: { method?: string }) => {
      if (path === '/api/v1/customer-plan-revisions/revision-1') return Promise.resolve(current);
      if (path === '/api/v1/customer-plans/plan-1/constraint-revisions' && options?.method)
        return Promise.resolve({ ...current, id: 'revision-2', revision: 2 });
      return Promise.reject(new Error(`Unexpected ${path}`));
    });
    const user = userEvent.setup();
    renderPlan();
    await user.click(await screen.findByText('Change requirements'));
    await user.selectOptions(
      screen.getByRole('combobox', { name: /Amazon Bedrock model/ }),
      'us.amazon.nova-2-lite-v1:0',
    );
    await user.click(
      screen.getByRole('button', { name: 'Create revised draft with these requirements' }),
    );
    expect(await screen.findByText('Revision 2 opened')).toBeInTheDocument();
    expect(auth.api.request).toHaveBeenCalledWith(
      '/api/v1/customer-plans/plan-1/constraint-revisions',
      expect.objectContaining({
        body: expect.objectContaining({ model_access: 'us.amazon.nova-2-lite-v1:0' }),
      }),
    );
  });

  it('offers no model choice outside serverless APIs', async () => {
    auth.api.request.mockResolvedValue(review('DRAFT'));
    const user = userEvent.setup();
    renderPlan();
    await user.click(await screen.findByText('Change requirements'));
    expect(
      screen.queryByRole('combobox', { name: /Amazon Bedrock model/ }),
    ).not.toBeInTheDocument();
  });

  it.each([
    ['aws-ec2-managed', 'a virtual machine'],
    ['aws-gpu-inference', 'GPU inference'],
    ['aws-eks-governed', 'Kubernetes'],
  ])('offers the domain field for %s (%s), served through CloudFront', async (profile) => {
    const base = review('DRAFT');
    const hosted = {
      ...base,
      content: {
        ...base.content,
        summary: { selected_profile: profile },
        target: { region: 'us-east-1' },
      },
    };
    auth.api.request.mockImplementation((path: string, options?: { method?: string }) => {
      if (path === '/api/v1/customer-plan-revisions/revision-1') return Promise.resolve(hosted);
      if (path === '/api/v1/customer-plans/plan-1/constraint-revisions' && options?.method)
        return Promise.resolve({ ...hosted, id: 'revision-2' });
      return Promise.resolve(hosted);
    });
    const user = userEvent.setup();
    renderPlan();
    await user.click(await screen.findByText('Change requirements'));
    await user.type(screen.getByRole('textbox', { name: /Custom domain/ }), 'App.Example.com');
    await user.click(
      screen.getByRole('button', { name: 'Create revised draft with these requirements' }),
    );
    await waitFor(() =>
      expect(auth.api.request).toHaveBeenCalledWith(
        '/api/v1/customer-plans/plan-1/constraint-revisions',
        expect.objectContaining({
          body: expect.objectContaining({ custom_domain: 'app.example.com' }),
        }),
      ),
    );
  });

  it('offers no domain field for other workloads', async () => {
    auth.api.request.mockResolvedValue(review('DRAFT'));
    const user = userEvent.setup();
    renderPlan();
    await user.click(await screen.findByText('Change requirements'));
    expect(screen.queryByRole('textbox', { name: /Custom domain/ })).not.toBeInTheDocument();
  });

  it('shows the records to add and which ones public DNS already answers', async () => {
    auth.api.request.mockImplementation((path: string) => {
      if (path === '/api/v1/customer-plan-revisions/revision-1')
        return Promise.resolve({
          ...staticReview('APPROVED', { custom_domain: 'calc.example.com' }),
          governs_deployment: false,
        });
      if (path === '/api/v1/customer-plan-revisions/revision-1/custom-domain')
        return Promise.resolve({
          hostname: 'calc.example.com',
          stage: 'AWAITING_DNS',
          records: [
            {
              name: '_abc.calc.example.com',
              type: 'CNAME',
              value: '_xyz.acm-validations.aws',
              purpose: 'Lets AWS Certificate Manager issue the certificate.',
              published: true,
            },
            {
              name: 'calc.example.com',
              type: 'CNAME',
              value: 'd1abc.cloudfront.net',
              purpose: 'Points the hostname at the site.',
              published: false,
            },
          ],
        });
      return Promise.resolve([]);
    });
    renderPlan();

    expect(await screen.findByText(/Add these records at your DNS provider/)).toBeInTheDocument();
    expect(screen.getByText('_xyz.acm-validations.aws')).toBeInTheDocument();
    expect(screen.getByText('Found in public DNS')).toBeInTheDocument();
    expect(screen.getByText('Not found in public DNS yet')).toBeInTheDocument();
  });

  it('does not claim the site is served while the hostname is still attaching', async () => {
    auth.api.request.mockImplementation((path: string) => {
      if (path === '/api/v1/customer-plan-revisions/revision-1')
        return Promise.resolve({
          ...staticReview('APPROVED', { custom_domain: 'calc.example.com' }),
          governs_deployment: false,
        });
      if (path === '/api/v1/customer-plan-revisions/revision-1/custom-domain')
        return Promise.resolve({ hostname: 'calc.example.com', stage: 'ATTACHING', records: [] });
      return Promise.resolve([]);
    });
    renderPlan();

    expect(
      await screen.findByText(/does not serve HTTPS with its certificate yet/),
    ).toBeInTheDocument();
    expect(screen.queryByText('The site is served at your hostname.')).not.toBeInTheDocument();
  });
});
