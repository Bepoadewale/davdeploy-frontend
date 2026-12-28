import { describe, expect, it } from 'vitest';
import { checkPermissions } from './permissionCheck';

describe('checkPermissions', () => {
  it('starts the check, then waits for its result', async () => {
    const answers = [{ status: 'QUEUED' }, { status: 'RUNNING' }, { status: 'PASSED' }];
    const calls: Array<[string, string | undefined]> = [];
    const api = {
      request: async <T>(path: string, options?: { method?: string }) => {
        calls.push([path, options?.method]);
        return answers.shift() as T;
      },
    };
    const slept: number[] = [];
    const result = await checkPermissions(api, 'a 1', async (ms) => {
      slept.push(ms);
    });
    const path = '/api/v1/generated-plan-artifacts/a%201/permission-preflight';
    expect(calls).toEqual([
      [path, 'POST'],
      [path, undefined],
      [path, undefined],
    ]);
    expect(result.status).toBe('PASSED');
    expect(slept).toEqual([3000, 3000]);
  });

  it('returns at once when the answer is already final', async () => {
    const api = { request: async <T>() => ({ status: 'PERMISSION_GAP' }) as T };
    expect((await checkPermissions(api, 'a', async () => undefined)).status).toBe('PERMISSION_GAP');
  });
});
