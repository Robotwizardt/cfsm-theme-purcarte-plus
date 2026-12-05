import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  formatBytes,
  formatUptime,
  formatLastSeen,
  getOSImage,
  formatTrafficLimit,
} from "@/utils";
import type { NodeData } from "@/types/node";
import { Link } from "react-router-dom";
import { CpuIcon, MemoryStickIcon, HardDriveIcon, Info } from "lucide-react";
import Flag from "./Flag";
import { Tag } from "../ui/tag";
import { useNodeCommons } from "@/hooks/useNodeCommons";
import { ProgressBar } from "../ui/progress-bar";
import { CircleProgress } from "../ui/progress-circle";
import { useAppConfig } from "@/config";
import { useLocale } from "@/config/hooks";
import { NodeDisplayContainer } from "./NodeDisplay";
import { MiniPingStrip } from "./MiniPingStrip";
import { useState } from "react";
import { useRowHeightAlignment } from "@/hooks/useRowHeightAlignment";
import { FinancePriceTag } from "@/components/enhanced/FinancePriceTag";

interface NodeGridContainerProps {
  nodes: NodeData[];
  enableSwap: boolean;
  selectTrafficProgressStyle: "circular" | "linear";
}

export const NodeGridContainer = ({
  nodes,
  enableSwap,
  selectTrafficProgressStyle,
}: NodeGridContainerProps) => {
  useRowHeightAlignment({
    containerSelector: '[data-view-type="grid"]',
    cardSelector: '[data-card-type="grid"]',
    tagsSelector: '[data-section="tags"]',
    trafficSelector: '[data-section="traffic"]',
    enabled: true,
  });

  return (
    <NodeDisplayContainer nodes={nodes} viewType="grid">
      {(node, onShowDetails) => (
        <NodeGrid
          key={`${node.apiIndex ?? 0}:${node.uuid}`}
          node={node}
          enableSwap={enableSwap}
          selectTrafficProgressStyle={selectTrafficProgressStyle}
          onShowDetails={onShowDetails}
        />
      )}
    </NodeDisplayContainer>
  );
};

interface NodeGridProps {
  node: NodeData;
  enableSwap: boolean;
  selectTrafficProgressStyle: "circular" | "linear";
  onShowDetails: () => void;
}

export const NodeGrid = ({
  node,
  enableSwap,
  selectTrafficProgressStyle,
  onShowDetails,
}: NodeGridProps) => {
  const [priceTagElement, setPriceTagElement] = useState<HTMLElement | null>(null);
  const {
    stats,
    isOnline,
    isConfirmedOffline,
    tagList,
    priceTagIndex,
    cpuUsage,
    memUsage,
    swapUsage,
    diskUsage,
    load,
    expired_at,
    trafficPercentage,
    trafficLimitEnabled,
    trafficLimitInfinite,
    showExpire,
    showTraffic,
  } = useNodeCommons(node);
  const { isShowHWBarInCard, isShowValueUnderProgressBar, gridExpiredAtDisplay, gridUptimeDisplay, enableFinanceWidget } = useAppConfig();
  const { t } = useLocale();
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
      data-card-type="grid"
      className={`flex flex-col mx-auto w-full max-w-sm ${
        isConfirmedOffline
          ? "striped-bg-red-translucent-diagonal ring-2 ring-red-500/50"
          : ""
      }`}>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <Link
          to={detailPath}
          className="min-w-0 text-inherit transition-opacity duration-200 hover:opacity-80">
          <div className="flex items-center gap-2">
            <Flag flag={node.region} apiIndex={node.apiIndex}></Flag>
            <img
              src={getOSImage(node.os, node.apiIndex)}
              alt={node.os}
              className="w-6 h-6 object-contain flex-shrink-0"
              loading="lazy"
            />
            <CardTitle className="text-base font-bold truncate md:whitespace-normal md:break-words">{node.name}</CardTitle>
          </div>
        </Link>
        <button onClick={onShowDetails} className="flex-shrink-0">
          <Info className="h-5 w-5" />
        </button>
      </CardHeader>
      <CardContent className="flex-grow space-y-2.5 text-sm text-nowrap">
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
        <div className="border-t border-(--gray-a4)"></div>
        {isShowHWBarInCard && (
          <div className="flex items-center justify-between px-1 text-xs font-medium whitespace-nowrap">
            <div className="flex items-center gap-1">
              <CpuIcon className="size-3.5 text-blue-600 flex-shrink-0" />
              <span className="tabular-nums">
                {node.cpu_cores} {t("node.cores")}
              </span>
            </div>
            <div className="flex items-center gap-1">
              <MemoryStickIcon className="size-3.5 text-green-600 flex-shrink-0" />
              <span className="tabular-nums">{formatBytes(node.mem_total)}</span>
            </div>
            <div className="flex items-center gap-1">
              <HardDriveIcon className="size-3.5 text-red-600 flex-shrink-0" />
              <span className="tabular-nums">{formatBytes(node.disk_total)}</span>
            </div>
          </div>
        )}
        <div className="space-y-1.5">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-12 shrink-0 text-xs font-medium text-primary/90">
                {t("node.cpu")}
              </span>
              <div className="flex-1 flex items-center gap-2">
                <ProgressBar value={cpuUsage} />
                <span className="w-9 text-right text-xs font-medium tabular-nums">
                  {cpuUsage.toFixed(0)}%
                </span>
              </div>
            </div>
            {isShowValueUnderProgressBar && (
              <div className="flex text-[11px] leading-tight items-center justify-between text-secondary-foreground/75 mt-0.5 pl-14 tabular-nums">
                <span>
                  {node.cpu_cores} {t("node.cores")}
                </span>
              </div>
            )}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="w-12 shrink-0 text-xs font-medium text-primary/90">
                {t("node.mem")}
              </span>
              <div className="flex-1 flex items-center gap-2">
                <ProgressBar value={memUsage} />
                <span className="w-9 text-right text-xs font-medium tabular-nums">
                  {memUsage.toFixed(0)}%
                </span>
              </div>
            </div>
            {isShowValueUnderProgressBar && (
              <div className="flex text-[11px] leading-tight items-center justify-between text-secondary-foreground/75 mt-0.5 pl-14 tabular-nums">
                <span>
                  {stats ? `${formatBytes(stats.ram)}` : t("node.notAvailable")}
                </span>
                <span>
                  {node.mem_total > 0
                    ? `${formatBytes(node.mem_total)}`
                    : t("node.notAvailable")}
                </span>
              </div>
            )}
          </div>
          {enableSwap && (
            <div>
              <div className="flex items-center gap-2">
                <span className="w-12 shrink-0 text-xs font-medium text-primary/90">
                  {t("node.swap")}
                </span>
                <div className="flex-1 flex items-center gap-2">
                  <ProgressBar value={swapUsage} />
                  {node.swap_total > 0 ? (
                    <span className="w-9 text-right text-xs font-medium tabular-nums">
                      {swapUsage.toFixed(0)}%
                    </span>
                  ) : (
                    <span className="w-9 text-right text-xs text-secondary-foreground/80">
                      {t("node.off")}
                    </span>
                  )}
                </div>
              </div>
              {isShowValueUnderProgressBar && (
                <div className="flex text-[11px] leading-tight items-center justify-between text-secondary-foreground/75 mt-0.5 pl-14 tabular-nums">
                  <span>
                    {stats
                      ? `${formatBytes(stats.swap)}`
                      : t("node.notAvailable")}
                  </span>
                  <span>
                    {node.swap_total > 0
                      ? `${formatBytes(node.swap_total)}`
                      : t("node.notEnabled")}
                  </span>
                </div>
              )}
            </div>
          )}
          <div>
            <div className="flex items-center gap-2">
              <span className="w-12 shrink-0 text-xs font-medium text-primary/90">
                {t("node.disk")}
              </span>
              <div className="flex-1 flex items-center gap-2">
                <ProgressBar value={diskUsage} />
                <span className="w-9 text-right text-xs font-medium tabular-nums">
                  {diskUsage.toFixed(0)}%
                </span>
              </div>
            </div>
            {isShowValueUnderProgressBar && (
              <div className="flex text-[11px] leading-tight items-center justify-between text-secondary-foreground/75 mt-0.5 pl-14 tabular-nums">
                <span>
                  {stats ? `${formatBytes(stats.disk)}` : t("node.notAvailable")}
                </span>
                <span>
                  {node.disk_total > 0
                    ? `${formatBytes(node.disk_total)}`
                    : t("node.notAvailable")}
                </span>
              </div>
            )}
          </div>
          {showTraffic && selectTrafficProgressStyle === "linear" && (
            <div>
              <div className="flex items-center gap-2">
                <span className="w-12 shrink-0 text-xs font-medium text-primary/90">
                  {t("node.traffic")}
                </span>
                <div className="flex-1 flex items-center gap-2">
                  <ProgressBar
                    value={trafficLimitInfinite ? 0 : trafficPercentage}
                  />
                  <span className="w-9 text-right text-xs font-medium tabular-nums">
                    {trafficLimitInfinite
                      ? "∞"
                      : trafficLimitEnabled
                      ? `${trafficPercentage.toFixed(0)}%`
                      : t("node.off")}
                  </span>
                </div>
              </div>
              <div className="flex text-[11px] leading-tight items-center justify-between text-secondary-foreground/75 mt-0.5 pl-14 tabular-nums">
                <span>
                  {formatTrafficLimit(
                    node.traffic_limit,
                    node.traffic_limit_type,
                    t
                  )}
                </span>
                <span>
                  {stats
                    ? `${t("node.uploadPrefix")} ${formatBytes(
                        stats.net_total_up
                      )} ${t("node.downloadPrefix")} ${formatBytes(
                        stats.net_total_down
                      )}`
                    : t("node.notAvailable")}
                </span>
              </div>
            </div>
          )}
        </div>
        <div className="border-t border-(--gray-a4)"></div>
        <div data-section="traffic" className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="w-12 shrink-0 font-medium text-primary/90">
              {t("node.network")}
            </span>
            <div className="tabular-nums text-right">
              <span>
                {t("node.uploadPrefix")}{" "}
                {stats
                  ? formatBytes(stats.net_out, true)
                  : t("node.notAvailable")}
              </span>
              <span className="ml-2">
                {t("node.downloadPrefix")}{" "}
                {stats ? formatBytes(stats.net_in, true) : t("node.notAvailable")}
              </span>
            </div>
          </div>
          {showTraffic && selectTrafficProgressStyle === "circular" && (
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="w-12 shrink-0 font-medium text-primary/90">
                {t("node.traffic")}
              </span>
              <div className="flex-1 flex items-center justify-end gap-2.5 min-w-0 tabular-nums">
                <div className="text-right leading-snug space-y-0.5 min-w-0">
                  <div>
                    <span>
                      {t("node.uploadPrefix")}{" "}
                      {stats
                        ? formatBytes(stats.net_total_up)
                        : t("node.notAvailable")}
                    </span>
                    <span className="ml-2">
                      {t("node.downloadPrefix")}{" "}
                      {stats
                        ? formatBytes(stats.net_total_down)
                        : t("node.notAvailable")}
                    </span>
                  </div>
                  {trafficLimitEnabled && isOnline && stats && (
                    <div className="text-[11px] text-secondary-foreground/75">
                      {formatTrafficLimit(
                        node.traffic_limit,
                        node.traffic_limit_type,
                        t
                      )}
                    </div>
                  )}
                </div>
                {trafficLimitEnabled && (
                  <div className="shrink-0 flex items-center justify-center">
                    <CircleProgress
                      value={trafficLimitInfinite ? 0 : trafficPercentage}
                      maxValue={100}
                      size={32}
                      strokeWidth={4}
                      showPercentage={true}
                    />
                  </div>
                )}
              </div>
            </div>
          )}
          <div className="flex items-center justify-between text-xs">
            <span className="w-12 shrink-0 font-medium text-primary/90">
              {t("node.load")}
            </span>
            <span className="tabular-nums text-right">{load}</span>
          </div>
        </div>
        {(() => {
          const showExpiry =
            showExpire &&
            (gridExpiredAtDisplay === "show" ||
              (gridExpiredAtDisplay === "hideUnset" && expired_at !== t("node.notSet")));
          const showUptime = gridUptimeDisplay === "show" ||
            (gridUptimeDisplay === "hideUnset" && (isOnline ? stats : stats?.time));
          if (!showExpiry && !showUptime) return null;
          return (
            <div className="flex items-center justify-between gap-2 text-[11px] text-secondary-foreground/85 tabular-nums pt-0.5">
              {showExpiry && (
                <div className="flex items-center truncate">
                  <span className="mr-1">{t("node.expiredAt")}</span>
                  <span>{expired_at}</span>
                </div>
              )}
              {showUptime && (
                <div className={`flex items-center truncate ${showExpiry ? "justify-end" : "justify-start"}`}>
                  <span>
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
                </div>
              )}
            </div>
          );
        })()}
        <MiniPingStrip node={node} stats={stats} />
      </CardContent>
    </Card>
  );
};
