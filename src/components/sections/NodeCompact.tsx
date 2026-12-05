import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatBytes, formatUptime, formatLastSeen, getOSImage } from "@/utils";
import type { NodeData } from "@/types/node";
import { Link } from "react-router-dom";
import {
  CpuIcon,
  MemoryStickIcon,
  HardDriveIcon,
  ZapIcon,
  ArrowUpDownIcon,
  GaugeIcon,
  Info,
} from "lucide-react";
import Flag from "./Flag";
import { Tag } from "../ui/tag";
import { useNodeCommons } from "@/hooks/useNodeCommons";
import { useLocale } from "@/config/hooks";
import { NodeDisplayContainer } from "./NodeDisplay";
import { MiniPingStrip } from "./MiniPingStrip";
import { useAppConfig } from "@/config";
import { useState } from "react";
import { useRowHeightAlignment } from "@/hooks/useRowHeightAlignment";
import { FinancePriceTag } from "@/components/enhanced/FinancePriceTag";

interface NodeCompactContainerProps {
  nodes: NodeData[];
}

export const NodeCompactContainer = ({ nodes }: NodeCompactContainerProps) => {
  useRowHeightAlignment({
    containerSelector: '[data-view-type="compact"]',
    cardSelector: '[data-card-type="compact"]',
    tagsSelector: '[data-section="tags"]',
    enabled: true,
  });

  return (
    <NodeDisplayContainer nodes={nodes} viewType="compact">
      {(node, onShowDetails) => (
        <NodeCompact
          key={`${node.apiIndex ?? 0}:${node.uuid}`}
          node={node}
          onShowDetails={onShowDetails}
        />
      )}
    </NodeDisplayContainer>
  );
};

interface NodeCompactProps {
  node: NodeData;
  onShowDetails: () => void;
}

export const NodeCompact = ({ node, onShowDetails }: NodeCompactProps) => {
  const [priceTagElement, setPriceTagElement] = useState<HTMLElement | null>(null);
  const {
    stats,
    isOnline,
    isConfirmedOffline,
    tagList,
    priceTagIndex,
    cpuUsage,
    memUsage,
    diskUsage,
    load,
    expired_at,
    showExpire,
    showTraffic,
  } = useNodeCommons(node);
  const { t } = useLocale();
  const { compactExpiredAtDisplay, compactUptimeDisplay, enableFinanceWidget } = useAppConfig();
  const detailPath = `/server/${encodeURIComponent(node.uuid)}${
    node.apiIndex ? `?apiIndex=${node.apiIndex}` : ""
  }`;
  const enhancedTagList = [
    ...(node.ip_v4 === "1" ? ["IPv4"] : []),
    ...(node.ip_v6 === "1" ? ["IPv6"] : []),
    ...tagList,
  ];
  const adjustedPriceTagIndex =
    priceTagIndex >= 0
      ? priceTagIndex +
        (node.ip_v4 === "1" ? 1 : 0) +
        (node.ip_v6 === "1" ? 1 : 0)
      : -1;

  return (
    <Card
      data-card-type="compact"
      className={`flex flex-col mx-auto w-full max-w-sm ${
        isConfirmedOffline
          ? "striped-bg-red-translucent-diagonal ring-2 ring-red-500/50"
          : ""
      }`}>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1">
        <Link
          to={detailPath}
          className="text-inherit transition-opacity duration-200 hover:opacity-80">
          <div className="flex items-center gap-2 min-w-0">
            <Flag flag={node.region} size={"4"} apiIndex={node.apiIndex}></Flag>
            <img
              src={getOSImage(node.os, node.apiIndex)}
              alt={node.os}
              className="size-4 object-contain flex-shrink-0"
              loading="lazy"
            />
            <CardTitle className="text-sm font-bold truncate md:whitespace-normal md:break-words">{node.name}</CardTitle>
          </div>
        </Link>
        <button onClick={onShowDetails} className="flex-shrink-0">
          <Info className="size-4" />
        </button>
      </CardHeader>
      <CardContent className="flex-grow space-y-1 text-xs flex-shrink-0">
        <div className="flex flex-wrap gap-1" data-section="tags">
          <Tag
            tags={enhancedTagList}
            getTagInteraction={({ index }) =>
              enableFinanceWidget && index === adjustedPriceTagIndex
                ? { ref: setPriceTagElement, className: "cursor-pointer" }
                : undefined
            }
          />
          <FinancePriceTag node={node} triggerElement={priceTagElement} />
        </div>
        <div className="border-t border-(--gray-a4) my-1"></div>
        <div className="flex items-center justify-between tabular-nums">
          <div className="flex items-center gap-1">
            <CpuIcon className="size-4 text-blue-600" />
            <span>{cpuUsage.toFixed(0)}%</span>
          </div>
          <div className="flex items-center gap-1">
            <MemoryStickIcon className="size-4 text-green-600" />
            <span>{memUsage.toFixed(0)}%</span>
          </div>
          <div className="flex items-center gap-1">
            <HardDriveIcon className="size-4 text-red-600" />
            <span>{diskUsage.toFixed(0)}%</span>
          </div>
          <div className="flex items-center gap-1">
            <ZapIcon className="size-4 text-yellow-600" />
            <span>{load}</span>
          </div>
        </div>
        <div className="flex grid grid-cols-2 tabular-nums">
          <div className="flex items-center col-span-1">
            <GaugeIcon className="size-5 text-(--accent-11) mr-2" />
            <div>
              <div>
                {t("node.uploadPrefix")}{" "}
                {stats
                  ? formatBytes(stats.net_out, true)
                  : t("node.notAvailable")}
              </div>
              <div>
                {t("node.downloadPrefix")}{" "}
                {stats
                  ? formatBytes(stats.net_in, true)
                  : t("node.notAvailable")}
              </div>
            </div>
          </div>
          {showTraffic && (
            <div className="flex items-center col-span-1">
              <ArrowUpDownIcon className="size-5 text-(--accent-11) mr-2" />
              <div>
                <div>
                  {t("node.uploadPrefix")}{" "}
                  {stats
                    ? formatBytes(stats.net_total_up)
                    : t("node.notAvailable")}
                </div>
                <div>
                  {t("node.downloadPrefix")}{" "}
                  {stats
                    ? formatBytes(stats.net_total_down)
                    : t("node.notAvailable")}
                </div>
              </div>
            </div>
          )}
        </div>
        {(() => {
          const showExpiry =
            showExpire &&
            (compactExpiredAtDisplay === "show" ||
              (compactExpiredAtDisplay === "hideUnset" && expired_at !== t("node.notSet")));
          const showUptime = compactUptimeDisplay === "show" ||
            (compactUptimeDisplay === "hideUnset" && (isOnline ? stats : stats?.time));
          if (!showExpiry && !showUptime) return null;
          return (
            <div className={`flex grid tabular-nums ${showExpiry && showUptime ? "grid-cols-2" : "grid-cols-1"}`}>
              {showExpiry && (
                <span className="col-span-1">
                  <span className="mr-1">{t("node.expiredAt")}</span>
                  <span>{expired_at}</span>
                </span>
              )}
              {showUptime && (
                <span className="col-span-1">
                  {isOnline && stats ? (
                    <>
                      <span className="mr-1">{t("node.uptime")}</span>
                      <span>{formatUptime(stats.uptime, t)}</span>
                    </>
                  ) : stats?.time ? (
                    <>
                      <span className="mr-1">{t("node.lastSeen")}</span>
                      <span>{formatLastSeen(stats.time, t)}</span>
                    </>
                  ) : (
                    t("node.offline")
                  )}
                </span>
              )}
            </div>
          );
        })()}
        <MiniPingStrip node={node} stats={stats} compact />
      </CardContent>
    </Card>
  );
};
