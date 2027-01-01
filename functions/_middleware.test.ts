import { describe, expect, it, vi } from 'vitest';
import { onRequest } from './_middleware';

describe('canonical host middleware', () => {
  it('redirects www to the canonical origin, keeping the path and query', async () => {
    const next = vi.fn();
    const response = await onRequest({
      request: new Request('https://www.davdeploy.tech/plans/new?draft=1'),
      next,
    });
    expect(response.status).toBe(301);
    expect(response.headers.get('Location')).toBe('https://davdeploy.tech/plans/new?draft=1');
    expect(next).not.toHaveBeenCalled();
  });

  it('serves the canonical host and the Pages preview host unchanged', async () => {
    for (const host of ['davdeploy.tech', 'davdeploy-frontend.pages.dev']) {
      const served = new Response('ok');
      const next = vi.fn().mockResolvedValue(served);
      const response = await onRequest({ request: new Request(`https://${host}/`), next });
      expect(response).toBe(served);
    }
  });
});
