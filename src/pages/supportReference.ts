export type SupportDeploymentReference = {
  kind: 'cloud_execution_run' | 'generated_plan_apply_run';
  id: string;
};

const supportedKinds = new Set<SupportDeploymentReference['kind']>([
  'cloud_execution_run',
  'generated_plan_apply_run',
]);

export function readSupportDeploymentReference(
  params: URLSearchParams,
): SupportDeploymentReference | null {
  const kind = params.get('support_reference_kind');
  const id = params.get('support_reference_id');
  if (
    !kind ||
    !supportedKinds.has(kind as SupportDeploymentReference['kind']) ||
    !id ||
    !/^[0-9a-f-]{36}$/i.test(id)
  ) {
    return null;
  }
  return { kind: kind as SupportDeploymentReference['kind'], id };
}

export function supportReferenceHref(reference: SupportDeploymentReference): string {
  const params = new URLSearchParams({
    support_reference_kind: reference.kind,
    support_reference_id: reference.id,
  });
  return `/settings?${params.toString()}#support-requests`;
}
