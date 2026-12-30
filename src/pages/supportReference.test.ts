import { describe, expect, it } from 'vitest';
import { readSupportDeploymentReference, supportReferenceHref } from './supportReference';

describe('contextual support reference', () => {
  it('creates a workspace-scoped support link for a deployment run', () => {
    const reference = {
      kind: 'generated_plan_apply_run' as const,
      id: '7ec0c987-946b-4f16-9083-fb85c14589e2',
    };
    const href = supportReferenceHref(reference);
    expect(href).toContain('#support-requests');
    const url = new URL(href, 'https://davdeploy.test');
    expect(readSupportDeploymentReference(url.searchParams)).toEqual(reference);
  });

  it('ignores malformed and unsupported references', () => {
    expect(
      readSupportDeploymentReference(
        new URLSearchParams({
          support_reference_kind: 'project',
          support_reference_id: 'not-a-uuid',
        }),
      ),
    ).toBeNull();
  });
});
