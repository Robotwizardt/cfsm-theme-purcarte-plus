import { getAdminUrl, getApiBases, getPrimaryApiBase } from "@/utils/cfsmConfig";

export const STORAGE_KEYS = {
  JWT_TOKEN: "jwt_token",
  TURNSTILE_TOKEN: "turnstile_token",
  TURNSTILE_VERIFIED: "turnstile_verified",
} as const;

export const DEFAULT_REQUEST_TIMEOUT_MS = 15_000;

export interface HttpResult<T = unknown> {
  data?: T | null;
  error?: string;
  code?: number | string;
  message?: string | null;
  status: number;
  baseUrl: string;
  apiIndex: number;
  timeout?: boolean;
  corsError?: boolean;
}

type TurnstileInvalidatedListener = () => void;
type UnauthorizedListener = (adminUrl: string) => void;

const turnstileInvalidatedListeners = new Set<TurnstileInvalidatedListener>();
const unauthorizedListeners = new Set<UnauthorizedListener>();
const turnstileEnabledBySite = new Map<number, boolean>();

export function setSiteTurnstileEnabled(apiIndex: number, enabled: boolean): void {
  turnstileEnabledBySite.set(apiIndex, enabled);
}

export function isSiteTurnstileEnabled(apiIndex = 0): boolean {
  const val = turnstileEnabledBySite.get(apiIndex);
  return val === undefined ? true : val;
}

export function onTurnstileInvalidated(
  listener: TurnstileInvalidatedListener
): () => void {
  turnstileInvalidatedListeners.add(listener);
  return () => turnstileInvalidatedListeners.delete(listener);
}

export function onUnauthorized(listener: UnauthorizedListener): () => void {
  unauthorizedListeners.add(listener);
  return () => unauthorizedListeners.delete(listener);
}

export function getJwtToken(): string {
  try {
    return localStorage.getItem(STORAGE_KEYS.JWT_TOKEN) || "";
  } catch {
    return "";
  }
}

export function clearJwtToken(): void {
  try {
    localStorage.removeItem(STORAGE_KEYS.JWT_TOKEN);
  } catch {
    // ignore storage failures
  }
}

export function setTurnstileToken(token: string): void {
  try {
    if (token) localStorage.setItem(STORAGE_KEYS.TURNSTILE_TOKEN, token);
  } catch {
    // ignore
  }
}

export function getTurnstileToken(): string {
  try {
    return localStorage.getItem(STORAGE_KEYS.TURNSTILE_TOKEN) || "";
  } catch {
    return "";
  }
}

export function getTurnstileVerified(): string {
  try {
    return localStorage.getItem(STORAGE_KEYS.TURNSTILE_VERIFIED) || "";
  } catch {
    return "";
  }
}

export function clearTurnstileStorage(): void {
  try {
    localStorage.removeItem(STORAGE_KEYS.TURNSTILE_TOKEN);
    localStorage.removeItem(STORAGE_KEYS.TURNSTILE_VERIFIED);
  } catch {
    // ignore
  }
}

export function isAdminLoggedIn(): boolean {
  return !!getJwtToken();
}

export function isOnAdminPath(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.location.pathname === "/admin" ||
    window.location.pathname.startsWith("/admin/")
  );
}

let redirectInProgress = false;

export function redirectToAdminLogin(apiIndex = 0): void {
  if (typeof window === "undefined") return;
  if (isOnAdminPath() || redirectInProgress) return;
  redirectInProgress = true;
  window.setTimeout(() => {
    redirectInProgress = false;
  }, 3000);
  const adminUrl = getAdminUrl(apiIndex);
  unauthorizedListeners.forEach((cb) => cb(adminUrl));
  window.location.assign(adminUrl);
}

export interface RequestOptions {
  includeAuth?: boolean;
  includeTurnstile?: boolean;
  includeTurnstileToken?: boolean;
  includeTurnstileVerified?: boolean;
  autoRedirect?: boolean;
  baseUrl?: string | null;
  apiIndex?: number;
  timeoutMs?: number | null;
}

function buildHeaders(options: RequestOptions = {}): Record<string, string> {
  const {
    includeAuth = true,
    includeTurnstile = true,
    includeTurnstileToken = includeTurnstile,
    includeTurnstileVerified = includeTurnstile,
  } = options;

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };

  if (includeAuth) {
    const jwt = getJwtToken();
    if (jwt) {
      headers["Authorization"] = `Bearer ${jwt}`;
    }
  }

  const allowTurnstileForSite = isSiteTurnstileEnabled(options.apiIndex ?? 0);

  if (includeTurnstile && allowTurnstileForSite && includeTurnstileToken) {
    const tsToken = getTurnstileToken();
    if (tsToken) {
      headers["X-Turnstile-Token"] = tsToken;
    }
  }

  if (includeTurnstile && allowTurnstileForSite && includeTurnstileVerified) {
    const tsVerified = getTurnstileVerified();
    if (tsVerified) {
      headers["X-Turnstile-Verified"] = tsVerified;
    }
  }

  return headers;
}

async function doFetch(
  url: string,
  init: RequestInit,
  timeoutMs: number | null = null
): Promise<Response> {
  if (!timeoutMs) {
    return fetch(url, init);
  }
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    window.clearTimeout(timer);
  }
}

async function handleResponse<T>(
  res: Response,
  baseUrl: string,
  apiIndex: number,
  autoRedirect = true
): Promise<HttpResult<T>> {
  if (res.status === 401) {
    clearJwtToken();
    if (autoRedirect) {
      redirectToAdminLogin(apiIndex);
    }
    return {
      error: "Unauthorized",
      code: 401,
      status: 401,
      baseUrl,
      apiIndex,
    };
  }

  if (res.status === 403) {
    clearTurnstileStorage();
    turnstileInvalidatedListeners.forEach((cb) => cb());
    return {
      error: "Forbidden",
      code: 403,
      status: 403,
      baseUrl,
      apiIndex,
    };
  }

  if (!res.ok) {
    let errorMessage = `HTTP ${res.status}`;
    let errorCode: number | string = res.status;
    let errorMessageKey: string | null = null;
    try {
      const payload = await res.json();
      if (payload?.message) errorMessageKey = String(payload.message);
      if (payload?.error) errorMessage = String(payload.error);
      if (payload?.code !== undefined) {
        errorCode = payload.code;
        if (!payload.error && typeof payload.code === "string") {
          errorMessage = payload.code;
        }
      }
    } catch {
      // ignore non-json body
    }
    return {
      error: errorMessage,
      code: errorCode,
      message: errorMessageKey,
      status: res.status,
      baseUrl,
      apiIndex,
    };
  }

  try {
    const data = (await res.json()) as T & { turnstile_verified?: string | null };
    if (data && typeof data === "object" && data.turnstile_verified) {
      try {
        localStorage.setItem(
          STORAGE_KEYS.TURNSTILE_VERIFIED,
          data.turnstile_verified
        );
        localStorage.removeItem(STORAGE_KEYS.TURNSTILE_TOKEN);
      } catch {
        // ignore
      }
    }
    return { data, status: res.status, baseUrl, apiIndex };
  } catch {
    return { data: null, status: res.status, baseUrl, apiIndex };
  }
}

export async function cfsmRequest<T = unknown>(
  method: "GET" | "POST",
  path: string,
  body?: unknown,
  options: RequestOptions = {}
): Promise<HttpResult<T>> {
  const bases = getApiBases();
  const apiIndex = options.apiIndex ?? 0;
  const baseUrl = options.baseUrl || bases[apiIndex] || getPrimaryApiBase();
  const headers = buildHeaders(options);

  try {
    const res = await doFetch(
      `${baseUrl}${path}`,
      {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
        credentials: "include",
      },
      options.timeoutMs ?? null
    );
    return await handleResponse<T>(
      res,
      baseUrl,
      apiIndex,
      options.autoRedirect !== false
    );
  } catch (err) {
    const e = err as Error;
    if (e?.name === "AbortError") {
      return {
        error: "timeout",
        status: 0,
        baseUrl,
        apiIndex,
        timeout: true,
      };
    }
    const isCors = /failed to fetch|networkerror|cors/i.test(e?.message || "");
    return {
      error: e?.message || "Network error",
      status: 0,
      baseUrl,
      apiIndex,
      corsError: isCors,
    };
  }
}

export async function cfsmGetAll<T = unknown>(
  path: string,
  options: RequestOptions = {}
): Promise<Array<HttpResult<T>>> {
  const bases = getApiBases();
  if (bases.length === 0) {
    return [await cfsmRequest<T>("GET", path, undefined, options)];
  }
  const results = await Promise.all(
    bases.map((baseUrl, apiIndex) =>
      cfsmRequest<T>("GET", path, undefined, {
        ...options,
        baseUrl,
        apiIndex,
      })
    )
  );
  return results;
}
