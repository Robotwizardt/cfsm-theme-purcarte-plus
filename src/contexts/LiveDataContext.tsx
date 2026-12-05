import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useLocation } from "react-router-dom";
import {
  createLiveSocket,
  type LiveSocketController,
} from "@/services/api";
import { mergeCfsmSampleIntoStatus } from "@/services/cfsmMapper";
import type { CfsmBatchSample, CfsmWsMessage } from "@/types/cfsm";
import type { RpcNodeStatusMap } from "@/types/rpc";
import { useNodeData } from "./NodeDataContext";
import { useAppConfig } from "@/config/hooks";
import { WsTimeoutModal } from "@/components/auth/WsTimeoutModal";

export interface LiveSampleEvent {
  serverId: string;
  sample: CfsmBatchSample;
}

export interface LiveDataContextType {
  liveData: RpcNodeStatusMap | null;
  wsConnected: boolean;
  subscribeDetailRestored: (cb: (serverId: string, apiIndex: number) => void) => () => void;
  subscribeLiveSamples: (cb: (events: LiveSampleEvent[]) => void) => () => void;
}

const LiveDataContext = createContext<LiveDataContextType | null>(null);

// eslint-disable-next-line react-refresh/only-export-components
export const useLiveData = () => {
  const ctx = useContext(LiveDataContext);
  if (!ctx) {
    throw new Error("useLiveData must be used within LiveDataProvider");
  }
  return ctx;
};

const THROTTLE_RENDER_MS = 1000;

export const LiveDataProvider = ({
  children,
  enableWebSocket = true,
}: {
  children: ReactNode;
  enableWebSocket?: boolean;
}) => {
  const location = useLocation();
  const { siteStatus, siteConfig } = useAppConfig();
  const {
    nodes,
    perSiteIds,
    initialLiveData,
    hasLoadedHome,
    loadHomeServers,
    loadDetailServer,
  } = useNodeData();

  const [liveData, setLiveData] = useState<RpcNodeStatusMap | null>(null);
  const [wsConnected, setWsConnected] = useState(false);
  const [wsTimedOut, setWsTimedOut] = useState(false);
  const [wsUserPaused, setWsUserPaused] = useState(false);
  const [reconnectSeq, setReconnectSeq] = useState(0);

  const liveDataRef = useRef<RpcNodeStatusMap>({});
  const pendingStatusRef = useRef<RpcNodeStatusMap>({});
  const pendingSamplesRef = useRef<LiveSampleEvent[]>([]);
  const flushTimerRef = useRef<number | null>(null);
  const socketsRef = useRef<LiveSocketController[]>([]);
  const detailRestoreListenersRef = useRef(
    new Set<(serverId: string, apiIndex: number) => void>()
  );
  const sampleListenersRef = useRef(
    new Set<(events: LiveSampleEvent[]) => void>()
  );
  const nodesRef = useRef(nodes);
  nodesRef.current = nodes;

  const routeInfo = useMemo(() => {
    const match = location.pathname.match(/^\/server\/([^/]+)/);
    if (match) {
      const serverId = decodeURIComponent(match[1]);
      const params = new URLSearchParams(location.search);
      const apiIdxParam = params.get("apiIndex");
      const matchedNode = nodesRef.current.find((n) => n.uuid === serverId);
      const apiIndex =
        apiIdxParam !== null && !Number.isNaN(Number(apiIdxParam))
          ? Number(apiIdxParam)
          : matchedNode?.apiIndex ?? 0;
      return { mode: "detail" as const, serverId, apiIndex };
    }
    return { mode: "home" as const, serverId: "", apiIndex: 0 };
  }, [location.pathname, location.search]);

  // Seed REST initial metrics into liveDataRef
  useEffect(() => {
    if (Object.keys(initialLiveData).length === 0) return;
    const merged: RpcNodeStatusMap = { ...liveDataRef.current };
    for (const [id, status] of Object.entries(initialLiveData)) {
      const existing = merged[id];
      if (!existing || status.last_updated_ms >= existing.last_updated_ms) {
        merged[id] = status;
      }
    }
    liveDataRef.current = merged;
    setLiveData(merged);
  }, [initialLiveData]);

  // Trigger initial Home /api/servers ONCE when entering Home
  useEffect(() => {
    if (siteStatus === "private-unauthenticated") return;
    if (routeInfo.mode === "home" && !hasLoadedHome) {
      loadHomeServers(false);
    }
  }, [routeInfo.mode, hasLoadedHome, loadHomeServers, siteStatus]);

  const flushPending = useCallback(() => {
    flushTimerRef.current = null;
    const pendingMap = pendingStatusRef.current;
    const pendingEvents = pendingSamplesRef.current;
    const hasStatusUpdates = Object.keys(pendingMap).length > 0;

    if (hasStatusUpdates) {
      pendingStatusRef.current = {};
      const next = { ...liveDataRef.current, ...pendingMap };
      liveDataRef.current = next;
      setLiveData(next);
    }

    if (pendingEvents.length > 0) {
      pendingSamplesRef.current = [];
      sampleListenersRef.current.forEach((cb) => cb(pendingEvents));
    }
  }, []);

  const scheduleThrottledFlush = useCallback(() => {
    if (flushTimerRef.current !== null) return;
    flushTimerRef.current = window.setTimeout(flushPending, THROTTLE_RENDER_MS);
  }, [flushPending]);

  const handleWsMessage = useCallback(
    (msg: CfsmWsMessage) => {
      if (msg.type !== "batchUpdate" || !Array.isArray(msg.updates)) return;

      for (const update of msg.updates) {
        if (!update?.serverId || !Array.isArray(update.samples)) continue;
        const sid = String(update.serverId);
        const nodeMeta = nodesRef.current.find((n) => n.uuid === sid);
        const bootTime = nodeMeta?.cfsmRaw?.boot_time;

        let latestStatus =
          pendingStatusRef.current[sid] || liveDataRef.current[sid];

        for (const sample of update.samples) {
          latestStatus = mergeCfsmSampleIntoStatus(
            latestStatus,
            sid,
            sample,
            bootTime
          );
          pendingSamplesRef.current.push({ serverId: sid, sample });
        }

        if (latestStatus) {
          pendingStatusRef.current[sid] = latestStatus;
        }
      }

      scheduleThrottledFlush();
    },
    [scheduleThrottledFlush]
  );

  const closeAllSockets = useCallback(() => {
    socketsRef.current.forEach((s) => s.close());
    socketsRef.current = [];
    setWsConnected(false);
    if (flushTimerRef.current !== null) {
      window.clearTimeout(flushTimerRef.current);
      flushTimerRef.current = null;
    }
  }, []);

  // Manage route-scoped WebSocket connections
  useEffect(() => {
    if (
      !enableWebSocket ||
      siteStatus === "private-unauthenticated" ||
      wsUserPaused ||
      wsTimedOut
    ) {
      closeAllSockets();
      return;
    }

    if (
      typeof document !== "undefined" &&
      document.visibilityState === "hidden"
    ) {
      closeAllSockets();
      return;
    }

    const timeoutMinutes = siteConfig?.frontend_ws_timeout_minutes ?? 0;
    const controllers: LiveSocketController[] = [];

    if (routeInfo.mode === "detail") {
      const ctrl = createLiveSocket(
        routeInfo.serverId,
        [routeInfo.serverId],
        {
          timeoutMinutes,
          onMessage: handleWsMessage,
          onStatus: ({ connected }) => {
            setWsConnected(connected);
          },
          onTimeout: () => {
            setWsTimedOut(true);
            setWsConnected(false);
          },
        },
        routeInfo.apiIndex
      );
      controllers.push(ctrl);
    } else {
      if (!hasLoadedHome) return;
      const entries = Array.from(perSiteIds.entries());
      if (entries.length === 0) return;

      for (const [apiIndex, ids] of entries) {
        if (!ids || ids.length === 0) continue;
        const ctrl = createLiveSocket(
          "all",
          ids,
          {
            timeoutMinutes,
            onMessage: handleWsMessage,
            onStatus: ({ connected }) => {
              setWsConnected((prev) => connected || prev);
            },
            onTimeout: () => {
              setWsTimedOut(true);
              setWsConnected(false);
            },
          },
          apiIndex
        );
        controllers.push(ctrl);
      }
    }

    socketsRef.current = controllers;
    controllers.forEach((c) => c.connect());

    return () => {
      controllers.forEach((c) => c.close());
      if (socketsRef.current === controllers) {
        socketsRef.current = [];
      }
      if (flushTimerRef.current !== null) {
        window.clearTimeout(flushTimerRef.current);
        flushTimerRef.current = null;
      }
    };
  }, [
    enableWebSocket,
    siteStatus,
    wsUserPaused,
    wsTimedOut,
    routeInfo.mode,
    routeInfo.serverId,
    routeInfo.apiIndex,
    hasLoadedHome,
    perSiteIds,
    siteConfig?.frontend_ws_timeout_minutes,
    reconnectSeq,
    handleWsMessage,
    closeAllSockets,
  ]);

  // Page visibility: close WS on hidden, refresh REST once + reconnect on visible
  useEffect(() => {
    const handleVisibilityChange = async () => {
      if (document.visibilityState === "hidden") {
        closeAllSockets();
        return;
      }
      if (
        document.visibilityState === "visible" &&
        siteStatus !== "private-unauthenticated"
      ) {
        if (routeInfo.mode === "detail") {
          await loadDetailServer(routeInfo.serverId, routeInfo.apiIndex);
          detailRestoreListenersRef.current.forEach((cb) =>
            cb(routeInfo.serverId, routeInfo.apiIndex)
          );
        } else {
          await loadHomeServers(true);
        }
        if (!wsUserPaused && !wsTimedOut) {
          setReconnectSeq((n) => n + 1);
        }
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [
    closeAllSockets,
    loadDetailServer,
    loadHomeServers,
    routeInfo.mode,
    routeInfo.serverId,
    routeInfo.apiIndex,
    siteStatus,
    wsUserPaused,
    wsTimedOut,
  ]);

  const subscribeDetailRestored = useCallback(
    (cb: (serverId: string, apiIndex: number) => void) => {
      detailRestoreListenersRef.current.add(cb);
      return () => {
        detailRestoreListenersRef.current.delete(cb);
      };
    },
    []
  );

  const subscribeLiveSamples = useCallback(
    (cb: (events: LiveSampleEvent[]) => void) => {
      sampleListenersRef.current.add(cb);
      return () => {
        sampleListenersRef.current.delete(cb);
      };
    },
    []
  );

  return (
    <LiveDataContext.Provider
      value={{
        liveData,
        wsConnected,
        subscribeDetailRestored,
        subscribeLiveSamples,
      }}>
      {children}
      <WsTimeoutModal
        open={wsTimedOut}
        minutes={siteConfig?.frontend_ws_timeout_minutes ?? 0}
        onContinue={() => {
          setWsTimedOut(false);
          setWsUserPaused(false);
          setReconnectSeq((n) => n + 1);
        }}
        onPause={() => {
          setWsTimedOut(false);
          setWsUserPaused(true);
        }}
      />
    </LiveDataContext.Provider>
  );
};
