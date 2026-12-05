import { useMemo, useState } from "react";
import {
  formatPrice,
  isTrafficLimitInfinite,
  parseDelimitedTags,
  resolveRegionCode,
} from "@/utils";
import type { NodeData } from "@/types/node";
import type { RpcNodeStatus } from "@/types/rpc";
import { useNodeData } from "@/contexts/NodeDataContext";
import { useLiveData } from "@/contexts/LiveDataContext";
import type { NodeDataContextType } from "@/contexts/NodeDataContext";
import type { LiveDataContextType } from "@/contexts/LiveDataContext";
import { useLocale, useAppConfig } from "@/config/hooks";

type SortKey = "trafficUp" | "trafficDown" | "speedUp" | "speedDown" | null;
type SortOrder = "asc" | "desc";

export const ALL_GROUP = "__all__";
export const ALL_REGION = "__all__";

export interface RegionCountItem {
  code: string;
  sampleFlag: string;
  count: number;
}

export const useNodeListCommons = () => {
  const {
    nodes: staticNodes,
    cfsmStats,
    initialLiveData,
    loading,
    getGroups,
  } = useNodeData() as NodeDataContextType;
  const { liveData } = useLiveData() as LiveDataContextType;
  const { isOfflineNodesBehind, defaultSelectedGroup } = useAppConfig();
  const [selectedGroup, setSelectedGroup] = useState(
    defaultSelectedGroup || ALL_GROUP
  );
  const [selectedRegion, setSelectedRegion] = useState(ALL_REGION);
  const [sortKey, setSortKey] = useState<SortKey>(null);
  const [sortOrder, setSortOrder] = useState<SortOrder>("desc");

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortKey(key);
      setSortOrder("desc");
    }
  };

  const liveDataReady = liveData !== null;

  const combinedNodes = useMemo(() => {
    if (!staticNodes) return [];
    return staticNodes.map((node: NodeData) => {
      const stats = liveData ? liveData[node.uuid] : undefined;
      return {
        ...node,
        stats: stats,
        _liveDataReady: liveDataReady,
      };
    });
  }, [staticNodes, liveData, liveDataReady]);

  const groups = useMemo(
    () => [ALL_GROUP, ...getGroups()],
    [getGroups]
  );

  const regionCounts = useMemo<RegionCountItem[]>(() => {
    const counts = new Map<string, RegionCountItem>();
    for (const node of combinedNodes) {
      if (
        selectedGroup !== ALL_GROUP &&
        !parseDelimitedTags(node.group).includes(selectedGroup)
      ) {
        continue;
      }
      const code = resolveRegionCode(node.region || "");
      const existing = counts.get(code);
      if (existing) {
        existing.count += 1;
      } else {
        counts.set(code, {
          code,
          sampleFlag: node.region || code,
          count: 1,
        });
      }
    }
    return Array.from(counts.values());
  }, [combinedNodes, selectedGroup]);

  const filteredNodes = useMemo(() => {
    const nodes = combinedNodes.filter((node: NodeData & { stats?: any }) => {
      if (
        selectedGroup !== ALL_GROUP &&
        !parseDelimitedTags(node.group).includes(selectedGroup)
      ) {
        return false;
      }
      if (
        selectedRegion !== ALL_REGION &&
        resolveRegionCode(node.region || "") !== selectedRegion
      ) {
        return false;
      }
      return true;
    });

    if (isOfflineNodesBehind || sortKey) {
      nodes.sort((a, b) => {
        if (isOfflineNodesBehind) {
          const aOnline = a.stats?.online || false;
          const bOnline = b.stats?.online || false;
          if (aOnline !== bOnline) {
            return aOnline ? -1 : 1;
          }
        }

        if (sortKey) {
          const sortMap: { [key in SortKey & string]: keyof RpcNodeStatus } = {
            trafficUp: "net_total_up",
            trafficDown: "net_total_down",
            speedUp: "net_out",
            speedDown: "net_in",
          };
          const statsKey = sortMap[sortKey];

          const aValue = Number(a.stats?.[statsKey] || 0);
          const bValue = Number(b.stats?.[statsKey] || 0);

          if (sortOrder === "asc") {
            return aValue - bValue;
          } else {
            return bValue - aValue;
          }
        }

        return 0;
      });
    }

    return nodes;
  }, [
    combinedNodes,
    selectedGroup,
    selectedRegion,
    sortKey,
    sortOrder,
    isOfflineNodesBehind,
  ]);

  const stats = useMemo(() => {
    const isUnfiltered =
      selectedGroup === ALL_GROUP && selectedRegion === ALL_REGION;
    const useServerStatsSnapshot =
      isUnfiltered && cfsmStats && (!liveData || liveData === initialLiveData);

    return {
      onlineCount: useServerStatsSnapshot
        ? cfsmStats.online
        : filteredNodes.filter((n) => n.stats?.online).length,
      totalCount:
        isUnfiltered && cfsmStats ? cfsmStats.total : filteredNodes.length,
      uniqueRegions: new Set(filteredNodes.map((n) => n.region)).size,
      totalTrafficUp: filteredNodes.reduce(
        (acc, node) => acc + (node.stats?.net_total_up || 0),
        0
      ),
      totalTrafficDown: filteredNodes.reduce(
        (acc, node) => acc + (node.stats?.net_total_down || 0),
        0
      ),
      currentSpeedUp: filteredNodes.reduce(
        (acc, node) => acc + (node.stats?.net_out || 0),
        0
      ),
      currentSpeedDown: filteredNodes.reduce(
        (acc, node) => acc + (node.stats?.net_in || 0),
        0
      ),
    };
  }, [filteredNodes, selectedGroup, selectedRegion, cfsmStats, liveData, initialLiveData]);

  return {
    loading,
    groups,
    filteredNodes,
    regionCounts,
    stats,
    selectedGroup,
    setSelectedGroup,
    selectedRegion,
    setSelectedRegion,
    handleSort,
    sortKey,
    sortOrder,
  };
};

export const useNodeCommons = (node: NodeData & { stats?: any; _liveDataReady?: boolean }) => {
  const { stats, _liveDataReady } = node;
  const { t, i18n } = useLocale();
  const { cfsmSysConfig } = useNodeData();
  const showPrice = cfsmSysConfig?.show_price !== false;
  const showExpire = cfsmSysConfig?.show_expire !== false;
  const showTraffic = cfsmSysConfig?.show_tf !== false;
  const showThreeNetDetails = cfsmSysConfig?.show_three_net_details === true;
  const isOnline = stats ? stats.online : false;
  const trafficLimitInfinite = isTrafficLimitInfinite(node.traffic_limit);
  const trafficLimitEnabled = Boolean(node.traffic_limit);
  // 离线确认：liveData 已到达且节点不在线（包括 stats 为 undefined 的从未上线节点）
  const isConfirmedOffline = _liveDataReady ? !isOnline : false;
  const price = showPrice
    ? formatPrice(node.price, node.currency, node.billing_cycle, t)
    : "";

  const cpuUsage = stats && isOnline ? stats.cpu : 0;
  const memUsage =
    stats && isOnline && node.mem_total > 0
      ? (stats.ram / node.mem_total) * 100
      : 0;
  const swapUsage =
    stats && isOnline && node.swap_total > 0
      ? (stats.swap / node.swap_total) * 100
      : 0;
  const diskUsage =
    stats && isOnline && node.disk_total > 0
      ? (stats.disk / node.disk_total) * 100
      : 0;

  const load =
    stats && isOnline
      ? `${stats.load.toFixed(2)} | ${stats.load5.toFixed(
          2
        )} | ${stats.load15.toFixed(2)}`
      : t("node.notAvailable");

  const daysLeft =
    node.expired_at && new Date(node.expired_at).getTime() > 0
      ? Math.ceil(
          (new Date(node.expired_at).getTime() - new Date().getTime()) /
            (1000 * 60 * 60 * 24)
        )
      : null;

  let daysLeftTag = null;
  if (daysLeft !== null) {
    const daysLeftText = t("node.daysLeft", { daysLeft: daysLeft });
    if (daysLeft < 0) {
      daysLeftTag = `${t("node.expired")}<red>`;
    } else if (daysLeft <= 7) {
      daysLeftTag = `${daysLeftText}<red>`;
    } else if (daysLeft <= 15) {
      daysLeftTag = `${daysLeftText}<orange>`;
    } else if (daysLeft < 36500) {
      daysLeftTag = `${daysLeftText}<green>`;
    } else {
      daysLeftTag = `${t("node.longTerm")}<green>`;
    }
  }

  const expired_at =
    daysLeft !== null && daysLeft > 36500
      ? t("node.longTerm")
      : node.expired_at && new Date(node.expired_at).getTime() > 0
      ? new Date(node.expired_at).toLocaleDateString(undefined, {
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        })
      : t("node.notSet");

  const publicRemarkTagList = parseDelimitedTags(node.public_remark);

  const priceTagIndex = price ? publicRemarkTagList.length : -1;

  const customTagList = [
    ...publicRemarkTagList,
    ...(typeof node.tags === "string" ? parseDelimitedTags(node.tags) : []),
  ];

  const isZh = (i18n.language || "").toLowerCase().startsWith("zh");
  const daysLeftBadgeText =
    daysLeft === null
      ? null
      : daysLeft < 0
      ? t("node.expired")
      : daysLeft < 36500
      ? t("node.daysLeft", { daysLeft })
      : t("node.longTerm");

  const daysLeftShortText =
    daysLeft === null
      ? null
      : daysLeft < 0
      ? t("node.expired")
      : daysLeft < 36500
      ? isZh
        ? `${daysLeft}天`
        : `${daysLeft}d`
      : t("node.longTerm");

  const tagList = [
    ...publicRemarkTagList,
    ...(price ? [price] : []),
    ...(showExpire && daysLeftTag ? [daysLeftTag] : []),
    ...(typeof node.tags === "string" ? parseDelimitedTags(node.tags) : []),
  ];

  // 计算流量使用百分比
  const trafficPercentage = useMemo(() => {
    if (!node.traffic_limit || trafficLimitInfinite || !stats || !isOnline)
      return 0;

    // 根据流量限制类型确定使用的流量值
    let usedTraffic = 0;
    switch (node.traffic_limit_type) {
      case "up":
        usedTraffic = stats.net_total_up;
        break;
      case "down":
        usedTraffic = stats.net_total_down;
        break;
      case "sum":
        usedTraffic = stats.net_total_up + stats.net_total_down;
        break;
      case "min":
        usedTraffic = Math.min(stats.net_total_up, stats.net_total_down);
        break;
      default: // max 或者未设置
        usedTraffic = Math.max(stats.net_total_up, stats.net_total_down);
        break;
    }

    return (usedTraffic / node.traffic_limit) * 100;
  }, [
    node.traffic_limit,
    node.traffic_limit_type,
    stats,
    isOnline,
    trafficLimitInfinite,
  ]);

  return {
    stats,
    isOnline,
    isConfirmedOffline,
    tagList,
    customTagList,
    priceTagIndex,
    cpuUsage,
    memUsage,
    swapUsage,
    diskUsage,
    load,
    price,
    daysLeft,
    daysLeftBadgeText,
    daysLeftShortText,
    expired_at,
    trafficPercentage,
    trafficLimitEnabled,
    trafficLimitInfinite,
    showPrice,
    showExpire,
    showTraffic,
    showThreeNetDetails,
  };
};
