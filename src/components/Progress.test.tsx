import { act, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { estimateProgress } from '../hooks/useProgress';
import { AsyncRegion } from './AsyncRegion';
import {
  ActionButton,
  ActionSelect,
  FinishedProgress,
  PageLoading,
  WaitProgress,
} from './Progress';

const pass = (ms: number) => act(() => vi.advanceTimersByTime(ms));
const percent = () => Number(screen.getByRole('progressbar').getAttribute('aria-valuenow'));

describe('progress', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2027-01-02T12:00:00Z'));
  });
  afterEach(() => vi.useRealTimers());

  it('always moves forward and never claims to be done', () => {
    const seconds = [0, 1, 3, 10, 26, 60, 600, 6_000];
    const values = seconds.map((value) => estimateProgress(value * 1000, 3));
    expect(values).toEqual([0, 25, 50, 76, 89, 95, 99, 99]);
    expect(estimateProgress(-5_000, 3)).toBe(0);
  });

  it('counts up while a region loads, explains a long wait and ends at 100%', () => {
    const view = (loading: boolean) => (
      <>
        <FinishedProgress />
        <AsyncRegion loading={loading} error={null} onRetry={() => undefined} label="activity">
          <p>Events</p>
        </AsyncRegion>
      </>
    );
    const { rerender } = render(view(true));
    expect(screen.getByRole('status', { name: 'Loading activity' })).toBeInTheDocument();
    expect(percent()).toBe(0);
    pass(3_000);
    expect(percent()).toBe(50);
    expect(screen.getByText('50%')).toBeInTheDocument();
    expect(screen.queryByText(/about 30 seconds/)).not.toBeInTheDocument();
    pass(3_000);
    expect(screen.getByText(/about 30 seconds/)).toBeInTheDocument();
    rerender(view(false));
    expect(screen.getByText('Events')).toBeInTheDocument();
    expect(screen.getByText('100%')).toBeInTheDocument();
    pass(1_000);
    expect(screen.queryByText('100%')).not.toBeInTheDocument();
  });

  it('carries one percentage across the waits between the code and the workspace', () => {
    const signIn = render(<WaitProgress active page label="Checking your code…" />);
    pass(3_000);
    expect(percent()).toBe(50);
    signIn.unmount();
    const page = render(<PageLoading />);
    expect(percent()).toBe(50);
    page.unmount();
    pass(5_000);
    render(<PageLoading />);
    expect(percent()).toBe(0);
  });

  it('keeps the place of a job that started before the page opened', () => {
    render(
      <WaitProgress active label="Deploying…" halfLife={240} startedAt={Date.now() - 240_000} />,
    );
    expect(percent()).toBe(50);
  });

  it('fills only the button that was pressed', () => {
    function Actions() {
      const [busy, setBusy] = useState(false);
      const start = () => {
        setBusy(true);
        window.setTimeout(() => setBusy(false), 3_000);
      };
      return (
        <>
          <ActionButton busy={busy} onClick={start}>
            Approve
          </ActionButton>
          <ActionButton busy={busy} onClick={start}>
            Reject
          </ActionButton>
          <ActionSelect busy={busy} aria-label="Role" defaultValue="a" onChange={start}>
            <option value="a">A</option>
            <option value="b">B</option>
          </ActionSelect>
        </>
      );
    }
    render(<Actions />);
    const approve = screen.getByRole('button', { name: 'Approve' });
    const reject = screen.getByRole('button', { name: 'Reject' });
    fireEvent.click(approve);
    pass(1_000);
    expect(approve).toHaveAttribute('aria-busy', 'true');
    expect(approve).toHaveTextContent('25%');
    expect(approve).toBeDisabled();
    expect(reject).toBeDisabled();
    expect(reject).toHaveTextContent(/^Reject$/);
    pass(2_000);
    expect(approve).toHaveTextContent('100%');
    expect(approve).toBeEnabled();
    pass(1_000);
    expect(approve).toHaveTextContent(/^Approve$/);

    fireEvent.change(screen.getByRole('combobox', { name: 'Role' }), { target: { value: 'b' } });
    pass(1_000);
    expect(percent()).toBe(25);
    expect(approve).toHaveTextContent(/^Approve$/);
  });
});
