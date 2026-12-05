import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  fetchAllHistory,
  fetchServerDetail,
  fetchServersAll,
} from "@/services/api";
import {
  mapCfsmHistoryToLoadAndPing,
  mapCfsmServerToLiveStatus,
  mapCfsmServerToNodeData,
  mergeCfsmSampleIntoStatus,
} from "@/services/cfsmMapper";
import type { CfsmStats, CfsmSysConfig } from "@/types/cfsm";
import type {
  LoadHistoryResponse,
  NodeData,
  PingHistoryResponse,
} from "@/types/node";
import type { RpcNodeStatus, RpcNodeStatusMap } from "@/types/rpc";
import { useAppConfig } from "@/config/hooks";

export interface DetailHistoryResult {
  loadHistory: LoadHistoryResponse;
  pingHistory: PingHistoryResponse;
  hasDiskIo: boolean;
}

export interface NodeDataContextType {
  nodes: NodeData[];
  cfsmStats: CfsmStats | null;
  cfsmSysConfig: CfsmSysConfig;
  perSiteIds: Map<number, string[]>;
  initialLiveData: RpcNodeStatusMap;
  loading: boolean;
  error: string | null;
  hasLoadedHome: boolean;
  loadHomeServers: (forceRefresh?: boolean) => Promise<void>;
  refreshNodes: () => Promise<void>;
  loadDetailServer: (
    id: string,
    apiIndex?: number
  ) => Promise<{ node: NodeData; status: RpcNodeStatus } | null>;
  loadDetailHistory: (
    id: string,
    hours?: number,
    apiIndex?: number,
    nodeOverride?: NodeData | null
  ) => Promise<DetailHistoryResult>;
  getNodesByGroup: (group: string) => NodeData[];
  getGroups: () => string[];
}

const NodeDataContext = createContext<NodeDataContextType | null>(null);

// eslint-disable-next-line react-refresh/only-export-components
export const useNodeData = () => {
  const ctx = useContext(NodeDataContext);
  if (!ctx) {
    throw new Error("useNodeData must be used within NodeDataProvider");
  }
  return ctx;
};

export const NodeDataProvider = ({ children }: { children: ReactNode }) => {
  const { siteConfig } = useAppConfig();
  const [nodes, setNodes] = useState<NodeData[]>([]);
  const [cfsmStats, setCfsmStats] = useState<CfsmStats | null>(null);
  const [cfsmSysConfig, setCfsmSysConfig] = useState<CfsmSysConfig>({
    show_price: true,
    show_expire: true,
    show_tf: true,
    show_three_net_details: true,
  });
  const [perSiteIds, setPerSiteIds] = useState<Map<number, string[]>>(
    () => new Map()
  );
  const [initialLiveData, setInitialLiveData] = useState<RpcNodeStatusMap>({});
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [hasLoadedHome, setHasLoadedHome] = useState<boolean>(false);

  const hasLoadedRef = useRef(false);
  const homePromiseRef = useRef<Promise<void> | null>(null);
  const nodesRef = useRef<NodeData[]>([]);
  nodesRef.current = nodes;

  const loadHomeServers = useCallback(async (forceRefresh = false) => {
    if (!forceRefresh && hasLoadedRef.current) return;
    if (homePromiseRef.current) return homePromiseRef.current;

    const run = async () => {
      if (!hasLoadedRef.current) {
        setLoading(true);
      }
      setError(null);
      try {
        const res = await fetchServersAll();
        if (res.error && res.servers.length === 0) {
          setError(res.error);
          return;
        }

        const mappedNodes = res.servers
          .map((srv) => mapCfsmServerToNodeData(srv, srv.apiIndex ?? 0))
          .filter((n) => !n.hidden || siteConfig?.authorization);

        const liveMap: RpcNodeStatusMap = {};
        for (const srv of res.servers) {
          liveMap[String(srv.id)] = mapCfsmServerToLiveStatus(srv);
        }

        // Apply latestReportUpdates buffered on server
        for (const update of res.latestReportUpdates) {
          const sid = String(update.serverId);
          const rawNode = res.servers.find((s) => String(s.id) === sid);
          let current = liveMap[sid];
          for (const sample of update.samples) {
            current = mergeCfsmSampleIntoStatus(
              current,
              sid,
              sample,
              rawNode?.boot_time
            );
          }
          if (current) liveMap[sid] = current;
        }

        setNodes(mappedNodes);
        setCfsmStats(res.stats);
        setCfsmSysConfig(res.sysConfig);
        setPerSiteIds(res.perSiteIds);
        setInitialLiveData((prev) => ({ ...prev, ...liveMap }));
        hasLoadedRef.current = true;
        setHasLoadedHome(true);
      } catch (err) {
        setError((err as Error)?.message || "Failed to load servers");
      } finally {
        setLoading(false);
      }
    };

    const p = run().finally(() => {
      if (homePromiseRef.current === p) {
        homePromiseRef.current = null;
      }
    });
    homePromiseRef.current = p;
    return p;
  }, [siteConfig?.authorization]);

  const refreshNodes = useCallback(async () => {
    await loadHomeServers(true);
  }, [loadHomeServers]);

  const loadDetailServer = useCallback(
    async (
      id: string,
      apiIndex = 0
    ): Promise<{ node: NodeData; status: RpcNodeStatus } | null> => {
      const raw = await fetchServerDetail(id, apiIndex);
      if (!raw) return null;
      const mappedNode = mapCfsmServerToNodeData(raw, apiIndex);
      let status = mapCfsmServerToLiveStatus(raw);

      if (Array.isArray(raw.latestReportUpdates)) {
        for (const update of raw.latestReportUpdates) {
          if (String(update?.serverId) !== mappedNode.uuid || !Array.isArray(update.samples)) {
            continue;
          }
          for (const sample of update.samples) {
            status = mergeCfsmSampleIntoStatus(
              status,
              mappedNode.uuid,
              sample,
              raw.boot_time
            );
          }
        }
      }

      setNodes((prev) => {
        const idx = prev.findIndex(
          (n) =>
            n.uuid === mappedNode.uuid &&
            (n.apiIndex ?? 0) === (mappedNode.apiIndex ?? 0)
        );
        if (idx === -1) return [...prev, mappedNode];
        const existing = prev[idx];
        // /api/server does not include latency windows; preserve cached home windows
        const nextNode: NodeData = {
          ...mappedNode,
          pingWindow:
            mappedNode.pingWindow && mappedNode.pingWindow.length > 0
              ? mappedNode.pingWindow
              : existing.pingWindow,
          lossWindow:
            mappedNode.lossWindow && mappedNode.lossWindow.length > 0
              ? mappedNode.lossWindow
              : existing.lossWindow,
        };
        const next = [...prev];
        next[idx] = nextNode;
        return next;
      });
      setInitialLiveData((prev) => ({
        ...prev,
        [mappedNode.uuid]: status,
      }));
      if (raw.sysConfig) {
        setCfsmSysConfig((prev) => ({ ...prev, ...raw.sysConfig }));
      }
      return { node: mappedNode, status };
    },
    []
  );

  const loadDetailHistory = useCallback(
    async (
      id: string,
      hours = 0.167,
      apiIndex = 0,
      nodeOverride?: NodeData | null
    ): Promise<DetailHistoryResult> => {
      const rows = await fetchAllHistory(id, hours, apiIndex);
      const targetNode =
        nodeOverride || nodesRef.current.find((n) => n.uuid === id);
      return mapCfsmHistoryToLoadAndPing(id, rows, siteConfig, targetNode);
    },
    [siteConfig]
  );

  const getNodesByGroup = useCallback(
    (group: string) => {
      return nodes.filter((node) =>
        node.group
          ?.split(/[;,]/)
          .map((g) => g.trim())
          .includes(group)
      );
    },
    [nodes]
  );

  const getGroups = useCallback(() => {
    const groupsSet = new Set<string>();
    nodes.forEach((node) => {
      if (node.group) {
        node.group.split(/[;,]/).forEach((g) => {
          const trimmed = g.trim();
          if (trimmed) groupsSet.add(trimmed);
        });
      }
    });
    return Array.from(groupsSet);
  }, [nodes]);

  return (
    <NodeDataContext.Provider
      value={{
        nodes,
        cfsmStats,
        cfsmSysConfig,
        perSiteIds,
        initialLiveData,
        loading,
        error,
        hasLoadedHome,
        loadHomeServers,
        refreshNodes,
        loadDetailServer,
        loadDetailHistory,
        getNodesByGroup,
        getGroups,
      }}>
      {children}
    </NodeDataContext.Provider>
  );
};
