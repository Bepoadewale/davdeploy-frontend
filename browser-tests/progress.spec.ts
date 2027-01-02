import { expect, test, type Locator, type Page } from '@playwright/test';

/**
 * Every wait shows 0-100% progress. The fixture server answers slowly, and refuses each change, so
 * the page stays as it is and every action can be tried in turn.
 */
const SLOW_MS = 900;
const HOSTED = 'http://127.0.0.1:4174';

const profile = {
  user: { subject: 'owner', role: 'administrator' },
  workspace: { id: 'workspace-1', name: 'Fixture workspace', organization_id: 'org-1' },
};
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const digest = 'a'.repeat(64);
function revision(state: string, overrides: Record<string, unknown> = {}) {
  return {
    id: 'revision-1',
    plan_id: 'plan-1',
    project_id: 'project-1',
    revision: 1,
    state,
    creator_subject: 'owner',
    content_digest: digest,
    content: {
      summary: { selected_profile: 'Serverless API', why: 'Fits the workload' },
      resource_breakdown: [],
      security: [],
      cost_estimate: {},
      observability: {},
      risks_and_limitations: [],
      target: { account_id: '123456789012', region: 'us-east-1' },
    },
    terraform_plan_reviews: [],
    cloud_execution_runs: [],
    ...overrides,
  };
}
const packaged = {
  id: 'package-1',
  mode: 'AUTHENTICATED_SERVERLESS_CERTIFICATION',
  state: 'ARTIFACT_READY',
  command: { operation: 'build-artifact' },
  evidence: {},
  outputs: {},
};
const planRun = {
  id: 'run-1',
  project_id: 'project-1',
  revision_id: 'revision-1',
  plan_mode: 'apply',
  state: 'PLAN_READY_REVIEW_ONLY',
  artifact_id: 'artifact-1',
  plan_title: 'Support API',
  revision_number: 1,
  created_at: '2026-12-25T02:10:00',
};
const applyRun = {
  ...planRun,
  id: 'apply-1',
  source_plan_run_id: 'run-1',
  state: 'APPLIED_HEALTHY',
};
function artifact(overrides: Record<string, unknown> = {}) {
  return {
    id: 'artifact-1',
    revision_id: 'revision-1',
    plan_mode: 'apply',
    manifest_sha256: 'c'.repeat(64),
    target: { account_id: '123456789012', region: 'us-east-1' },
    summary: { create_count: 1 },
    approval_allowed: true,
    approval_blockers: [],
    permission_preflight: {
      status: 'REQUIRED',
      blocker: null,
      missing_permissions: [],
      missing_role_actions: [],
      role_update: null,
    },
    state: 'AWAITING_HUMAN_APPROVAL',
    approval: null,
    ...overrides,
  };
}

const project = '/api/v1/projects/project-1';
const reads: Record<string, unknown> = {
  '/api/v1/me': profile,
  '/api/v1/blog/author-access': { can_publish: true },
  '/api/v1/blog/team/posts': [],
  '/api/v1/dashboard': {
    workspace: profile.workspace,
    projects: [],
    cloud_connections: [],
    plans: [],
  },
  '/api/v1/admin/customer-plan-revisions': [],
  '/api/v1/workspace/settings': {
    members: [
      { subject: 'owner', email: 'owner@example.com', role: 'administrator' },
      { subject: 'dev', email: 'dev@example.com', role: 'developer' },
    ],
    invitations: [
      {
        id: 'invitation-1',
        email: 'new@example.com',
        role: 'developer',
        state: 'PENDING',
        delivery_state: 'SENT',
        send_count: 1,
      },
    ],
    credentials: [
      { id: 'credential-1', name: 'laptop', scopes: ['read'], created_at: null, revoked_at: null },
    ],
    usage: {},
    data_lifecycle: [{ id: 'export-1', request_type: 'EXPORT', state: 'READY' }],
    support_tickets: [],
  },
  '/api/v1/github/connection': {
    execution: 'LIVE_READ_ONLY',
    installations: [],
    webhooks_enabled: false,
  },
  '/api/v1/cloud-connections': [
    {
      id: 'connection-1',
      display_name: 'Customer AWS account',
      provider: 'aws',
      account_id: '123456789012',
      setup_state: 'SETUP_LINK_GENERATED',
      plan_role_setup_available: true,
    },
  ],
  [`${project}/generated-plan-runs`]: { project_id: 'project-1', items: [], next_cursor: null },
  [`${project}/generated-plan-apply-runs`]: {
    project_id: 'project-1',
    items: [],
    next_cursor: null,
  },
  [`${project}/app-settings`]: {
    project_id: 'project-1',
    variables: { APP_MODE: 'live' },
    secrets: [{ name: 'API_KEY', secret_arn: 'arn', region: 'us-east-1' }],
    secret_values_stored_by_davdeploy: false,
    role_update: null,
  },
  [`${project}/push-deploy`]: {
    enabled: true,
    repository: 'example/app',
    payload_url: 'https://api.example.test/hook',
    content_type: 'application/json',
    events: ['push'],
    auto_apply: false,
    pushes: [],
  },
  [`${project}/spend-limit`]: {
    project_id: 'project-1',
    configured: false,
    alert_thresholds_percent: [50, 75, 90, 100],
    forecast_alert_percent: 100,
    alerts_sent_by: 'AWS Budgets',
  },
};

async function serve(page: Page, overrides: Record<string, unknown> = {}) {
  const answers = { ...reads, ...overrides };
  await page.route('**/api/v1/**', async (route) => {
    const request = route.request();
    const { pathname } = new URL(request.url());
    const json = (body: unknown, status = 200) =>
      route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204 });
    if (pathname.endsWith('/auth/local-login')) return json({ access_token: 'fixture-token' });
    if (pathname.endsWith('/auth/browser-session')) {
      await pause(SLOW_MS);
      return route.fulfill({ status: 204 });
    }
    if (request.method() === 'GET' && pathname in answers) return json(answers[pathname]);
    await pause(SLOW_MS);
    return json({ detail: 'The fixture refuses every change.' }, 409);
  });
}

/** Opens a workspace page without a reload, which would end the fixture session. */
async function open(page: Page, path: string) {
  await page.goto('/login');
  await page.getByRole('button', { name: 'Administrator' }).click();
  await expect(page).toHaveURL(/\/overview$/);
  await page.evaluate((to) => {
    window.history.pushState({}, '', to);
    window.dispatchEvent(new PopStateEvent('popstate', { state: {} }));
  }, path);
  await expect(page).toHaveURL(new RegExp(`${path}$`));
}

/** Press it, and see that it alone counts up and then becomes usable again. */
async function fills(page: Page, button: Locator) {
  await button.click();
  await expect(button).toHaveAttribute('aria-busy', 'true');
  await expect(button).toBeDisabled();
  await expect(button).toHaveText(/[1-9]\d?%$/);
  await expect(page.locator('button.is-working')).toHaveCount(1);
  await expect(button).toBeEnabled();
  await expect(button).not.toHaveText(/%$/);
}

test('the authenticator code shows one rising percentage until the workspace opens', async ({
  page,
}) => {
  let signedIn = false;
  await page.route('https://cognito-idp.us-east-1.amazonaws.com/**', async (route) => {
    const target = route.request().headers()['x-amz-target'] ?? '';
    await pause(SLOW_MS);
    const body = target.endsWith('InitiateAuth')
      ? { ChallengeName: 'SOFTWARE_TOKEN_MFA', Session: 'fixture-session' }
      : { AuthenticationResult: { IdToken: 'id', AccessToken: 'a', RefreshToken: 'r' } };
    if (!target.endsWith('InitiateAuth')) signedIn = true;
    await route.fulfill({
      status: 200,
      headers: { 'access-control-allow-origin': '*' },
      contentType: 'application/x-amz-json-1.1',
      body: JSON.stringify(body),
    });
  });
  await serve(page);
  await page.route('**/api/v1/me', async (route) => {
    // A paused database: the first request after the code is the slow one.
    if (signedIn) await pause(6_000);
    await route.fulfill({
      status: signedIn ? 200 : 401,
      contentType: 'application/json',
      body: JSON.stringify(signedIn ? profile : { detail: 'Sign in.' }),
    });
  });
  await page.goto(`${HOSTED}/login`);
  await page.getByLabel('Work email').fill('person@example.com');
  await page.getByLabel('Password', { exact: true }).fill('fixture-password');
  await page.getByRole('button', { name: 'Sign in with password' }).click();
  await expect(page.getByRole('progressbar', { name: 'Checking your password' })).toBeVisible();
  await page.getByLabel('Authenticator code').fill('123456');

  await page.evaluate(() => {
    const seen: (number | null)[] = [];
    Object.assign(window, { seen });
    const sample = () => {
      if (window.location.pathname === '/overview' && document.querySelector('.sidebar')) return;
      const bar = document.querySelector('[role=progressbar]');
      seen.push(bar ? Number(bar.getAttribute('aria-valuenow')) : null);
      requestAnimationFrame(sample);
    };
    document.querySelector('form')?.addEventListener('submit', () => requestAnimationFrame(sample));
  });
  await page.getByRole('button', { name: 'Verify and continue' }).click();
  await expect(page.getByText(/about 30 seconds to wake up/)).toBeVisible({ timeout: 10_000 });
  await expect(page.locator('.sidebar')).toBeAttached({ timeout: 15_000 });

  const seen = await page.evaluate(() => (window as unknown as { seen: (number | null)[] }).seen);
  expect(seen.length).toBeGreaterThan(50);
  // There is a bar in every frame, and it never goes back.
  expect(seen).not.toContain(null);
  expect(seen).toEqual([...seen].sort((a, b) => Number(a) - Number(b)));
  expect(seen.at(-1)).toBeGreaterThan(60);
});

test('signing out shows progress until the session has ended', async ({ page }) => {
  await serve(page);
  await page.goto(`${HOSTED}/overview`);
  await expect(page.locator('.sidebar')).toBeAttached();
  const menu = page.getByRole('button', { name: 'Menu' });
  if (await menu.isVisible()) await menu.click();
  const signOut = page.getByRole('button', { name: 'Sign out' });
  await signOut.click();
  await expect(signOut).toHaveAttribute('aria-busy', 'true');
  await expect(signOut).toHaveText(/[1-9]\d?%$/);
  await expect(page.getByRole('heading', { name: 'Sign in to your workspace.' })).toBeVisible();
});

test('every settings action shows progress', async ({ page }) => {
  test.slow();
  await serve(page);
  await open(page, '/settings');
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  await page.getByLabel('Invite developer').fill('teammate@example.com');
  await fills(page, button('Send invitation'));
  // A refused invitation keeps the address.
  await expect(page.getByLabel('Invite developer')).toHaveValue('teammate@example.com');
  await page.getByLabel('Subject').fill('Help');
  await page.getByLabel('Details').fill('Please help.');
  for (const name of [
    'Resend',
    'Cancel',
    'Request data export',
    'Request data deletion',
    'Get download link',
    'Create read-only credential',
    'Revoke laptop',
    'Record support request',
  ])
    await fills(page, button(name));
  await page.getByLabel('Role for dev@example.com').selectOption('operator');
  await expect(page.getByRole('progressbar', { name: 'Saving' })).toBeVisible();
  await expect(page.locator('button.is-working')).toHaveCount(0);
});

test('every connection action shows progress', async ({ page }) => {
  await serve(page);
  await open(page, '/connections');
  await expect(page.getByRole('button', { name: 'Disconnect' })).toBeVisible();
  // A connected account fits a phone screen.
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.screen.width),
  ).toBeLessThanOrEqual(0);
  for (const name of ['Set up plan-only role', 'Verify setup', 'Disconnect'])
    await fills(page, page.getByRole('button', { name, exact: true }));
});

for (const [state, names] of [
  ['DRAFT', ['Submit for approval']],
  ['SUBMITTED', ['Approve exact digest', 'Reject plan']],
  ['REJECTED', ['Create revised draft']],
] as const) {
  test(`every action on a ${state} plan shows progress`, async ({ page }) => {
    test.slow();
    await serve(page, { '/api/v1/customer-plan-revisions/revision-1': revision(state) });
    await open(page, '/plans/revision-1');
    await page.getByLabel('Add context for reviewers').fill('A comment');
    if (state === 'SUBMITTED') await page.getByLabel('Rejection reason').fill('Too costly');
    for (const name of [...names, 'Add comment', 'New webhook secret', 'Turn off', 'Save secret'])
      if (name === 'Save secret') {
        await page.getByLabel('Secret name').fill('NEW_KEY');
        await page.getByLabel('Secret value').fill('fixture');
        await fills(page, page.getByRole('button', { name, exact: true }));
      } else await fills(page, page.getByRole('button', { name, exact: true }));
    await fills(page, page.getByRole('button', { name: 'Delete API_KEY' }));
    await page.getByLabel('Health check path').fill('/home');
    await fills(page, page.getByRole('button', { name: 'Save health check path' }));
    await page.getByRole('button', { name: 'Edit variables' }).click();
    await fills(page, page.getByRole('button', { name: 'Save variables' }));
    await page.getByRole('button', { name: 'Set a limit' }).click();
    await page.getByLabel('Monthly limit (USD)').fill('50');
    await page.getByLabel('Alert emails').fill('owner@example.com');
    await fills(page, page.getByRole('button', { name: 'Save limit' }));
    if (state !== 'SUBMITTED') {
      await page.getByText('Change requirements').click();
      await page.getByLabel('Monthly budget (USD)').fill('50');
      await fills(page, page.getByRole('button', { name: /^Create revised draft with/ }));
    }
    await page.getByLabel(/my standing approval/).click();
    await expect(page.getByRole('progressbar', { name: 'Saving' })).toBeVisible();
  });
}

const lists = (plans: unknown[], applies: unknown[] = []) => ({
  [`${project}/generated-plan-runs`]: { project_id: 'project-1', items: plans, next_cursor: null },
  [`${project}/generated-plan-apply-runs`]: {
    project_id: 'project-1',
    items: applies,
    next_cursor: null,
  },
});
const approval = { approval: { is_self_approval: true }, state: 'APPROVED' };
for (const [title, names, answers] of [
  ['packaging', ['Package source code'], { runs: [] }],
  ['planning', ['Create deployment plan'], {}],
  ['a failed plan', ['Retry plan'], lists([{ ...planRun, state: 'FAILED', artifact_id: null }])],
  [
    'a plan to approve',
    ['Check permissions', 'Approve this plan'],
    { ...lists([planRun]), '/api/v1/generated-plan-artifacts/artifact-1': artifact() },
  ],
  [
    'an approved plan',
    ['Deploy now'],
    { ...lists([planRun]), '/api/v1/generated-plan-artifacts/artifact-1': artifact(approval) },
  ],
  ['a finished deployment', ['Plan teardown'], lists([planRun], [applyRun])],
] as const) {
  test(`deployment actions show progress: ${title}`, async ({ page }) => {
    const { runs = [packaged], ...rest } = answers as Record<string, unknown>;
    await serve(page, {
      '/api/v1/customer-plan-revisions/revision-1': revision('APPROVED', {
        cloud_execution_runs: runs,
      }),
      ...rest,
    });
    await open(page, '/plans/revision-1');
    for (const name of names) await fills(page, page.getByRole('button', { name, exact: true }));
  });
}

test('publishing a post shows progress', async ({ page }) => {
  await serve(page);
  await open(page, '/blog/manage');
  await page.getByLabel('Title').fill('A note');
  await page.getByLabel('URL slug').fill('a-note');
  await page.getByLabel('Summary').fill('Short.');
  await page.getByLabel('Article body (Markdown)').fill('# Text');
  await fills(page, page.getByRole('button', { name: 'Save post' }));
});
