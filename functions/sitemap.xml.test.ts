import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PUBLIC_PATHS, onRequestGet } from './sitemap.xml';

afterEach(() => vi.unstubAllGlobals());

describe('sitemap', () => {
  it('lists every public page and published post, and no signed-in page', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        Response.json([
          { slug: 'first-post', published_at: '2026-11-17T11:32:23' },
          { slug: '"><bad', published_at: '2026-11-17' },
        ]),
      ),
    );
    const response = await onRequestGet();
    const body = await response.text();
    expect(response.headers.get('Content-Type')).toContain('application/xml');
    expect(response.headers.get('Cache-Control')).toBe('public, max-age=3600');
    for (const path of PUBLIC_PATHS) {
      expect(body).toContain(`<loc>https://davdeploy.tech${path}</loc>`);
    }
    expect(body).toContain('/blog/first-post</loc>\n    <lastmod>2026-11-17</lastmod>');
    expect(body).not.toContain('bad');
    expect(body).not.toContain('/overview');
  });

  it('still lists the pages when the API is down, without caching that answer', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    const response = await onRequestGet();
    expect(await response.text()).toContain('https://davdeploy.tech/pricing');
    expect(response.headers.get('Cache-Control')).toBe('no-store');
  });

  it('covers every public route of the app', () => {
    const app = readFileSync(resolve(__dirname, '../src/App.tsx'), 'utf8');
    const publicRoutes = app.slice(0, app.indexOf('path="/login"'));
    const paths = [...publicRoutes.matchAll(/path="(\/[a-z-]*)"/g)].map((match) => match[1]);
    expect(paths.length).toBeGreaterThan(10);
    expect([...PUBLIC_PATHS].sort()).toEqual(paths.sort());
  });
});
