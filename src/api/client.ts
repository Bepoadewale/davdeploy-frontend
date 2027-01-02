import { config } from '../config';

/** A browser session is authenticated by an HttpOnly same-origin cookie. */
export const BROWSER_SESSION_TOKEN = '__davdeploy_browser_session__';

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly requestId?: string;
  readonly retryAfterSeconds?: number;
  readonly limitPerMinute?: number;
  readonly burstAllowance?: number;

  constructor(
    message: string,
    options: {
      status?: number;
      code?: string;
      requestId?: string;
      retryAfterSeconds?: number;
      limitPerMinute?: number;
      burstAllowance?: number;
    } = {},
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = options.status ?? 0;
    this.code = options.code ?? 'request_failed';
    this.requestId = options.requestId;
    this.retryAfterSeconds = options.retryAfterSeconds;
    this.limitPerMinute = options.limitPerMinute;
    this.burstAllowance = options.burstAllowance;
  }
}

export interface ApiRequestOptions extends Omit<RequestInit, 'body' | 'headers'> {
  body?: unknown;
  headers?: Record<string, string>;
  timeoutMs?: number;
  authenticated?: boolean;
  retrySafe?: boolean;
  idempotencyKey?: string;
}

// The same retry convention as the CLI and MCP client (ProductApiClient): a gateway error is
// retried after 2, 5 and 10 seconds when the request is safe to repeat.
const RETRYABLE_STATUS = new Set([502, 503, 504]);
// The API holds a request for up to 20 seconds while a paused database wakes, and API Gateway
// ends it at 30.
export const REQUEST_TIMEOUT_MS = 30_000;
export const RETRY_DELAYS_MS = [2_000, 5_000, 10_000];

export class ApiClient {
  constructor(
    private readonly getToken: () => string | null,
    private readonly baseUrl: string = config.apiBaseUrl,
  ) {}

  /** Waits between retries; tests replace it. */
  sleep = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));

  async request<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
    if (!this.baseUrl) {
      throw new ApiError('The API URL is not configured for this deployment.', {
        code: 'api_not_configured',
      });
    }
    if (!path.startsWith('/'))
      throw new ApiError('API paths must start with /.', { code: 'bad_path' });

    const method = (options.method ?? 'GET').toUpperCase();
    // A read, or a request carrying its Idempotency-Key, is safe to repeat; so is a call marked
    // retrySafe, such as a read-only check. A plain mutation is never repeated.
    const retrySafe =
      options.retrySafe ??
      (['GET', 'HEAD', 'OPTIONS'].includes(method) || Boolean(options.idempotencyKey));
    const attempts = retrySafe ? RETRY_DELAYS_MS.length + 1 : 1;
    let lastError: unknown;

    for (let attempt = 0; attempt < attempts; attempt += 1) {
      try {
        return await this.execute<T>(path, { ...options, method });
      } catch (error) {
        lastError = error;
        if (
          attempt + 1 >= attempts ||
          (error instanceof ApiError && !RETRYABLE_STATUS.has(error.status))
        ) {
          throw error;
        }
        await this.sleep(RETRY_DELAYS_MS[attempt]);
      }
    }
    throw lastError;
  }

  private async execute<T>(path: string, options: ApiRequestOptions): Promise<T> {
    const controller = new AbortController();
    const timeout = window.setTimeout(
      () => controller.abort('timeout'),
      options.timeoutMs ?? REQUEST_TIMEOUT_MS,
    );
    const abort = () => controller.abort(options.signal?.reason);
    options.signal?.addEventListener('abort', abort, { once: true });

    const token = this.getToken();
    const authenticated = options.authenticated ?? true;
    if (authenticated && !token) {
      window.clearTimeout(timeout);
      throw new ApiError('Sign in is required.', { status: 401, code: 'authentication_required' });
    }

    const headers: Record<string, string> = {
      Accept: 'application/json',
      ...options.headers,
    };
    if (options.body !== undefined) headers['Content-Type'] = 'application/json';
    if (authenticated && token && token !== BROWSER_SESSION_TOKEN) {
      headers.Authorization = `Bearer ${token}`;
    }
    if (options.idempotencyKey) headers['Idempotency-Key'] = options.idempotencyKey;

    try {
      const response = await fetch(`${this.baseUrl}${path}`, {
        ...options,
        body: options.body === undefined ? undefined : JSON.stringify(options.body),
        headers,
        signal: controller.signal,
        credentials: config.browserSessionProxy ? 'include' : options.credentials,
      });
      const requestId =
        response.headers.get('x-request-id') ??
        response.headers.get('x-correlation-id') ??
        undefined;
      if (!response.ok) {
        let message = `Request failed with status ${response.status}.`;
        let code = response.status === 403 ? 'permission_denied' : 'api_error';
        let retryAfterSeconds = parseSeconds(response.headers.get('Retry-After'));
        let limitPerMinute: number | undefined;
        let burstAllowance: number | undefined;
        try {
          const error = (await response.json()) as {
            code?: unknown;
            detail?: unknown;
            message?: unknown;
          };
          const detail = isRecord(error.detail) ? error.detail : undefined;
          const detailMessage = detail?.message;
          const bodyMessage = error.message;
          if (typeof detailMessage === 'string') message = detailMessage;
          else if (typeof error.detail === 'string') message = error.detail;
          else if (Array.isArray(error.detail)) {
            message =
              error.detail
                .map((item) => (isRecord(item) ? item.msg : undefined))
                .filter((item): item is string => typeof item === 'string')
                .join('; ') || (typeof bodyMessage === 'string' ? bodyMessage : message);
          } else if (typeof bodyMessage === 'string') message = bodyMessage;

          if (typeof detail?.code === 'string') code = detail.code;
          else if (typeof error.code === 'string') code = error.code;
          retryAfterSeconds ??= parseSeconds(detail?.retry_after_seconds);
          limitPerMinute = parsePositiveInteger(detail?.limit_per_minute);
          burstAllowance = parseNonNegativeInteger(detail?.burst_allowance);
        } catch {
          // Preserve the status-based message for non-JSON errors.
        }
        throw new ApiError(message, {
          status: response.status,
          code,
          requestId,
          retryAfterSeconds,
          limitPerMinute,
          burstAllowance,
        });
      }
      if (response.status === 204) return undefined as T;
      return (await response.json()) as T;
    } catch (error) {
      if (error instanceof ApiError) throw error;
      if (controller.signal.aborted) {
        throw new ApiError('The request timed out or was cancelled.', { code: 'request_aborted' });
      }
      throw new ApiError('The API could not be reached. Check the connection and try again.', {
        code: 'network_error',
      });
    } finally {
      window.clearTimeout(timeout);
      options.signal?.removeEventListener('abort', abort);
    }
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseSeconds(value: unknown): number | undefined {
  if (typeof value !== 'string' && typeof value !== 'number') return undefined;
  const seconds = Number(value);
  return Number.isSafeInteger(seconds) && seconds > 0 ? seconds : undefined;
}

function parsePositiveInteger(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0 ? value : undefined;
}

function parseNonNegativeInteger(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : undefined;
}

export function newIdempotencyKey(): string {
  return crypto.randomUUID();
}
