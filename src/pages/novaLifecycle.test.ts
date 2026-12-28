import { describe, expect, it } from 'vitest';
import type { GeneratedPlanApplyRunSummary, GeneratedPlanRunSummary } from '../api/contracts';
import { describeApplyRun, healthStep, liveEndpoint, revisionStatusLabels } from './novaLifecycle';

const planRun = (
  id: string,
  revision_id: string,
  state: string,
  created_at: string,
  plan_mode: 'apply' | 'destroy' = 'apply',
) =>
  ({ id, project_id: 'p', revision_id, state, created_at, plan_mode }) as GeneratedPlanRunSummary;
const applyRun = (
  id: string,
  revision_id: string,
  state: string,
  created_at: string,
  plan_mode: 'apply' | 'destroy' = 'apply',
) =>
  ({
    id,
    project_id: 'p',
    plan_title: 'Plan',
    revision_id,
    source_plan_run_id: 'r',
    artifact_id: 'a',
    state,
    created_at,
    plan_mode,
  }) as GeneratedPlanApplyRunSummary;

describe('revisionStatusLabels', () => {
  it('does not show stale plan or deployment claims after an update and teardown', () => {
    // Revision 2 was deployed, revision 3 updated the same deployment and then tore it down.
    const revisions = [
      { id: 'rev3', plan_id: 'plan', revision: 3 },
      { id: 'rev2', plan_id: 'plan', revision: 2 },
    ];
    const labels = revisionStatusLabels(
      revisions,
      {
        rev3: planRun('d3', 'rev3', 'PLAN_READY_REVIEW_ONLY', '2026-12-25T10:00:00Z', 'destroy'),
        rev2: planRun('d2', 'rev2', 'PLAN_READY_REVIEW_ONLY', '2026-12-25T08:00:00Z', 'destroy'),
      },
      {
        rev3: applyRun('a3', 'rev3', 'DESTROYED_VERIFIED', '2026-12-25T10:05:00Z', 'destroy'),
        rev2: applyRun('a2', 'rev2', 'APPLIED_HEALTHY', '2026-12-25T09:00:00Z'),
      },
    );
    expect(labels.rev3).toEqual({ apply: 'Torn down · verified' });
    expect(labels.rev2).toEqual({ apply: 'Deployed · healthy · superseded by revision 3' });
  });

  it('keeps a plan that has not been used yet', () => {
    const labels = revisionStatusLabels(
      [{ id: 'rev1', plan_id: 'plan', revision: 1 }],
      { rev1: planRun('p1', 'rev1', 'PLAN_READY_REVIEW_ONLY', '2026-12-25T10:00:00Z') },
      { rev1: applyRun('a0', 'rev1', 'DESTROYED_VERIFIED', '2026-12-25T09:00:00Z', 'destroy') },
    );
    expect(labels.rev1).toEqual({
      plan: 'Plan ready · not applied',
      apply: 'Torn down · verified',
    });
  });

  it('does not compare deployments across different plans', () => {
    const labels = revisionStatusLabels(
      [
        { id: 'a', plan_id: 'one', revision: 1 },
        { id: 'b', plan_id: 'two', revision: 1 },
      ],
      {},
      {
        a: applyRun('x', 'a', 'APPLIED_HEALTHY', '2026-12-25T09:00:00Z'),
        b: applyRun('y', 'b', 'APPLIED_HEALTHY', '2026-12-25T10:00:00Z'),
      },
    );
    expect(labels.a.apply).toBe('Deployed · healthy');
    expect(labels.b.apply).toBe('Deployed · healthy');
  });
});

describe('revisionStatusLabels without times', () => {
  it('claims nothing it cannot order', () => {
    const labels = revisionStatusLabels(
      [
        { id: 'r2', plan_id: 'plan', revision: 2 },
        { id: 'r1', plan_id: 'plan', revision: 1 },
      ],
      {
        r2: {
          id: 'p',
          project_id: 'p',
          revision_id: 'r2',
          state: 'PLAN_READY_REVIEW_ONLY',
        } as GeneratedPlanRunSummary,
      },
      {
        r2: { ...applyRun('a2', 'r2', 'APPLIED_HEALTHY', ''), created_at: null },
        r1: { ...applyRun('a1', 'r1', 'APPLIED_HEALTHY', ''), created_at: null },
      },
    );
    expect(labels.r2).toEqual({ plan: 'Plan ready · not applied', apply: 'Deployed · healthy' });
    expect(labels.r1).toEqual({ apply: 'Deployed · healthy' });
  });
});

describe('healthStep after a teardown', () => {
  it('does not report a torn-down deployment as healthy', () => {
    const deployed = applyRun('a', 'r', 'APPLIED_HEALTHY', '2026-12-25T09:28:00Z');
    const tornDown = applyRun('t', 'r', 'DESTROYED_VERIFIED', '2026-12-25T09:30:00Z', 'destroy');
    expect(healthStep(deployed, tornDown).label).toBe('No longer running');
    expect(healthStep(deployed).label).toBe('Healthy');
  });
  it('reports a redeployment after an older teardown', () => {
    const tornDown = applyRun('t', 'r', 'DESTROYED_VERIFIED', '2026-12-25T02:13:00Z', 'destroy');
    const redeployed = applyRun('a', 'r', 'APPLIED_HEALTHY', '2026-12-25T09:22:00Z');
    expect(healthStep(redeployed, tornDown).label).toBe('Healthy');
  });
});

describe('liveEndpoint', () => {
  const site = 'https://d1abcdef234567.cloudfront.net';
  const deployed = (state: string, endpoint: unknown = site) =>
    ({
      ...applyRun('a1', 'rev', state, '2026-12-26T03:00:00'),
      endpoint,
    }) as GeneratedPlanApplyRunSummary;

  it('shows where a finished deploy answers', () => {
    expect(liveEndpoint(deployed('APPLIED_HEALTHY'))).toBe(site);
    expect(liveEndpoint(deployed('APPLIED_UNHEALTHY'))).toBe(site);
  });

  it('shows nothing while deploying, after a failure, or once a teardown started', () => {
    expect(liveEndpoint(undefined)).toBeUndefined();
    expect(liveEndpoint(deployed('BUILD_STARTED'))).toBeUndefined();
    expect(liveEndpoint(deployed('RECONCILIATION_REQUIRED'))).toBeUndefined();
    const teardown = applyRun('t1', 'rev', 'BUILD_STARTED', '2026-12-26T04:00:00', 'destroy');
    expect(liveEndpoint(deployed('APPLIED_HEALTHY'), teardown)).toBeUndefined();
    const earlier = applyRun('t0', 'rev', 'DESTROYED_VERIFIED', '2026-12-26T02:00:00', 'destroy');
    expect(liveEndpoint(deployed('APPLIED_HEALTHY'), earlier)).toBe(site);
  });

  it('never links anything but a plain https address', () => {
    expect(
      liveEndpoint(deployed('APPLIED_HEALTHY', 'http://d1abcdef234567.cloudfront.net')),
    ).toBeUndefined();
    expect(liveEndpoint(deployed('APPLIED_HEALTHY', 'javascript:alert(1)'))).toBeUndefined();
    expect(
      liveEndpoint(deployed('APPLIED_HEALTHY', 'https://user:pw@example.com')),
    ).toBeUndefined();
    expect(liveEndpoint(deployed('APPLIED_HEALTHY', 'not a url'))).toBeUndefined();
    expect(liveEndpoint(deployed('APPLIED_HEALTHY', null))).toBeUndefined();
  });
});

describe('describeApplyRun after a failed deploy', () => {
  it('says what went wrong and what to change when the run knows', () => {
    const failed = {
      ...applyRun('d1', 'v1', 'RECONCILIATION_REQUIRED', '2026-12-28T10:00:00Z'),
      error_code: 'APPLY_BUILD_FAILED',
      failure_guidance: [
        {
          code: 'APP_HEALTH_CHECK_FAILED',
          category: 'APPLICATION',
          action:
            "Your app started, but it failed DavDeploy's health check: GET /healthz on port 8080.",
        },
      ],
    };
    expect(describeApplyRun(failed)).toBe(
      "Your app started, but it failed DavDeploy's health check: GET /healthz on port 8080.",
    );
  });

  it('keeps the cautious wording when nothing more is known', () => {
    const failed = {
      ...applyRun('d1', 'v1', 'RECONCILIATION_REQUIRED', '2026-12-28T10:00:00Z'),
      error_code: 'APPLY_BUILD_FAILED',
    };
    expect(describeApplyRun(failed)).toContain('outcome needs confirmation');
  });
});
