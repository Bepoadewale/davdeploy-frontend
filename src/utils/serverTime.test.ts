import { describe, expect, it } from 'vitest';
import { serverDate, serverTime } from './serverTime';

describe('serverDate', () => {
  it('reads a zone-less API time as UTC', () => {
    expect(serverDate('2026-12-25T09:30:47.031678').toISOString()).toBe('2026-12-25T09:30:47.031Z');
  });
  it('keeps an explicit zone', () => {
    expect(serverDate('2026-12-25T09:30:47+01:00').toISOString()).toBe('2026-12-25T08:30:47.000Z');
    expect(serverDate('2026-12-25T09:30:47Z').toISOString()).toBe('2026-12-25T09:30:47.000Z');
  });
  it('leaves a plain date alone and gives 0 for missing values', () => {
    expect(serverDate('2026-12-25').toISOString()).toBe('2026-12-25T00:00:00.000Z');
    expect(serverTime(null)).toBe(0);
    expect(serverTime('not a date')).toBe(0);
  });
});
