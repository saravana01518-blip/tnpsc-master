import type { ApiConfig } from './config';
import type { TokenStorage } from './storage';

export const TOKEN_KEY = 'tnpsc.token';

/** Everything this layer throws. `status` is 0 when the request never landed. */
export class ApiError extends Error {
  readonly status: number;
  readonly isNetworkError: boolean;
  readonly isTimeout: boolean;

  constructor(
    message: string,
    opts: { status?: number; isNetworkError?: boolean; isTimeout?: boolean } = {}
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = opts.status ?? 0;
    this.isNetworkError = opts.isNetworkError ?? false;
    this.isTimeout = opts.isTimeout ?? false;
  }
}

export interface HttpOptions {
  config: ApiConfig;
  storage: TokenStorage;
  /** Called when the server rejects the token, so the app can show the login screen. */
  onUnauthorized?: () => void;
}

export interface Http {
  request<T>(path: string, init?: { method?: string; body?: unknown }): Promise<T>;
  getToken(): Promise<string | null>;
  setToken(token: string | null): Promise<void>;
}

export function createHttp({ config, storage, onUnauthorized }: HttpOptions): Http {
  // Cached so the common case doesn't hit storage on every call; storage stays
  // the source of truth across restarts.
  let cachedToken: string | null | undefined;

  async function getToken(): Promise<string | null> {
    if (cachedToken === undefined) cachedToken = await storage.get(TOKEN_KEY);
    return cachedToken;
  }

  async function setToken(token: string | null): Promise<void> {
    cachedToken = token;
    if (token) await storage.set(TOKEN_KEY, token);
    else await storage.remove(TOKEN_KEY);
  }

  async function request<T>(
    path: string,
    { method = 'GET', body }: { method?: string; body?: unknown } = {}
  ): Promise<T> {
    const token = await getToken();

    // fetch has no timeout of its own in either shell. Without this, a request
    // made as the phone loses signal hangs until the OS gives up.
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), config.timeoutMs);

    let response: Response;
    try {
      response = await fetch(config.baseUrl + path, {
        method,
        headers: {
          Accept: 'application/json',
          ...(body ? { 'Content-Type': 'application/json' } : {}),
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: body ? JSON.stringify(body) : undefined,
        signal: controller.signal
      });
    } catch (err) {
      const aborted = (err as Error)?.name === 'AbortError';
      // A browser will not say why a request never completed: a CORS rejection,
      // a cleartext-policy block and a genuinely unreachable host all surface
      // as the same bare TypeError. They need entirely different fixes, so
      // record what is knowable -- the URL actually asked for -- where a device
      // log will pick it up. Without this the three are indistinguishable from
      // the single message below, which is how a misplaced androidScheme once
      // read as a dead network for hours.
      if (!aborted) {
        console.error(
          `[api] ${method} ${config.baseUrl + path} did not complete. Either the host is unreachable, or the request was blocked before it was sent (CORS origin, or cleartext policy).`,
          err
        );
      }
      throw new ApiError(
        aborted ? 'The server took too long to respond.' : 'Cannot reach the server.',
        { isNetworkError: true, isTimeout: aborted }
      );
    } finally {
      clearTimeout(timer);
    }

    // 204s and error pages from a proxy are not JSON; never let that surface as
    // a parser crash.
    const payload = (await response.json().catch(() => ({}))) as Record<string, unknown>;

    if (!response.ok) {
      // Only a request that actually carried a token can have had it
      // rejected. A 401 from a request sent without one is a sign-in being
      // refused -- wrong password, suspended account -- and is the caller's
      // to report. Firing the session-expired handler there would reset the
      // screen out from under a login form mid-attempt, which is what it did
      // to the admin login: a wrong password bounced the whole screen back to
      // the aspirant form instead of showing the error.
      if (response.status === 401 && token) {
        await setToken(null);
        onUnauthorized?.();
      }
      const message =
        typeof payload.error === 'string' ? payload.error : `Request failed (${response.status})`;
      throw new ApiError(message, { status: response.status });
    }

    return payload as T;
  }

  return { request, getToken, setToken };
}
