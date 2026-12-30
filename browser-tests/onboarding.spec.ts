import { expect, test, type Page } from '@playwright/test';

const profile = {
  user: { subject: 'fixture-founder', role: 'administrator' },
  workspace: { id: 'workspace-fixture', name: 'Fixture workspace', organization_id: 'org-fixture' },
};

const approvedRevision = {
  id: 'revision-1',
  plan_id: 'plan-1',
  project_id: 'project-1',
  revision: 1,
  state: 'APPROVED',
  creator_subject: 'fixture-founder',
  content_digest: 'a'.repeat(64),
  content: {
    summary: { selected_profile: 'App Runner', why: 'Lowest-complexity option for this API.' },
    resource_breakdown: [
      { name: 'Application', service: 'Managed application runtime', purpose: 'Run the API' },
    ],
    security: ['Private customer data'],
    cost_estimate: { monthly_low: 20, monthly_high: 50, assumptions: ['Fixture estimate'] },
    observability: {},
    risks_and_limitations: ['A generated plan must be reviewed before deployment.'],
  },
  terraform_plan_reviews: [],
  cloud_execution_runs: [],
};

async function mockApi(page: Page) {
  await page.route('http://api.fixture/api/v1/**', async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname;
    const method = route.request().method();
    const json = (body: unknown, status = 200) =>
      route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });

    if (path.endsWith('/auth/local-login') && method === 'POST')
      return json({ access_token: 'fixture-browser-token' });
    if (path.endsWith('/me')) return json(profile);
    if (path.endsWith('/dashboard'))
      return json({ workspace: profile.workspace, projects: [], cloud_connections: [], plans: [] });
    if (path.endsWith('/admin/customer-plan-revisions')) return json([]);
    if (path.endsWith('/generated-plan-apply-runs'))
      return json({ project_id: 'project-1', items: [], next_cursor: null });
    if (path.endsWith('/github/connection'))
      return json({
        execution: 'LIVE_READ_ONLY',
        installations: [{ id: 'install-1', account_login: 'acme', account_type: 'Organization' }],
        install_url: 'https://github.com/apps/davdeploy/installations/new',
        webhooks_enabled: false,
        installation_states: [],
      });
    if (path.endsWith('/github/installations/install-1/repositories'))
      return json([
        {
          full_name: 'acme/fixture-service',
          html_url: 'https://github.com/acme/fixture-service',
          default_branch: 'main',
        },
      ]);
    if (path.endsWith('/github/installations/install-1/repositories/acme/fixture-service/branches'))
      return json({ branches: ['main'] });
    if (path.endsWith('/cloud-connections') && method === 'GET') return json([]);
    if (path.endsWith('/cloud-connections') && method === 'POST')
      return json({ id: 'connection-1', display_name: 'AWS account 123456789012' });
    if (path.endsWith('/aws-quick-create'))
      return json({ quick_create_url: 'https://console.aws.amazon.com/cloudformation/review' });
    return json({ detail: `Unexpected browser fixture request: ${method} ${path}` }, 500);
  });
}

test.beforeEach(async ({ page }) => {
  await mockApi(page);
});

test('public Team and About pages remain available without workspace sign-in', async ({ page }) => {
  await page.goto('/team');
  await expect(page.getByRole('heading', { name: 'Meet the founder.' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Adewale Ayeni-Bepo' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'About Us' })).toHaveAttribute('href', '/about');

  await page.goto('/about');
  await expect(
    page.getByRole('heading', { name: 'Clearer infrastructure choices.' }),
  ).toBeVisible();
  await expect(
    page.getByText(/AWS is DavDeploy's initial implemented cloud provider/i),
  ).toBeVisible();
  await expect(page.getByText('They are not available today.')).toBeVisible();
});

test('public homepage serves official local brand media at desktop and mobile widths', async ({
  page,
}) => {
  await page.goto('/');

  await expect(page.getByRole('link', { name: 'DavDeploy home' }).first()).toBeVisible();
  await expect(page.locator('.ac3-hero-media .website-media-poster')).toHaveAttribute(
    'src',
    '/media/davdeploy/hero-idea-to-architecture-poster.jpg',
  );
  await expect(page.locator('.ac3-hero-media source')).toHaveAttribute(
    'src',
    '/media/davdeploy/hero-idea-to-architecture.mp4',
  );
  await expect(page.getByRole('button', { name: /architecture illustration/i })).toBeVisible();
  await expect(page.getByText('Cost is more than compute.')).toBeVisible();
});

async function signInToFixtureWorkspace(page: Page, role: 'Developer' | 'Administrator') {
  await page.goto('/login');
  await page.getByRole('button', { name: role }).click();
  await expect(page).toHaveURL(/\/overview$/);
  await expect(page.getByRole('heading', { name: 'Start with a clear cloud plan.' })).toBeVisible();
}

async function navigateWorkspace(page: Page, path: '/connections' | '/plans/new') {
  const menu = page.getByRole('button', { name: 'Menu' });
  if (await menu.isVisible()) await menu.click();
  await page.locator(`a[href="${path}"]`).first().click();
  await expect(page).toHaveURL(new RegExp(`${path.replace('/', '\\/')}$`));
}

test('local fixture sign-in reaches the first-plan workspace state', async ({ page }) => {
  await signInToFixtureWorkspace(page, 'Developer');

  await expect(page.getByRole('heading', { name: 'Start with a clear cloud plan.' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Start setup' })).toHaveAttribute(
    'href',
    '/plans/new',
  );
  await expect(page.getByRole('list', { name: 'First deployment setup' })).toBeVisible();
  await expect(page.getByText('Connect your AWS account', { exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'AWS connection steps' })).toHaveAttribute(
    'href',
    '/connections',
  );

  const startSetup = page.getByRole('link', { name: 'Start setup' });
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  });
  let reachedByKeyboard = false;
  for (let index = 0; index < 60; index += 1) {
    await page.keyboard.press('Tab');
    if (await startSetup.evaluate((element) => element === document.activeElement)) {
      reachedByKeyboard = true;
      break;
    }
  }
  expect(reachedByKeyboard).toBe(true);
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/plans\/new$/);
});

test('first-plan guide marks AWS verification only from backend connection state', async ({
  page,
}) => {
  await page.route('http://api.fixture/api/v1/me', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        ...profile,
        user: { ...profile.user, role: 'developer' },
      }),
    }),
  );
  await page.route('http://api.fixture/api/v1/dashboard', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        workspace: profile.workspace,
        projects: [],
        plans: [],
        cloud_connections: [
          {
            id: 'connection-verified',
            display_name: 'Customer AWS account',
            provider: 'aws',
            setup_state: 'VERIFIED',
          },
        ],
      }),
    }),
  );
  await signInToFixtureWorkspace(page, 'Developer');

  await expect(page.getByText('AWS account verified')).toBeVisible();
  await expect(page.getByText(/plan and deploy roles are reviewed separately/i)).toBeVisible();
  await expect(page.getByRole('link', { name: 'View', exact: true })).toHaveAttribute(
    'href',
    '/connections',
  );
});

test('first-plan onboarding meets automated WCAG 2.2 AA checks', async ({ page }) => {
  await signInToFixtureWorkspace(page, 'Developer');
  await page.addScriptTag({
    path: new URL('../node_modules/axe-core/axe.min.js', import.meta.url).pathname,
  });
  const violations = await page.evaluate(async () => {
    const axe = (
      window as unknown as {
        axe?: {
          run: (
            context: Document,
            options: { runOnly: { type: 'tag'; values: string[] } },
          ) => Promise<{
            violations: Array<{
              id: string;
              impact: string | null;
              help: string;
              nodes: Array<{ target: string[]; failureSummary: string | null }>;
            }>;
          }>;
        };
      }
    ).axe;
    if (!axe) throw new Error('axe-core did not load in the browser.');
    const result = await axe.run(document, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
    });
    return result.violations.map(({ id, impact, help, nodes }) => ({
      id,
      impact,
      help,
      nodes: nodes.map(({ target, failureSummary }) => ({ target, failureSummary })),
    }));
  });
  expect(violations).toEqual([]);
});

test('AWS connection setup offers one bounded stack and never administrator access', async ({
  page,
}) => {
  await signInToFixtureWorkspace(page, 'Administrator');
  await navigateWorkspace(page, '/connections');

  await expect(page.getByRole('heading', { name: 'Customer-owned environments' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Attach an existing role/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /Read-only access/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /Plan and deploy/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Connect account' })).toBeDisabled();
  await expect(
    page.getByText(/AdministratorAccess|deployment pilot|create, change, and delete/i),
  ).toHaveCount(0);
});

test('plan setup keeps provider limits and input errors in plain English', async ({ page }) => {
  await signInToFixtureWorkspace(page, 'Developer');
  await navigateWorkspace(page, '/plans/new');

  await expect(page.getByRole('heading', { name: 'Start with the outcome.' })).toBeVisible();
  await expect(page.getByLabel('AWS account ID')).toBeVisible();
  await expect(page.getByLabel('Cloud provider')).toHaveCount(0);
  await page.getByLabel('AWS account ID').fill('12345678901');
  await expect(
    page.getByText(/DavDeploy never asks your browser for cloud credentials/i),
  ).toBeVisible();
});

test('approved plan leads with current status and keeps future stages collapsed', async ({
  page,
}) => {
  await page.route('http://api.fixture/api/v1/customer-plan-revisions/revision-1', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(approvedRevision),
    }),
  );
  await page.route('http://api.fixture/api/v1/projects/project-1/generated-plan-runs?*', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        project_id: 'project-1',
        items: [
          {
            id: 'run-1',
            project_id: 'project-1',
            revision_id: 'revision-1',
            revision_sha256: 'a'.repeat(64),
            proposal_sha256: 'b'.repeat(64),
            state: 'PLAN_READY_REVIEW_ONLY',
            plan_title: 'Support API',
            revision_number: 1,
          },
        ],
        next_cursor: null,
      }),
    }),
  );

  await signInToFixtureWorkspace(page, 'Administrator');
  await page.evaluate(() => {
    window.history.pushState({}, '', '/plans/revision-1');
    window.dispatchEvent(new PopStateEvent('popstate'));
  });

  await expect(page.getByText('Current status')).toBeVisible();
  await expect(page.getByText('Plan created; costed review is still needed')).toBeVisible();
  const stageDetails = page.locator('.deployment-details');
  await expect(stageDetails).not.toHaveAttribute('open', '');
  await expect(stageDetails.getByRole('list', { name: 'Deployment progress' })).toBeHidden();

  await page.getByText('View all deployment stages').click();
  await expect(stageDetails).toHaveAttribute('open', '');
  await expect(stageDetails.getByRole('list', { name: 'Deployment progress' })).toBeVisible();
  await expect(stageDetails.getByRole('listitem')).toHaveCount(5);
});

test('mobile navigation keeps support and product boundaries reachable', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile', 'mobile-only navigation contract');
  await signInToFixtureWorkspace(page, 'Developer');
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('link', { name: 'Help and updates' }).click();

  await expect(page.getByRole('heading', { name: 'Plan. Approve. Prepare.' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Contact support' })).toHaveAttribute(
    'href',
    'mailto:support@davdeploy.tech',
  );
});

test('an administrator approves, deploys and then plans a teardown from the plan page', async ({
  page,
}) => {
  const revision = {
    ...approvedRevision,
    content: { ...approvedRevision.content, summary: { selected_profile: 'Serverless API' } },
  };
  let approved = false;
  let deployed = false;
  let teardownRequested = false;
  const planRun = {
    id: 'run-1',
    project_id: 'project-1',
    revision_id: 'revision-1',
    revision_sha256: 'a'.repeat(64),
    proposal_sha256: 'b'.repeat(64),
    plan_mode: 'apply',
    state: 'PLAN_READY_REVIEW_ONLY',
    artifact_id: 'artifact-1',
    plan_title: 'Support API',
    revision_number: 1,
  };
  const json = (body: unknown) => ({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify(body),
  });
  await page.route('http://api.fixture/api/v1/customer-plan-revisions/revision-1', (route) =>
    route.fulfill(json(revision)),
  );
  await page.route(
    'http://api.fixture/api/v1/customer-plan-revisions/revision-1/generated-plan-runs',
    (route) => {
      teardownRequested = true;
      return route.fulfill(
        json({ ...planRun, id: 'run-2', plan_mode: 'destroy', state: 'QUEUED' }),
      );
    },
  );
  await page.route('http://api.fixture/api/v1/projects/project-1/generated-plan-runs?*', (route) =>
    route.fulfill(
      json({
        project_id: 'project-1',
        items: teardownRequested
          ? [
              {
                ...planRun,
                id: 'run-2',
                plan_mode: 'destroy',
                state: 'PREPARING',
                artifact_id: null,
              },
              planRun,
            ]
          : [planRun],
        next_cursor: null,
      }),
    ),
  );
  await page.route(
    'http://api.fixture/api/v1/projects/project-1/generated-plan-apply-runs?*',
    (route) =>
      route.fulfill(
        json({
          project_id: 'project-1',
          items: deployed
            ? [
                {
                  id: 'apply-1',
                  project_id: 'project-1',
                  plan_title: 'Support API',
                  revision_id: 'revision-1',
                  revision_number: 1,
                  source_plan_run_id: 'run-1',
                  artifact_id: 'artifact-1',
                  plan_mode: 'apply',
                  state: 'APPLIED_HEALTHY',
                },
              ]
            : [],
          next_cursor: null,
        }),
      ),
  );
  await page.route('http://api.fixture/api/v1/generated-plan-artifacts/artifact-1', (route) =>
    route.fulfill(
      json({
        id: 'artifact-1',
        revision_id: 'revision-1',
        plan_mode: 'apply',
        manifest_sha256: 'c'.repeat(64),
        target: { account_id: '123456789012', region: 'us-east-1' },
        policy: { verdict: 'REVIEW_REQUIRED', findings: [] },
        summary: { create_count: 20, update_count: 0, replacement_count: 0, delete_count: 0 },
        pricing: {
          status: 'COMPLETE',
          currency: 'USD',
          monthly_low_minor: 120,
          monthly_high_minor: 480,
          monthly_budget_minor: 30000,
        },
        approval_allowed: !approved,
        approval_blockers: approved ? ['ALREADY_APPROVED'] : [],
        permission_preflight: {
          status: 'PASSED',
          blocker: null,
          missing_permissions: [],
          missing_role_actions: [],
          role_update: null,
        },
        state: approved ? 'APPROVED' : 'AWAITING_HUMAN_APPROVAL',
        approval: approved ? { is_self_approval: true } : null,
      }),
    ),
  );
  await page.route(
    'http://api.fixture/api/v1/generated-plan-artifacts/artifact-1/approve',
    (route) => {
      approved = true;
      return route.fulfill(json({ approval: {} }));
    },
  );
  await page.route(
    'http://api.fixture/api/v1/generated-plan-artifacts/artifact-1/apply',
    (route) => {
      deployed = true;
      return route.fulfill(json({ id: 'apply-1', state: 'QUEUED' }));
    },
  );

  await signInToFixtureWorkspace(page, 'Administrator');
  await page.evaluate(() => {
    window.history.pushState({}, '', '/plans/revision-1');
    window.dispatchEvent(new PopStateEvent('popstate'));
  });

  const actions = page.locator('.deployment-actions');
  await expect(actions.getByText('20 to create')).toBeVisible();
  if (process.env.SCREENSHOT_DIR)
    await actions.screenshot({
      path: `${process.env.SCREENSHOT_DIR}/review-${test.info().project.name}.png`,
    });
  await actions.getByRole('button', { name: 'Approve this plan' }).click();
  await actions.getByRole('button', { name: 'Deploy now' }).click();
  await expect(page.getByText('Deployed and healthy')).toBeVisible();
  if (process.env.SCREENSHOT_DIR)
    await page.locator('.approved-progress').screenshot({
      path: `${process.env.SCREENSHOT_DIR}/deployed-${test.info().project.name}.png`,
    });
  await actions.getByRole('button', { name: 'Plan teardown' }).click();
  await expect(page.getByText('Teardown planning is in progress')).toBeVisible();
});

test('a database teardown keeps its final snapshot unless the administrator chooses otherwise', async ({
  page,
}) => {
  const revision = {
    ...approvedRevision,
    content: {
      ...approvedRevision.content,
      summary: { selected_profile: 'Container + PostgreSQL' },
    },
  };
  let applyBody: Record<string, unknown> | null = null;
  const run = {
    project_id: 'project-1',
    revision_id: 'revision-1',
    revision_sha256: 'a'.repeat(64),
    proposal_sha256: 'b'.repeat(64),
    state: 'PLAN_READY_REVIEW_ONLY',
    plan_title: 'Support API',
    revision_number: 1,
  };
  const applyRun = {
    project_id: 'project-1',
    plan_title: 'Support API',
    revision_id: 'revision-1',
    revision_number: 1,
  };
  const json = (body: unknown) => ({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify(body),
  });
  await page.route('http://api.fixture/api/v1/customer-plan-revisions/revision-1', (route) =>
    route.fulfill(json(revision)),
  );
  await page.route('http://api.fixture/api/v1/projects/project-1/generated-plan-runs?*', (route) =>
    route.fulfill(
      json({
        project_id: 'project-1',
        items: [
          { ...run, id: 'run-2', plan_mode: 'destroy', artifact_id: 'artifact-2' },
          { ...run, id: 'run-1', plan_mode: 'apply', artifact_id: 'artifact-1' },
        ],
        next_cursor: null,
      }),
    ),
  );
  await page.route(
    'http://api.fixture/api/v1/projects/project-1/generated-plan-apply-runs?*',
    (route) =>
      route.fulfill(
        json({
          project_id: 'project-1',
          items: [
            ...(applyBody
              ? [
                  {
                    ...applyRun,
                    id: 'apply-2',
                    source_plan_run_id: 'run-2',
                    artifact_id: 'artifact-2',
                    plan_mode: 'destroy',
                    state: 'DESTROYED_VERIFIED',
                    database_snapshots: [
                      {
                        name: 'davdeploy-793299cdaef585050a65-final-75990aa8869f',
                        status:
                          applyBody.database_final_snapshot === 'DISCARD'
                            ? 'DISCARDED'
                            : 'RETAINED',
                        region: 'us-east-1',
                      },
                    ],
                  },
                ]
              : []),
            {
              ...applyRun,
              id: 'apply-1',
              source_plan_run_id: 'run-1',
              artifact_id: 'artifact-1',
              plan_mode: 'apply',
              state: 'APPLIED_HEALTHY',
            },
          ],
          next_cursor: null,
        }),
      ),
  );
  await page.route('http://api.fixture/api/v1/generated-plan-artifacts/artifact-2', (route) =>
    route.fulfill(
      json({
        id: 'artifact-2',
        revision_id: 'revision-1',
        plan_mode: 'destroy',
        manifest_sha256: 'c'.repeat(64),
        target: { account_id: '123456789012', region: 'us-east-1' },
        policy: { verdict: 'ELIGIBLE_FOR_HUMAN_REVIEW', findings: [] },
        summary: { create_count: 0, update_count: 0, replacement_count: 0, delete_count: 14 },
        pricing: {
          status: 'COMPLETE',
          currency: 'USD',
          monthly_low_minor: 0,
          monthly_high_minor: 0,
        },
        approval_allowed: false,
        approval_blockers: ['ALREADY_APPROVED'],
        permission_preflight: {
          status: 'PASSED',
          blocker: null,
          missing_permissions: [],
          missing_role_actions: [],
          role_update: null,
        },
        database_final_snapshot_choice: true,
        state: 'APPROVED',
        approval: { is_self_approval: true },
      }),
    ),
  );
  await page.route(
    'http://api.fixture/api/v1/generated-plan-artifacts/artifact-2/apply',
    (route) => {
      applyBody = route.request().postDataJSON() as Record<string, unknown>;
      return route.fulfill(json({ id: 'apply-2', state: 'QUEUED' }));
    },
  );

  await signInToFixtureWorkspace(page, 'Administrator');
  await page.evaluate(() => {
    window.history.pushState({}, '', '/plans/revision-1');
    window.dispatchEvent(new PopStateEvent('popstate'));
  });

  const actions = page.locator('.deployment-actions');
  const keep = actions.getByRole('radio', { name: /keep a final snapshot/i });
  await expect(keep).toBeChecked();
  await expect(actions.getByRole('button', { name: 'Tear down now' })).toBeVisible();
  if (process.env.SCREENSHOT_DIR)
    await actions.screenshot({
      path: `${process.env.SCREENSHOT_DIR}/teardown-choice-${test.info().project.name}.png`,
    });
  await actions.getByRole('radio', { name: /delete the database without a snapshot/i }).check();
  await actions.getByRole('button', { name: 'Tear down and delete the data' }).click();
  await expect
    .poll(() => applyBody)
    .toEqual({ manifest_sha256: 'c'.repeat(64), database_final_snapshot: 'DISCARD' });
  await expect(page.getByText(/deleted without a final snapshot, as chosen/i)).toBeVisible();
  if (process.env.SCREENSHOT_DIR)
    await actions.screenshot({
      path: `${process.env.SCREENSHOT_DIR}/teardown-done-${test.info().project.name}.png`,
    });
});

test('an administrator sets a project spend limit that AWS Budgets alerts on', async ({ page }) => {
  const json = (body: unknown) => ({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify(body),
  });
  const constants = {
    alert_thresholds_percent: [50, 75, 90, 100],
    forecast_alert_percent: 100,
    alerts_sent_by: 'AWS Budgets',
  };
  let saved: Record<string, unknown> | null = null;
  await page.route('http://api.fixture/api/v1/customer-plan-revisions/revision-1', (route) =>
    route.fulfill(json(approvedRevision)),
  );
  await page.route('http://api.fixture/api/v1/projects/project-1/spend-limit', (route) => {
    if (route.request().method() === 'PUT') {
      const body = route.request().postDataJSON() as {
        monthly_limit_usd: number;
        alert_emails: string[];
      };
      saved = {
        project_id: 'project-1',
        configured: true,
        ...body,
        ...constants,
        budget: {
          name: 'davdeploy-project-1',
          state: 'ACTIVE',
          account_id: '123456789012',
          connection_id: 'connection-1',
          cost_tag_state: 'WAITING_FOR_FIRST_USE',
          last_error: null,
          synced_at: '2026-12-27T08:00:00Z',
        },
        spend: { actual_usd: '0.00', forecast_usd: '4.20' },
      };
      return route.fulfill(json(saved));
    }
    return route.fulfill(
      json(saved ?? { project_id: 'project-1', configured: false, ...constants }),
    );
  });

  await signInToFixtureWorkspace(page, 'Administrator');
  await page.evaluate(() => {
    window.history.pushState({}, '', '/plans/revision-1');
    window.dispatchEvent(new PopStateEvent('popstate'));
  });

  const panel = page.locator('.spend-limit-panel');
  await expect(panel.getByRole('heading', { name: 'No spend limit' })).toBeVisible();
  await panel.getByRole('button', { name: 'Set a limit' }).click();
  await panel.getByLabel('Monthly limit (USD)').fill('300');
  await panel.getByLabel('Alert emails').fill('owner@example.com, team@example.com');
  await panel.getByRole('button', { name: 'Save limit' }).click();
  await expect(panel.getByRole('heading', { name: '$300 a month' })).toBeVisible();
  await expect(panel.getByText('owner@example.com, team@example.com')).toBeVisible();
  await expect(panel.getByText('$4.20')).toBeVisible();
  expect(saved).toMatchObject({
    monthly_limit_usd: 300,
    alert_emails: ['owner@example.com', 'team@example.com'],
  });
  if (process.env.SCREENSHOT_DIR)
    await panel.screenshot({
      path: `${process.env.SCREENSHOT_DIR}/spend-limit-${test.info().project.name}.png`,
    });
});
