import { describe, expect, it } from 'vitest';
import type { CloudConnection } from '../api/contracts';
import { connectionForPlanning } from './cloudConnectionChoice';

const connection = (id: string, setup: string, plan: string, account = '654654474502') =>
  ({ id, account_id: account, setup_state: setup, plan_role_setup_state: plan }) as CloudConnection;

describe('connectionForPlanning', () => {
  it('prefers the connection whose plan role is verified over an earlier discovery-only one', () => {
    const chosen = connectionForPlanning(
      [
        connection('setup-link', 'SETUP_LINK_GENERATED', 'NOT_CONFIGURED'),
        connection('discovery-only', 'VERIFIED', 'NOT_CONFIGURED'),
        connection('planning', 'VERIFIED', 'PROFILE_VERIFIED'),
      ],
      '654654474502',
    );
    expect(chosen?.id).toBe('planning');
  });

  it('falls back to a verified connection, and never picks another account or an unverified one', () => {
    expect(
      connectionForPlanning([connection('only', 'VERIFIED', 'NOT_CONFIGURED')], '654654474502')?.id,
    ).toBe('only');
    expect(
      connectionForPlanning(
        [
          connection('other-account', 'VERIFIED', 'PROFILE_VERIFIED', '381491967415'),
          connection('unverified', 'SETUP_LINK_GENERATED', 'PROFILE_VERIFIED'),
        ],
        '654654474502',
      ),
    ).toBeNull();
  });
});
