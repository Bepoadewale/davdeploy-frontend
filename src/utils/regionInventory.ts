import type { useAuth } from '../auth/AuthContext';

type Api = Pick<ReturnType<typeof useAuth>['api'], 'request'>;

const REGION_POLLS = 40;
const REGION_POLL_MS = 3_000;

type DiscoveryJob = { id: string; state: string; error?: string | null };

/** Run the region's read-only discovery once, if the connection has no inventory of it yet. */
export async function ensureRegionInventory(
  api: Api,
  connectionId: string,
  region: string,
): Promise<void> {
  const base = `/api/v1/cloud-connections/${encodeURIComponent(connectionId)}`;
  const snapshots = await api.request<{ region: string }[]>(`${base}/inventory-snapshots`);
  if (Array.isArray(snapshots) && snapshots.some((item) => item.region === region)) return;
  let job = await api.request<DiscoveryJob>(`${base}/aws-verify`, {
    method: 'POST',
    body: { region },
    retrySafe: false,
  });
  for (let attempt = 0; attempt < REGION_POLLS; attempt += 1) {
    if (job.state === 'SUCCEEDED') return;
    if (job.state === 'FAILED') {
      throw new Error(`Discovering ${region} failed: ${job.error ?? 'check the role in AWS'}`);
    }
    await new Promise((resolve) => window.setTimeout(resolve, REGION_POLL_MS));
    job = await api.request<DiscoveryJob>(
      `${base}/aws-verification-jobs/${encodeURIComponent(job.id)}`,
    );
  }
  throw new Error(`Discovering ${region} is still running. Plan again in a minute.`);
}
