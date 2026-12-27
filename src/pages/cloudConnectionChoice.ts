import type { CloudConnection } from '../api/contracts';

// An account can hold several verified connections, such as an early discovery-only one and
// the connection whose plan role is verified. Plans need the plan role, so prefer that one.
export function connectionForPlanning(
  connections: CloudConnection[] | undefined,
  accountId: string,
): CloudConnection | null {
  const verified = (connections ?? []).filter(
    (item) => item.account_id === accountId && item.setup_state === 'VERIFIED',
  );
  return (
    verified.find((item) => item.plan_role_setup_state === 'PROFILE_VERIFIED') ??
    verified[0] ??
    null
  );
}
