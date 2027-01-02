import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiClient, ApiError } from './client';

describe('ApiClient', () => {
  afterEach(() => vi.restoreAllMocks());

  it('adds bearer identity, serializes JSON, and returns typed responses', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ id: 'plan-1' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json', 'X-Request-ID': 'request-1' },
      }),
    );
    const client = new ApiClient(() => 'signed-token', 'https://api.example.test');
    await expect(
      client.request<{ id: string }>('/api/v1/intents', {
        method: 'POST',
        body: { prompt: 'safe' },
      }),
    ).resolves.toEqual({ id: 'plan-1' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [, options] = fetchMock.mock.calls[0];
    expect(new Headers(options?.headers).get('Authorization')).toBe('Bearer signed-token');
    expect(options?.body).toBe(JSON.stringify({ prompt: 'safe' }));
  });

  it('retries safe reads but never retries mutations by default', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(JSON.stringify({ detail: 'busy' }), { status: 503 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ ok: true }), { status: 200 }));
    const client = new ApiClient(() => 'token', 'https://api.example.test');
    client.sleep = async () => {};
    await expect(client.request('/api/v1/dashboard')).resolves.toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(2);

    fetchMock
      .mockReset()
      .mockResolvedValue(new Response(JSON.stringify({ detail: 'busy' }), { status: 503 }));
    await expect(
      client.request('/api/v1/customer-plan-revisions/r1/decisions', { method: 'POST', body: {} }),
    ).rejects.toBeInstanceOf(ApiError);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('retries like the CLI: after 2, 5 and 10 s on a gateway error, when the request is safe', async () => {
    const busy = () => new Response(JSON.stringify({ detail: 'busy' }), { status: 504 });
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(busy())
      .mockResolvedValueOnce(busy())
      .mockResolvedValueOnce(busy())
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: 'run-1' }), { status: 200 }));
    const client = new ApiClient(() => 'token', 'https://api.example.test');
    const waits: number[] = [];
    client.sleep = async (ms) => {
      waits.push(ms);
    };
    // A request with its Idempotency-Key is the same request when repeated.
    await expect(
      client.request('/api/v1/generated-plan-artifacts/a1/apply', {
        method: 'POST',
        body: {},
        idempotencyKey: 'key-1',
      }),
    ).resolves.toEqual({ id: 'run-1' });
    expect(waits).toEqual([2000, 5000, 10000]);
    const keys = fetchMock.mock.calls.map(([, init]) =>
      new Headers(init?.headers).get('Idempotency-Key'),
    );
    expect(keys).toEqual(['key-1', 'key-1', 'key-1', 'key-1']);

    // A refusal is not retried.
    fetchMock.mockReset().mockResolvedValue(new Response('{}', { status: 429 }));
    await expect(client.request('/api/v1/dashboard')).rejects.toBeInstanceOf(ApiError);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('preserves organization throttle details without retrying a plan-generation request', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          detail: {
            code: 'organization_rate_limited',
            message: 'Plan generation is temporarily limited for this organization.',
            retry_after_seconds: 12,
            limit_per_minute: 5,
            burst_allowance: 2,
          },
        }),
        { status: 429, headers: { 'Retry-After': '12' } },
      ),
    );
    const client = new ApiClient(() => 'token', 'https://api.example.test');

    await expect(
      client.request('/api/v1/customer-plan-revisions/r1/generated-plan-runs', {
        method: 'POST',
        body: {},
        retrySafe: false,
      }),
    ).rejects.toMatchObject({
      status: 429,
      code: 'organization_rate_limited',
      retryAfterSeconds: 12,
      limitPerMinute: 5,
      burstAllowance: 2,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('fails closed when authenticated identity or API configuration is absent', async () => {
    await expect(
      new ApiClient(() => null, 'https://api.example.test').request('/api/v1/me'),
    ).rejects.toMatchObject({ code: 'authentication_required' });
    await expect(new ApiClient(() => 'token', '').request('/api/v1/me')).rejects.toMatchObject({
      code: 'api_not_configured',
    });
  });

  it('surfaces server permission failures and correlation IDs', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ detail: 'administrator required' }), {
        status: 403,
        headers: { 'X-Correlation-ID': 'corr-7' },
      }),
    );
    const client = new ApiClient(() => 'token', 'https://api.example.test');
    await expect(client.request('/api/v1/admin/customer-plan-revisions')).rejects.toMatchObject({
      status: 403,
      code: 'permission_denied',
      requestId: 'corr-7',
      message: 'administrator required',
    });
  });

  it('surfaces structured subscription quota denials as customer-readable errors', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          detail: {
            code: 'subscription_entitlement_denied',
            metric: 'execution_jobs',
            used: 10,
            limit: 10,
            message: 'workspace execution jobs limit reached; update the subscription to continue',
          },
        }),
        { status: 429 },
      ),
    );
    const client = new ApiClient(() => 'token', 'https://api.example.test');
    await expect(
      client.request('/api/v1/cloud-execution-runs/run-1/execute'),
    ).rejects.toMatchObject({
      status: 429,
      code: 'subscription_entitlement_denied',
      message: 'workspace execution jobs limit reached; update the subscription to continue',
    });
  });

  it('waits long enough for a paused database to wake, then gives up', async () => {
    vi.useFakeTimers();
    try {
      vi.spyOn(globalThis, 'fetch').mockImplementation(
        (_url, options) =>
          new Promise((_resolve, reject) => {
            options?.signal?.addEventListener('abort', () => reject(new Error('aborted')));
          }),
      );
      const client = new ApiClient(() => 'token', 'https://api.example.test');
      let code: string | undefined;
      const request = client.request('/api/v1/dashboard').catch((error: ApiError) => {
        code = error.code;
      });
      await vi.advanceTimersByTimeAsync(25_000);
      expect(code).toBeUndefined();
      await vi.advanceTimersByTimeAsync(5_000);
      await request;
      expect(code).toBe('request_aborted');
    } finally {
      vi.useRealTimers();
    }
  });
});
