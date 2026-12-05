import {
  ALLOWED_HISTORY_HOURS,
  type AllowedHistoryHours,
  type CfsmBatchUpdate,
  type CfsmHistoryRow,
  type CfsmServer,
  type CfsmServersResponse,
  type CfsmSiteConfig,
  type CfsmStats,
  type CfsmSysConfig,
  type CfsmWsMessage,
} from "@/types/cfsm";
import {
  cfsmGetAll,
  cfsmRequest,
  clearTurnstileStorage,
  DEFAULT_REQUEST_TIMEOUT_MS,
  getJwtToken,
  setSiteTurnstileEnabled,
  type HttpResult,
} from "./cfsmHttp";
import {
  getApiBases,
  getWsBaseByIndex,
  hasMultipleApiBases,
} from "@/utils/cfsmConfig";

const TIME_RECONNECT_INITIAL_MS = 1000;
const TIME_RECONNECT_MAX_MS = 30000;
const TIME_MAX_RECONNECT_ATTEMPTS = 10;

let cachedSiteConfigPromise: Promise<SiteConfigLoadResult> | null = null;
let cachedSiteConfigResult: SiteConfigLoadResult | null = null;

export interface SiteConfigLoadResult {
  primaryConfig: CfsmSiteConfig | null;
  allConfigs: Array<{ apiIndex: number; baseUrl: string; result: HttpResult<CfsmSiteConfig> }>;
  requiresTurnstile: boolean;
  turnstileSiteKey: string;
  requiresLogin: boolean;
  error: string | null;
}

function evaluateConfigResults(
  results: Array<HttpResult<CfsmSiteConfig>>
): SiteConfigLoadResult {
  const allConfigs = results.map((result, idx) => {
    const apiIdx = result.apiIndex ?? idx;
    if (result.data) {
      const tsOn =
        result.data.turnstile_enabled === true ||
        String(result.data.turnstile_enabled) === "true";
      setSiteTurnstileEnabled(apiIdx, tsOn);
    }
    return {
      apiIndex: apiIdx,
      baseUrl: result.baseUrl,
      result,
    };
  });

  const firstOk = results.find((r) => r.data && !r.error)?.data || null;
  const firstError = results.find((r) => r.error)?.error || null;

  const turnstileSites = results.filter(
    (r) =>
      r.data &&
      (r.data.turnstile_enabled === true ||
        String(r.data.turnstile_enabled) === "true")
  );
  const unverifiedTurnstileSite = turnstileSites.find(
    (r) => r.data && r.data.verified !== true
  );
  const requiresTurnstile = !!unverifiedTurnstileSite;
  const turnstileSiteKey = String(
    unverifiedTurnstileSite?.data?.turnstile_site_key ||
      turnstileSites[0]?.data?.turnstile_site_key ||
      ""
  ).trim();

  const requiresLogin = results.some(
    (r) =>
      r.status === 401 ||
      (r.data && r.data.is_public === false && r.data.authorization !== true)
  );

  return {
    primaryConfig: firstOk,
    allConfigs,
    requiresTurnstile,
    turnstileSiteKey,
    requiresLogin,
    error: firstOk ? null : firstError || "Failed to fetch /api/config",
  };
}

/**
 * 全页面生命周期只请求一次 GET /api/config，并缓存在内存中。
 * 仅当 forceTurnstileRefresh=true（如用户完成 Turnstile 验证后携带 X-Turnstile-Token 或 403 清空后重验）时重新校验。
 */
export async function fetchSiteConfigOnce(
  forceTurnstileRefresh = false
): Promise<SiteConfigLoadResult> {
  if (!forceTurnstileRefresh && cachedSiteConfigResult) {
    return cachedSiteConfigResult;
  }
  if (!forceTurnstileRefresh && cachedSiteConfigPromise) {
    return cachedSiteConfigPromise;
  }

  const run = async (): Promise<SiteConfigLoadResult> => {
    let results = await cfsmGetAll<CfsmSiteConfig>("/api/config", {
      includeAuth: true,
      includeTurnstile: true,
      autoRedirect: false,
      timeoutMs: DEFAULT_REQUEST_TIMEOUT_MS,
    });

    if (results.some((r) => r.status === 403 || r.timeout)) {
      clearTurnstileStorage();
      results = await cfsmGetAll<CfsmSiteConfig>("/api/config", {
        includeAuth: true,
        includeTurnstile: false,
        autoRedirect: false,
        timeoutMs: DEFAULT_REQUEST_TIMEOUT_MS,
      });
    }

    const evaluated = evaluateConfigResults(results);
    // Only memoize permanently once we got a valid response (or don't lock out Turnstile refresh)
    if (evaluated.primaryConfig && !evaluated.requiresTurnstile) {
      cachedSiteConfigResult = evaluated;
    }
    return evaluated;
  };

  const promise = run().finally(() => {
    if (cachedSiteConfigPromise === promise) {
      cachedSiteConfigPromise = null;
    }
  });
  cachedSiteConfigPromise = promise;
  return promise;
}

export function updateCachedThemeOptions(
  themeOptions: Record<string, unknown>
): void {
  if (cachedSiteConfigResult?.primaryConfig) {
    cachedSiteConfigResult = {
      ...cachedSiteConfigResult,
      primaryConfig: {
        ...cachedSiteConfigResult.primaryConfig,
        theme_options: themeOptions,
      },
    };
  }
}

export async function saveThemeOptions(
  themeOptions: Record<string, unknown>,
  apiIndex = 0
): Promise<Record<string, unknown>> {
  if (
    !themeOptions ||
    typeof themeOptions !== "object" ||
    Array.isArray(themeOptions)
  ) {
    throw new Error("invalidThemeOptionsFormat");
  }
  const result = await cfsmRequest<{
    success: boolean;
    theme_options: Record<string, unknown>;
    message?: string;
  }>(
    "POST",
    "/api/theme_options",
    { theme_options: themeOptions },
    {
      apiIndex,
      includeAuth: true,
      includeTurnstile: true,
      autoRedirect: true,
    }
  );
  if (result.error || !result.data) {
    throw new Error(result.error || "saveThemeOptionsFailed");
  }
  updateCachedThemeOptions(result.data.theme_options);
  return result.data.theme_options;
}

export interface MergedServersResult {
  servers: CfsmServer[];
  latestReportUpdates: CfsmBatchUpdate[];
  stats: CfsmStats;
  sysConfig: CfsmSysConfig;
  perSiteIds: Map<number, string[]>;
  error: string | null;
  status: number;
}

export async function fetchServersAll(): Promise<MergedServersResult> {
  const results = await cfsmGetAll<CfsmServersResponse>("/api/servers", {
    includeAuth: true,
    includeTurnstile: true,
    autoRedirect: true,
  });

  const mergedServers: CfsmServer[] = [];
  const mergedUpdates: CfsmBatchUpdate[] = [];
  const perSiteIds = new Map<number, string[]>();
  const stats: CfsmStats = {
    total: 0,
    online: 0,
    offline: 0,
    globalSpeedIn: 0,
    globalSpeedOut: 0,
    globalNetTx: 0,
    globalNetRx: 0,
  };
  let sysConfig: CfsmSysConfig = {
    show_price: true,
    show_expire: true,
    show_tf: true,
    show_three_net_details: true,
  };

  let firstError: string | null = null;
  let firstStatus = 200;
  let anySuccess = false;

  results.forEach((res, idx) => {
    const apiIndex = res.apiIndex ?? idx;
    if (res.error || !res.data) {
      if (!firstError) {
        firstError = res.error || "Failed to fetch /api/servers";
        firstStatus = res.status;
      }
      return;
    }
    anySuccess = true;
    const data = res.data;
    const rawServers = Array.isArray(data.servers) ? data.servers : [];
    const ids: string[] = [];

    for (const srv of rawServers) {
      const idStr = String(srv.id);
      ids.push(idStr);
      mergedServers.push({
        ...srv,
        apiIndex,
        source: res.baseUrl,
      });
    }
    perSiteIds.set(apiIndex, ids);

    if (Array.isArray(data.latestReportUpdates)) {
      for (const upd of data.latestReportUpdates) {
        if (upd && upd.serverId && Array.isArray(upd.samples)) {
          mergedUpdates.push({
            ...upd,
            apiIndex,
            source: res.baseUrl,
          });
        }
      }
    }

    if (data.stats) {
      stats.total += Number(data.stats.total) || 0;
      stats.online += Number(data.stats.online) || 0;
      stats.offline += Number(data.stats.offline) || 0;
      stats.globalSpeedIn += Number(data.stats.globalSpeedIn) || 0;
      stats.globalSpeedOut += Number(data.stats.globalSpeedOut) || 0;
      stats.globalNetTx += Number(data.stats.globalNetTx) || 0;
      stats.globalNetRx += Number(data.stats.globalNetRx) || 0;
    }

    if (data.sysConfig) {
      sysConfig = {
        ...sysConfig,
        ...data.sysConfig,
      };
    }
  });

  return {
    servers: mergedServers,
    latestReportUpdates: mergedUpdates,
    stats,
    sysConfig,
    perSiteIds,
    error: anySuccess ? null : firstError,
    status: anySuccess ? 200 : firstStatus,
  };
}

export async function fetchServerDetail(
  id: string,
  apiIndex = 0
): Promise<CfsmServer | null> {
  const result = await cfsmRequest<CfsmServer>(
    "GET",
    `/api/server?id=${encodeURIComponent(id)}`,
    undefined,
    {
      apiIndex,
      includeAuth: true,
      includeTurnstile: true,
      autoRedirect: true,
    }
  );
  if (result.error || !result.data) return null;
  return {
    ...result.data,
    apiIndex,
    source: result.baseUrl,
  };
}

export function normalizeAllowedHours(hours: number): AllowedHistoryHours {
  if ((ALLOWED_HISTORY_HOURS as readonly number[]).includes(hours)) {
    return hours as AllowedHistoryHours;
  }
  return 0.167;
}

export async function fetchAllHistory(
  id: string,
  hours: number = 0.167,
  apiIndex = 0
): Promise<CfsmHistoryRow[]> {
  const validHours = normalizeAllowedHours(hours);
  const result = await cfsmRequest<CfsmHistoryRow[]>(
    "GET",
    `/api/history/all?id=${encodeURIComponent(id)}&hours=${validHours}`,
    undefined,
    {
      apiIndex,
      includeAuth: true,
      includeTurnstile: true,
      autoRedirect: true,
    }
  );
  if (result.error) {
    const err = new Error(result.error) as Error & {
      status?: number;
      code?: string | number;
    };
    err.status = result.status;
    err.code = result.code;
    throw err;
  }
  return Array.isArray(result.data) ? result.data : [];
}

export interface LiveSocketHandlers {
  onMessage?: (msg: CfsmWsMessage) => void;
  onStatus?: (status: { connected: boolean; reason: string }) => void;
  onTimeout?: (info: { durationMs: number }) => void;
  timeoutMinutes?: number;
}

export interface LiveSocketController {
  connect: () => void;
  close: () => void;
  isConnected: () => boolean;
}

export function createLiveSocket(
  subscribe: string,
  serverIds: string[],
  handlers: LiveSocketHandlers = {},
  apiIndex = 0
): LiveSocketController {
  const scope = subscribe || "all";
  const timeoutMinutesRaw = Number(handlers.timeoutMinutes ?? 0);
  const timeoutMinutes =
    Number.isInteger(timeoutMinutesRaw) &&
    timeoutMinutesRaw >= 0 &&
    timeoutMinutesRaw <= 1440
      ? timeoutMinutesRaw
      : 0;
  const maxDurationMs = timeoutMinutes * 60 * 1000;

  let ws: WebSocket | null = null;
  let manualClose = false;
  let timedOut = false;
  let reconnectTimer: number | null = null;
  let lifetimeTimer: number | null = null;
  let reconnectDelay = TIME_RECONNECT_INITIAL_MS;
  let reconnectAttempts = 0;
  let connected = false;

  const setStatus = (state: boolean, reason: string) => {
    connected = state;
    handlers.onStatus?.({ connected: state, reason });
  };

  const clearTimers = () => {
    if (reconnectTimer !== null) {
      window.clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
    if (lifetimeTimer !== null) {
      window.clearTimeout(lifetimeTimer);
      lifetimeTimer = null;
    }
  };

  const scheduleReconnect = () => {
    if (manualClose || timedOut) return;
    if (reconnectTimer !== null) return;
    if (reconnectAttempts >= TIME_MAX_RECONNECT_ATTEMPTS) {
      setStatus(false, "max_reconnect_attempts");
      return;
    }
    const delay = reconnectDelay;
    reconnectAttempts += 1;
    reconnectDelay = Math.min(reconnectDelay * 2, TIME_RECONNECT_MAX_MS);
    reconnectTimer = window.setTimeout(() => {
      reconnectTimer = null;
      if (!manualClose && !timedOut) {
        openSocket();
      }
    }, delay);
  };

  const openSocket = () => {
    if (manualClose || timedOut) return;
    let url: URL;
    try {
      const wsBase = getWsBaseByIndex(apiIndex);
      url = new URL(`${wsBase}/api/ws`);
      url.searchParams.set("subscribe", scope);
      const jwt = getJwtToken();
      if (
        jwt &&
        typeof window !== "undefined" &&
        url.host !== window.location.host
      ) {
        url.searchParams.set("token", jwt);
      }
    } catch {
      setStatus(false, "invalid_ws_url");
      return;
    }

    const socket = new WebSocket(url.toString());
    ws = socket;

    socket.addEventListener("open", () => {
      if (ws !== socket || manualClose || timedOut) {
        try {
          socket.close();
        } catch {
          // ignore
        }
        return;
      }
      reconnectDelay = TIME_RECONNECT_INITIAL_MS;
      reconnectAttempts = 0;
      try {
        socket.send(
          JSON.stringify({
            type: "subscribe",
            scope,
            ids: Array.isArray(serverIds) ? serverIds : [],
          })
        );
      } catch {
        // ignore
      }
      setStatus(true, "connected");

      if (maxDurationMs > 0) {
        if (lifetimeTimer !== null) window.clearTimeout(lifetimeTimer);
        lifetimeTimer = window.setTimeout(() => {
          if (ws !== socket) return;
          timedOut = true;
          manualClose = true;
          try {
            socket.close(1000, "connection lifetime exceeded");
          } catch {
            // ignore
          }
          setStatus(false, "timeout");
          handlers.onTimeout?.({ durationMs: maxDurationMs });
        }, maxDurationMs);
      }
    });

    socket.addEventListener("message", (event) => {
      if (ws !== socket) return;
      try {
        const msg =
          typeof event.data === "string"
            ? (JSON.parse(event.data) as CfsmWsMessage)
            : null;
        if (msg) {
          handlers.onMessage?.(msg);
        }
      } catch {
        // ignore malformed frames
      }
    });

    socket.addEventListener("close", (event) => {
      if (ws !== socket) return;
      ws = null;
      if (lifetimeTimer !== null) {
        window.clearTimeout(lifetimeTimer);
        lifetimeTimer = null;
      }
      setStatus(false, event.reason || "disconnected");
      scheduleReconnect();
    });

    socket.addEventListener("error", () => {
      if (ws !== socket) return;
      try {
        socket.close();
      } catch {
        // ignore
      }
    });
  };

  return {
    connect() {
      manualClose = false;
      timedOut = false;
      clearTimers();
      if (ws) {
        try {
          ws.close();
        } catch {
          // ignore
        }
        ws = null;
      }
      openSocket();
    },
    close() {
      manualClose = true;
      clearTimers();
      if (ws) {
        const current = ws;
        ws = null;
        try {
          current.close(1000, "manual close");
        } catch {
          // ignore
        }
      }
      setStatus(false, "closed");
    },
    isConnected() {
      return connected;
    },
  };
}

export function getConfiguredApiBaseCount(): number {
  return getApiBases().length;
}

export { hasMultipleApiBases };
