import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import StatusPage, { STATUS_API_URL } from './StatusPage';

function renderPage() {
  render(
    <MemoryRouter>
      <StatusPage />
    </MemoryRouter>,
  );
}

describe('public status page', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('reports operational when the API health check answers ok', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify({ status: 'ok' }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    renderPage();
    expect(
      await screen.findByRole('heading', { name: 'All systems operational' }),
    ).toBeInTheDocument();
    expect(fetchMock.mock.calls[0][0]).toBe(STATUS_API_URL);
    expect(STATUS_API_URL.endsWith('/healthz')).toBe(true);
  });

  it('reports the API as not reachable when the check fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('network')));
    renderPage();
    expect(
      await screen.findByRole('heading', { name: 'Some services are not reachable' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Not reachable')).toBeInTheDocument();
  });
});
