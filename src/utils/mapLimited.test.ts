import { describe, expect, it } from 'vitest';
import { mapLimited } from './mapLimited';

describe('mapLimited', () => {
  it('keeps order and never runs more than the limit at once', async () => {
    let running = 0;
    let peak = 0;
    const result = await mapLimited([5, 1, 4, 2, 3], 2, async (value) => {
      running += 1;
      peak = Math.max(peak, running);
      await new Promise((resolve) => setTimeout(resolve, value));
      running -= 1;
      return value * 10;
    });
    expect(result).toEqual([50, 10, 40, 20, 30]);
    expect(peak).toBe(2);
  });

  it('handles an empty list and passes on a failure', async () => {
    expect(await mapLimited([], 3, () => Promise.resolve(1))).toEqual([]);
    await expect(mapLimited([1], 3, () => Promise.reject(new Error('no')))).rejects.toThrow('no');
  });
});
