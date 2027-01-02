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
  '/api/v1/agent-access/connections': [
    {
      id: 'grant-1',
      name: 'Claude',
      host: 'claude.ai',
      scopes: [{ name: 'davdeploy:read', text: 'See your projects, plans, costs and logs' }],
      choices: [
        {
          name: 'davdeploy:read',
          text: 'See your projects, plans, costs and logs',
          required: true,
        },
        { name: 'davdeploy:deploy', text: 'Deploy a plan a person approved', required: false },
      ],
      connected_at: '2027-01-02T10:00:00',
      last_used_at: null,
      expires_at: '2027-04-02T10:00:00',
    },
  ],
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

/** `overrides` adds reads by path, and changes that succeed by method and path. */
async function serve(page: Page, overrides: Record<string, unknown> = {}, slow: string[] = []) {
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
    if (request.method() === 'GET' && pathname in answers) {
      if (slow.includes(pathname)) await pause(SLOW_MS);
      return json(answers[pathname]);
    }
    await pause(SLOW_MS);
    const change = `${request.method()} ${pathname}`;
    if (change in answers) return json(answers[change]);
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

test('connected apps fit a phone, and disconnecting shows progress', async ({ page }) => {
  await serve(page);
  await open(page, '/agents');
  const disconnect = page.getByRole('button', { name: 'Disconnect Claude' });
  await expect(disconnect).toBeVisible();
  for (const app of await page.locator('.agent-app summary').all()) await app.click();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.screen.width),
  ).toBeLessThanOrEqual(0);
  await fills(page, disconnect);
});

test('changing what an app may do warns about deploying and shows progress', async ({ page }) => {
  await serve(page);
  await open(page, '/agents');
  await page.getByRole('button', { name: 'Change permissions for Claude' }).click();
  await page.getByRole('checkbox', { name: 'Deploy a plan' }).check();
  await expect(page.getByText('add to your AWS bill')).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.screen.width),
  ).toBeLessThanOrEqual(0);
  if (process.env.SHOT)
    await page.screenshot({ path: `${process.env.SHOT}-${test.info().project.name}.png` });
  await fills(page, page.getByRole('button', { name: 'Save permissions' }));
});

test('an app that asks for access is answered after signing in', async ({ page }) => {
  await serve(page, {
    'POST /api/v1/agent-access/requests': {
      client_name: 'Example app',
      client_host: null,
      first_party: false,
      returns_to: 'app.example.com',
      returns_to_this_computer: false,
      days: 90,
      scopes: [
        { name: 'davdeploy:read', text: 'See your projects', requested: true, required: true },
        { name: 'davdeploy:plan', text: 'Create plans', requested: true, required: false },
        { name: 'davdeploy:deploy', text: 'Deploy', requested: true, required: false },
      ],
    },
    'POST /api/v1/agent-access/decisions': { redirect_to: 'https://app.example.com/cb?code=one' },
  });
  await page.route('https://app.example.com/**', (route) => route.fulfill({ body: 'The app' }));
  await page.goto('/authorize?client_id=reg_x&response_type=code&state=s%26t');
  await page.getByRole('button', { name: 'Administrator' }).click();
  await expect(page).toHaveURL(/\/authorize\?client_id=reg_x&response_type=code&state=s%26t$/);
  await expect(page.getByRole('heading', { name: 'Let Example app use DavDeploy?' })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: 'Deploy' })).not.toBeChecked();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.screen.width),
  ).toBeLessThanOrEqual(0);
  const allow = page.getByRole('button', { name: 'Allow', exact: true });
  await allow.click();
  await expect(allow).toHaveAttribute('aria-busy', 'true');
  await expect(page).toHaveURL('https://app.example.com/cb?code=one');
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
const uncertain = (error_code: string) => ({
  ...planRun,
  state: 'RECONCILIATION_REQUIRED',
  error_code,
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
  [
    'packaging that did not start',
    ['Start packaging'],
    { runs: [{ ...packaged, state: 'READY_FOR_OPERATOR_SERVERLESS_CERTIFICATION' }] },
  ],
  ['packaging that failed', ['Package again'], { runs: [{ ...packaged, state: 'FAILED' }] }],
  [
    'a plan whose build was lost',
    ['Check the plan’s status'],
    lists([uncertain('BUILD_STATUS_UNCONFIRMED')]),
  ],
  [
    'a plan whose input was lost',
    ['Check again', 'Discard this attempt'],
    lists([uncertain('INPUT_STAGE_RECONCILIATION_REQUIRED')]),
  ],
  [
    'a plan interrupted while written',
    ['Discard this attempt'],
    lists([uncertain('PREPARATION_LEASE_EXPIRED')]),
  ],
  [
    'a deployment that did not start',
    ['Retry starting it'],
    lists([planRun], [{ ...applyRun, ...uncertain('APPLY_DISPATCH_LEASE_EXPIRED') }]),
  ],
  [
    'a deployment that stopped',
    ['Plan again'],
    lists([planRun], [{ ...applyRun, state: 'FAILED', error_code: 'APPLY_BUILD_FAILED' }]),
  ],
  [
    'an expired plan',
    ['Plan again'],
    {
      ...lists([planRun]),
      '/api/v1/generated-plan-artifacts/artifact-1': artifact({
        state: 'EXPIRED',
        approval_blockers: ['PLAN_EXPIRED'],
      }),
    },
  ],
  [
    'a teardown to approve',
    ['Approve this teardown'],
    {
      ...lists([{ ...planRun, plan_mode: 'destroy' }]),
      '/api/v1/generated-plan-artifacts/artifact-1': artifact({ plan_mode: 'destroy' }),
    },
  ],
  [
    'an approved teardown',
    ['Tear down now'],
    {
      ...lists([{ ...planRun, plan_mode: 'destroy' }]),
      '/api/v1/generated-plan-artifacts/artifact-1': artifact({
        ...approval,
        plan_mode: 'destroy',
      }),
    },
  ],
  [
    'a finished teardown',
    ['Plan a new deployment'],
    lists(
      [{ ...planRun, id: 'run-2', plan_mode: 'destroy', artifact_id: 'artifact-2' }, planRun],
      [
        {
          ...applyRun,
          plan_mode: 'destroy',
          artifact_id: 'artifact-2',
          state: 'DESTROYED_VERIFIED',
        },
      ],
    ),
  ],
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

const account = {
  id: 'connection-1',
  display_name: 'Customer AWS account',
  provider: 'aws',
  account_id: '123456789012',
  setup_state: 'VERIFIED',
};

test('connecting, attaching and updating an AWS account show progress', async ({ page }) => {
  await serve(page, {
    '/api/v1/cloud-connections': [{ ...account, apply_role_setup_available: true }],
  });
  await open(page, '/connections');
  await page.getByLabel('AWS account ID').fill('123456789012');
  await page.getByLabel(/review the roles and their permissions/).check();
  await fills(page, page.getByRole('button', { name: 'Connect account' }));
  await page.getByRole('button', { name: /^Attach an existing role/ }).click();
  await page.getByLabel('Discovery role ARN').fill('arn:aws:iam::123456789012:role/Discovery');
  await fills(page, page.getByRole('button', { name: 'Attach read-only role' }));
  await page.getByLabel(/review the deploy role/).check();
  await fills(page, page.getByRole('button', { name: 'Set up or update deploy role' }));
});

test('moving an account to one stack shows progress', async ({ page }) => {
  const plan = { plan_role_arn: 'arn:aws:iam::123456789012:role/Plan' };
  await serve(page, {
    '/api/v1/cloud-connections': [{ ...account, ...plan }],
    'POST /api/v1/cloud-connections/connection-1/one-stack-migration': {
      connection_id: 'connection-1',
      stack_name: 'davdeploy-connect',
      filename: 'move.sh',
      script: '# fixture',
    },
  });
  await open(page, '/connections');
  const move = page.getByRole('button', { name: 'Move to one stack' });
  await move.click();
  await expect(move).toHaveText(/[1-9]\d?%$/);
  await fills(page, page.getByRole('button', { name: 'I ran it' }));
});

test('confirming workspace deletion and changing a ticket show progress', async ({ page }) => {
  await serve(page, {
    '/api/v1/workspace/settings': {
      ...(reads['/api/v1/workspace/settings'] as object),
      data_lifecycle: [
        {
          id: 'delete-1',
          request_type: 'DELETE',
          state: 'AWAITING_CONFIRMATION',
          confirmation_phrase: 'DELETE fixture',
        },
      ],
      support_tickets: [{ id: 'ticket-1', subject: 'Help', state: 'OPEN' }],
    },
  });
  await open(page, '/settings');
  await page.getByRole('button', { name: 'Review and confirm deletion' }).click();
  await page.getByLabel(/^Type/).fill('DELETE fixture');
  await fills(page, page.getByRole('button', { name: 'Confirm workspace deletion' }));
  await page.getByLabel('Status for Help').selectOption('RESOLVED');
  await expect(page.getByRole('progressbar', { name: 'Saving' })).toBeVisible();
});

test('rollback, deploy on push, DNS and refresh show progress', async ({ page }) => {
  const at = '2026-12-27T17:06:55Z';
  const healthy = { revision_id: 'revision-1', state: 'APPLIED_HEALTHY', healthy: true, at };
  const base = revision('APPROVED', { cloud_execution_runs: [packaged] });
  await serve(
    page,
    {
      '/api/v1/customer-plan-revisions/revision-1': {
        ...base,
        content: {
          ...base.content,
          target: { ...base.content.target, custom_domain: 'www.example.com' },
        },
      },
      '/api/v1/customer-plan-revisions/revision-1/custom-domain': {
        hostname: 'www.example.com',
        stage: 'ATTACHED',
        records: [],
      },
      [`${project}/operations`]: {
        project_id: 'project-1',
        hours: 24,
        deployed: true,
        health_history: [
          { ...healthy, apply_run_id: 'apply-2' },
          { ...healthy, apply_run_id: 'apply-1' },
        ],
        workload: null,
        logs: null,
        metrics: null,
        role_update: null,
        unavailable: null,
      },
      [`${project}/push-deploy`]: {
        ...(reads[`${project}/push-deploy`] as object),
        enabled: false,
      },
    },
    [
      '/api/v1/customer-plan-revisions/revision-1/custom-domain',
      `${project}/operations`,
      `${project}/generated-plan-runs`,
    ],
  );
  await open(page, '/plans/revision-1');
  await fills(page, page.getByRole('button', { name: /^Roll back to/ }));
  for (const name of ['Turn on', 'Check DNS again', 'Refresh'])
    await fills(page, page.getByRole('button', { name, exact: true }));
  const status = page.getByRole('button', { name: 'Refresh status' });
  await status.click();
  await expect(page.getByRole('progressbar').first()).toBeAttached();
  await expect(status).toBeEnabled();
});

test('activity and plan history show progress for their next pages', async ({ page }) => {
  const entry = {
    project: { id: 'project-1', name: 'Support API' },
    revisions: {
      items: [{ id: 'revision-1', plan_id: 'plan-1', title: 'Plan', revision: 1, state: 'DRAFT' }],
      next_cursor: 'older',
    },
    plan_runs: { items: [] },
    apply_runs: { items: [] },
  };
  await serve(
    page,
    {
      '/api/v1/workspace/activity': {
        items: [{ id: 'event-1', action: 'plan_created', at: '2026-12-27T17:06:55Z' }],
        next_cursor: 'older',
        total: 300,
      },
      '/api/v1/workspace/plan-history': { total_projects: 20, projects: [entry] },
    },
    ['/api/v1/workspace/activity', '/api/v1/workspace/plan-history'],
  );
  await open(page, '/activity');
  await expect(page.getByRole('progressbar', { name: 'Loading audit activity' })).toBeVisible();
  const older = page.locator('button', { hasText: /older activity/ });
  await fills(page, older);
  await fills(page, page.getByRole('button', { name: 'Refresh' }));
  await open(page, '/history');
  await fills(page, page.locator('.main-content button', { hasText: /more projects|Loading…/ }));
  await page.getByRole('button', { name: 'Load older revisions' }).click();
  await expect(page.locator('button.is-working')).toHaveText(/[1-9]\d?%$/);
});

test('each step of a new plan moves one bar forward', async ({ page }) => {
  await serve(page, {
    '/api/v1/cloud-connections': [account],
    'GET /api/v1/github/public-repository': {
      full_name: 'acme/app',
      html_url: 'https://github.com/acme/app',
      default_branch: 'main',
      branches: ['main'],
    },
    'POST /api/v1/projects': { id: 'project-1', name: 'App' },
    [`GET ${project}/repository-discovery`]: {
      compatibility: { status: 'SUPPORTED_LAYOUT_FOUND', supported_paths: ['Dockerfile'] },
    },
    'GET /api/v1/cloud-connections/connection-1/inventory-snapshots': [{ region: 'us-east-1' }],
    'POST /api/v1/intents': { id: 'intent-1' },
    'POST /api/v1/intents/intent-1/plans': { id: 'generated-1' },
  });
  await open(page, '/plans/new');
  await page.getByRole('button', { name: 'Public GitHub URL' }).click();
  await page.getByLabel('Public GitHub repository').fill('https://github.com/acme/app');
  await fills(page, page.getByRole('button', { name: 'Check repository' }));
  await page.getByLabel('Project name').fill('Payments');
  await page.getByLabel('AWS account ID').fill('123456789012');
  await page.locator('textarea').first().fill('Run a small public web API for our customers.');
  await page.evaluate(() => {
    const seen: number[] = [];
    Object.assign(window, { seen });
    window.setInterval(() => {
      const bar = document.querySelector('form [role=progressbar]');
      if (bar) seen.push(Number(bar.getAttribute('aria-valuenow')));
    }, 30);
  });
  await page.getByRole('button', { name: 'Analyze and create plan' }).click();
  for (const step of ['Checking supported', 'Discovering', 'Interpreting', 'Comparing', 'Creating'])
    await expect(page.getByRole('progressbar', { name: new RegExp(`^${step}`) })).toBeVisible();
  // The fixture refuses the last step, which ends the wait.
  await expect(page.getByRole('progressbar')).toHaveCount(0);
  const seen = await page.evaluate(() => (window as unknown as { seen: number[] }).seen);
  expect(seen).toEqual([...seen].sort((a, b) => a - b));
  expect(seen.at(-1)).toBeGreaterThan(89);
});

test('blog, comments, status and the GitHub return page show progress', async ({ page }) => {
  const post = {
    id: 'post-1',
    slug: 'note',
    title: 'A note',
    summary: 'Short.',
    body: 'Text',
    state: 'PUBLISHED',
  };
  const posts = '/api/v1/blog/posts';
  await serve(
    page,
    {
      [posts]: [post],
      [`${posts}/note`]: post,
      [`${posts}/note/comments`]: [
        { id: 'comment-1', body: 'Mine', author_name: 'Owner', author_subject: 'owner' },
      ],
    },
    [posts, `${posts}/note`],
  );
  await page.route('**/healthz', async (route) => {
    await pause(SLOW_MS);
    await route.fulfill({ contentType: 'application/json', body: '{"status":"ok"}' });
  });
  const bar = (name: string) => page.getByRole('progressbar', { name });
  await page.goto('/blog');
  await expect(bar('Loading posts')).toBeVisible();
  await page.goto('/status');
  await expect(bar('Checking the API')).toBeVisible();
  await fills(page, page.getByRole('button', { name: 'Check again' }));
  await open(page, '/blog/note');
  await expect(bar('Loading article')).toBeVisible();
  await page.getByLabel('Add a comment').fill('Thanks');
  await fills(page, page.getByRole('button', { name: 'Post comment' }));
  await page.getByRole('button', { name: 'Edit comment' }).click();
  await fills(page, page.getByRole('button', { name: 'Save comment' }));
  await open(page, '/connections/github/callback');
  await expect(bar('Checking which repositories your GitHub account can reach')).toBeVisible();
});

test('creating an account, resetting a password and setting up a code show progress', async ({
  page,
}) => {
  const answers: Record<string, unknown> = {
    SignUp: { UserConfirmed: false, UserSub: 'sub' },
    ForgotPassword: {},
    ConfirmForgotPassword: {},
    InitiateAuth: { ChallengeName: 'MFA_SETUP', Session: 'first' },
    AssociateSoftwareToken: { SecretCode: 'JBSWY3DPEHPK3PXP', Session: 'second' },
  };
  await page.route('https://cognito-idp.us-east-1.amazonaws.com/**', async (route) => {
    const operation = (route.request().headers()['x-amz-target'] ?? '').split('.').pop() ?? '';
    await pause(SLOW_MS);
    await route.fulfill({
      status: operation in answers ? 200 : 400,
      headers: { 'access-control-allow-origin': '*' },
      contentType: 'application/x-amz-json-1.1',
      body: JSON.stringify(
        answers[operation] ?? { __type: 'CodeMismatchException', message: 'Wrong code.' },
      ),
    });
  });
  await serve(page);
  await page.route('**/api/v1/me', (route) => route.fulfill({ status: 401, body: '{}' }));
  const counts = async (name: string) => {
    const bar = page.getByRole('progressbar', { name });
    await expect(bar).toHaveAttribute('aria-valuenow', /^[1-9]/);
    await expect(bar).toHaveCount(0);
  };
  await page.goto(`${HOSTED}/login`);
  await page.getByLabel('Work email').fill('person@example.com');
  await page.getByRole('button', { name: 'Set or reset password' }).click();
  await counts('Sending your code');
  await page.getByLabel('Email verification code').fill('123456');
  await page.getByLabel('New password').fill('Fixture-password-1');
  await page.getByRole('button', { name: 'Set password' }).click();
  await counts('Setting your password');
  await page.getByRole('button', { name: 'Sign in with password' }).click();
  // Cognito is asked twice here; the bar stays until the setup key is ready.
  await counts('Checking your password');
  await expect(page.getByLabel('Manual setup key')).toHaveValue('JBSWY3DPEHPK3PXP');
  await page.getByLabel('Authenticator code').fill('123456');
  await page.getByRole('button', { name: 'Verify and continue' }).click();
  await counts('Checking your code and opening your workspace');

  await page.goto(`${HOSTED}/login?mode=create-account`);
  await page.getByLabel('Work email').fill('new@example.com');
  await page.getByLabel('Password', { exact: true }).fill('Fixture-password-1');
  await page.locator('form button[type=submit]').click();
  await counts('Creating your account');
  await page.getByLabel('Email verification code').fill('123456');
  await page.getByRole('button', { name: 'Verify and continue' }).click();
  await counts('Checking your code');
});

test('fields have borders, line up in their row, and no page scrolls sideways', async ({
  page,
}) => {
  await serve(page);
  for (const path of ['/plans/new', '/blog/manage', '/connections', '/settings', '/history']) {
    await open(page, path);
    await expect(page.getByRole('progressbar')).toHaveCount(0);
    await expect(page.locator('main h1')).toBeVisible();
    await expect(page.locator('main').locator('input, select, textarea').first()).toBeVisible();
    const faults = await page.evaluate(() => {
      const found: string[] = [];
      if (document.documentElement.scrollWidth > window.innerWidth + 1)
        found.push('page scrolls sideways');
      const fields = [
        ...document.querySelectorAll<HTMLElement>(
          'main input:not([type=checkbox]):not([type=radio]):not([type=hidden]), main select, main textarea',
        ),
      ].filter((field) => field.getBoundingClientRect().height > 1);
      for (const field of fields) {
        const style = getComputedStyle(field);
        if (parseFloat(style.borderTopWidth) === 0 || style.borderTopStyle === 'none')
          found.push(`no border: ${field.closest('label')?.textContent ?? field.id}`);
      }
      for (const grid of document.querySelectorAll('main .form-grid')) {
        const tops = fields
          .filter((field) => grid.contains(field))
          .map((field) => field.getBoundingClientRect().top)
          .sort((a, b) => a - b);
        // Fields in one row share a top edge; the next row starts at least a field lower.
        if (tops.some((top, i) => i > 0 && top - tops[i - 1] > 1 && top - tops[i - 1] < 40))
          found.push(`uneven row: ${tops.map(Math.round).join(', ')}`);
      }
      return found;
    });
    expect(faults, path).toEqual([]);
  }
});

test('the whole side menu fits a laptop-height window', async ({ page, isMobile }) => {
  test.skip(isMobile, 'The phone menu opens over the page.');
  await page.setViewportSize({ width: 1470, height: 745 });
  await serve(page);
  await open(page, '/history');
  await expect(page.getByRole('button', { name: 'Sign out' })).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: 'test-results/menu.png' });
});
