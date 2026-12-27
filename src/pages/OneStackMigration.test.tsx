import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { OneStackMigration } from './OneStackMigration';

describe('moving a connection into one stack', () => {
  it('downloads the script without showing it, then records the move', async () => {
    const request = vi.fn((path: string) =>
      Promise.resolve(
        path.endsWith('/complete')
          ? { connection_mode: 'byoc_one_stack' }
          : {
              connection_id: 'c-1',
              stack_name: 'davdeploy-Connect-c-1',
              filename: 'davdeploy-one-stack-c-1.sh',
              script: 'EXTERNAL_ID=never-on-the-page',
            },
      ),
    );
    const createObjectURL = vi.fn(() => 'blob:script');
    Object.assign(URL, { createObjectURL, revokeObjectURL: vi.fn() });
    const onDone = vi.fn();
    render(
      <OneStackMigration
        connectionId="c-1"
        accountId="123456789012"
        api={{ request } as never}
        onDone={onDone}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Move to one stack' }));
    expect(await screen.findByText('davdeploy-Connect-c-1')).toBeInTheDocument();
    expect(screen.queryByText(/never-on-the-page/)).not.toBeInTheDocument();
    expect(createObjectURL).toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'I ran it' }));
    expect(request).toHaveBeenLastCalledWith(
      '/api/v1/cloud-connections/c-1/one-stack-migration/complete',
      { method: 'POST', retrySafe: false },
    );
    expect(onDone).toHaveBeenCalled();
  });
});
