import type { PermissionPreflight } from '../api/contracts';

/** The part of the API client the check needs. */
interface Requester {
  request<T>(path: string, options?: { method?: string; retrySafe?: boolean }): Promise<T>;
}

/** A check that is still waiting for, or running in, DavDeploy's worker. */
export const PERMISSION_CHECK_RUNNING = new Set(['QUEUED', 'RUNNING']);

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Start a permission check of the deploy role against this plan, and wait for its result.
 *
 * DavDeploy runs the check as a job (it can take longer than one request may); this polls
 * every 3 seconds, up to 10 minutes, as the CLI and MCP do.
 */
export async function checkPermissions(
  api: Requester,
  artifactId: string,
  sleep: (ms: number) => Promise<void> = wait,
  polls = 200,
): Promise<PermissionPreflight> {
  const path = `/api/v1/generated-plan-artifacts/${encodeURIComponent(artifactId)}/permission-preflight`;
  // A read-only check of the role against the plan: safe to repeat, and a running one is reused.
  let status = await api.request<PermissionPreflight>(path, { method: 'POST', retrySafe: true });
  for (let attempt = 0; attempt < polls && PERMISSION_CHECK_RUNNING.has(status.status); attempt++) {
    await sleep(3000);
    status = await api.request<PermissionPreflight>(path);
  }
  return status;
}
