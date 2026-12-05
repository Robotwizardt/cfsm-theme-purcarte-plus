import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  cn,
  formatBytes,
  formatUptime,
  formatLastSeen,
  getOSImage,
  formatTrafficLimit,
} from "@/utils";
import type { NodeData } from "@/types/node";
import { Link } from "react-router-dom";
import { CpuIcon, MemoryStickIcon, HardDriveIcon } from "lucide-react";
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
  selectTrafficProgressStyle: "compact" | "linear" | "circular";
  cardVariant?: "bar" | "ring";
}

export const NodeGridContainer = ({
  nodes,
  enableSwap,
  selectTrafficProgressStyle,
  cardVariant = "bar",
}: NodeGridContainerProps) => {
  const viewType = cardVariant === "ring" ? "ring" : "grid";
  useRowHeightAlignment({
    containerSelector: `[data-view-type="${viewType}"]`,
    cardSelector: '[data-card-type="grid"]',
    tagsSelector: '[data-section="tags"]',
    trafficSelector: '[data-section="traffic"]',
    enabled: true,
  });

  return (
    <NodeDisplayContainer nodes={nodes} viewType={viewType}>
      {(node) => (
        <NodeGrid
          key={`${node.apiIndex ?? 0}:${node.uuid}`}
          node={node}
          enableSwap={enableSwap}
          selectTrafficProgressStyle={selectTrafficProgressStyle}
          cardVariant={cardVariant}
        />
      )}
    </NodeDisplayContainer>
  );
};

interface NodeGridProps {
  node: NodeData;
  enableSwap: boolean;
  selectTrafficProgressStyle: "compact" | "linear" | "circular";
  cardVariant?: "bar" | "ring";
}

export const NodeGrid = ({
  node,
  enableSwap,
  selectTrafficProgressStyle,
  cardVariant = "bar",
}: NodeGridProps) => {
  const [priceTagElement, setPriceTagElement] = useState<HTMLElement | null>(null);
  const {
    stats,
    isOnline,
    isConfirmedOffline,
    customTagList,
    cpuUsage,
    memUsage,
    swapUsage,
    diskUsage,
    price,
    daysLeft,
    daysLeftShortText,
    expired_at,
    trafficPercentage,
    trafficLimitEnabled,
    trafficLimitInfinite,
    showExpire,
    showTraffic,
  } = useNodeCommons(node);
  const {
    isShowHWBarInCard,
    isShowValueUnderProgressBar,
    gridExpiredAtDisplay,
    gridUptimeDisplay,
    enableFinanceWidget,
  } = useAppConfig();
  const { t } = useLocale();
  const detailPath = `/server/${encodeURIComponent(node.uuid)}${
    node.apiIndex ? `?apiIndex=${node.apiIndex}` : ""
  }`;
  const ipStackLabel =
    node.ip_v4 === "1" && node.ip_v6 === "1"
      ? "IPV4/6"
      : node.ip_v4 === "1"
        ? "IPv4"
        : node.ip_v6 === "1"
          ? "IPv6"
          : null;
  const expiryToneClass =
    daysLeft !== null && daysLeft <= 7
      ? "text-red-500 font-medium"
      : daysLeft !== null && daysLeft <= 15
        ? "text-amber-600 dark:text-amber-400 font-medium"
        : "text-secondary-foreground";

  return (
    <Card
      data-card-type="grid"
      className={cn(
        "flex flex-col w-full",
        isConfirmedOffline
          ? "striped-bg-red-translucent-diagonal ring-2 ring-red-500/50"
          : ""
      )}>
      <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
        <Link
          to={detailPath}
          className="min-w-0 flex-1 text-inherit transition-opacity duration-200 hover:opacity-80">
          <div className="flex items-center gap-2 min-w-0">
            <Flag flag={node.region} apiIndex={node.apiIndex} />
            <img
              src={getOSImage(node.os, node.apiIndex)}
              alt={node.os}
              className="w-5 h-5 object-contain shrink-0"
              loading="lazy"
            />
            <CardTitle className="text-[15px] font-bold truncate">
              {node.name}
            </CardTitle>
          </div>
        </Link>
        <span
          className={cn(
            "shrink-0 rounded-md border px-2 py-0.5 text-[11px] font-medium leading-tight",
            isOnline
              ? "border-emerald-500/60 text-emerald-600 dark:text-emerald-400 bg-emerald-500/5"
              : "border-red-500/60 text-red-500 bg-red-500/5"
          )}>
          {isOnline ? t("node.online") : t("node.offline")}
        </span>
      </CardHeader>
      <CardContent className="flex-grow space-y-2.5 text-sm">
        <div
          className="flex items-center justify-between gap-2 min-h-[20px]"
          data-section="tags">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 min-w-0 text-xs">
            {price && (
              <>
                <span
                  ref={enableFinanceWidget ? setPriceTagElement : undefined}
                  className={cn(
                    "inline-flex items-center gap-1 font-medium text-primary/90 tabular-nums whitespace-nowrap",
                    enableFinanceWidget && "cursor-pointer hover:underline"
                  )}>
                  <span>💰</span>
                  <span>{price}</span>
                </span>
                <FinancePriceTag node={node} triggerElement={priceTagElement} />
              </>
            )}
            {showExpire && daysLeft !== null && daysLeftShortText && (
              <span
                className={cn(
                  "inline-flex items-center gap-1 tabular-nums whitespace-nowrap",
                  expiryToneClass
                )}>
                <span>📅</span>
                <span>{daysLeftShortText}</span>
              </span>
            )}
            {customTagList.length > 0 && <Tag tags={customTagList} />}
          </div>
          {ipStackLabel && (
            <span
              className={cn(
                "shrink-0 rounded-md text-white px-2 py-0.5 text-[11px] font-semibold leading-tight tracking-tight",
                ipStackLabel === "IPV4/6" ? "bg-rose-500" : "bg-(--accent-9)"
              )}>
              {ipStackLabel}
            </span>
          )}
        </div>
        {isShowHWBarInCard && (
          <div className="flex items-center justify-between px-1 text-xs font-medium whitespace-nowrap pt-0.5">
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
        {cardVariant === "ring" ? (
          <div className="space-y-2 py-1">
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="flex flex-col items-center gap-1 min-w-0">
                <CircleProgress
                  value={isOnline ? cpuUsage : 0}
                  maxValue={100}
                  size={48}
                  strokeWidth={4}
                  showPercentage={true}
                />
                <span className="text-[11px] font-semibold text-secondary-foreground">
                  CPU
                </span>
                <span className="text-[10px] text-secondary-foreground/75 tabular-nums truncate w-full">
                  {node.cpu_cores}C
                </span>
              </div>
              <div className="flex flex-col items-center gap-1 min-w-0">
                <CircleProgress
                  value={isOnline ? memUsage : 0}
                  maxValue={100}
                  size={48}
                  strokeWidth={4}
                  showPercentage={true}
                />
                <span className="text-[11px] font-semibold text-secondary-foreground">
                  RAM
                </span>
                <span className="text-[10px] text-secondary-foreground/75 tabular-nums truncate w-full">
                  {stats ? formatBytes(stats.ram) : t("node.notAvailable")}
                </span>
              </div>
              <div className="flex flex-col items-center gap-1 min-w-0">
                <CircleProgress
                  value={isOnline ? diskUsage : 0}
                  maxValue={100}
                  size={48}
                  strokeWidth={4}
                  showPercentage={true}
                />
                <span className="text-[11px] font-semibold text-secondary-foreground">
                  DISK
                </span>
                <span className="text-[10px] text-secondary-foreground/75 tabular-nums truncate w-full">
                  {stats ? formatBytes(stats.disk) : t("node.notAvailable")}
                </span>
              </div>
            </div>
            {showTraffic && (
              <div className="flex items-center gap-2">
                <span className="w-10 shrink-0 whitespace-nowrap text-[11px] font-semibold text-secondary-foreground">
                  USE
                </span>
                <div className="flex-1 flex items-center gap-2">
                  {trafficLimitEnabled && !trafficLimitInfinite ? (
                    <>
                      <ProgressBar value={trafficPercentage} h="h-1.5" />
                      <span className="w-13 shrink-0 whitespace-nowrap text-right text-xs font-medium tabular-nums">
                        {isOnline ? `${trafficPercentage.toFixed(2)}%` : t("node.notAvailable")}
                      </span>
                    </>
                  ) : (
                    <>
                      <div className="w-full h-1.5 rounded-full bg-gradient-to-r from-teal-400 via-sky-400 to-amber-300 opacity-80" />
                      <span className="w-13 shrink-0 whitespace-nowrap text-right text-sm font-semibold leading-none tabular-nums">
                        ∞
                      </span>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-1.5">
            <div>
              <div className="flex items-center gap-2">
                <span className="w-10 shrink-0 whitespace-nowrap text-[11px] font-semibold tracking-wide text-secondary-foreground">
                  CPU
                </span>
                <div className="flex-1 flex items-center gap-2">
                  <ProgressBar value={cpuUsage} h="h-1.5" />
                  <span className="w-13 shrink-0 whitespace-nowrap text-right text-xs font-medium tabular-nums">
                    {isOnline ? `${cpuUsage.toFixed(2)}%` : t("node.notAvailable")}
                  </span>
                </div>
              </div>
              {isShowValueUnderProgressBar && (
                <div className="flex text-[11px] leading-tight items-center justify-between text-secondary-foreground/75 mt-0.5 pl-12 tabular-nums">
                  <span>
                    {node.cpu_cores} {t("node.cores")}
                  </span>
                </div>
              )}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="w-10 shrink-0 whitespace-nowrap text-[11px] font-semibold tracking-wide text-secondary-foreground">
                  RAM
                </span>
                <div className="flex-1 flex items-center gap-2">
                  <ProgressBar value={memUsage} h="h-1.5" />
                  <span className="w-13 shrink-0 whitespace-nowrap text-right text-xs font-medium tabular-nums">
                    {isOnline ? `${memUsage.toFixed(2)}%` : t("node.notAvailable")}
                  </span>
                </div>
              </div>
              {isShowValueUnderProgressBar && (
                <div className="flex text-[11px] leading-tight items-center justify-between text-secondary-foreground/75 mt-0.5 pl-12 tabular-nums">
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
            {enableSwap && node.swap_total > 0 && (
              <div>
                <div className="flex items-center gap-2">
                  <span className="w-10 shrink-0 whitespace-nowrap text-[11px] font-semibold tracking-wide text-secondary-foreground">
                    SWAP
                  </span>
                  <div className="flex-1 flex items-center gap-2">
                    <ProgressBar value={swapUsage} h="h-1.5" />
                    <span className="w-13 shrink-0 whitespace-nowrap text-right text-xs font-medium tabular-nums">
                      {isOnline ? `${swapUsage.toFixed(2)}%` : t("node.notAvailable")}
                    </span>
                  </div>
                </div>
                {isShowValueUnderProgressBar && (
                  <div className="flex text-[11px] leading-tight items-center justify-between text-secondary-foreground/75 mt-0.5 pl-12 tabular-nums">
                    <span>
                      {stats
                        ? `${formatBytes(stats.swap)}`
                        : t("node.notAvailable")}
                    </span>
                    <span>{formatBytes(node.swap_total)}</span>
                  </div>
                )}
              </div>
            )}
            <div>
              <div className="flex items-center gap-2">
                <span className="w-10 shrink-0 whitespace-nowrap text-[11px] font-semibold tracking-wide text-secondary-foreground">
                  DISK
                </span>
                <div className="flex-1 flex items-center gap-2">
                  <ProgressBar value={diskUsage} h="h-1.5" />
                  <span className="w-13 shrink-0 whitespace-nowrap text-right text-xs font-medium tabular-nums">
                    {isOnline ? `${diskUsage.toFixed(2)}%` : t("node.notAvailable")}
                  </span>
                </div>
              </div>
              {isShowValueUnderProgressBar && (
                <div className="flex text-[11px] leading-tight items-center justify-between text-secondary-foreground/75 mt-0.5 pl-12 tabular-nums">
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
            {showTraffic && (
              <div>
                <div className="flex items-center gap-2">
                  <span className="w-10 shrink-0 whitespace-nowrap text-[11px] font-semibold tracking-wide text-secondary-foreground">
                    USE
                  </span>
                  <div className="flex-1 flex items-center gap-2">
                    {trafficLimitEnabled && !trafficLimitInfinite ? (
                      <>
                        <ProgressBar value={trafficPercentage} h="h-1.5" />
                        <span className="w-13 shrink-0 whitespace-nowrap text-right text-xs font-medium tabular-nums">
                          {isOnline
                            ? `${trafficPercentage.toFixed(2)}%`
                            : t("node.notAvailable")}
                        </span>
                      </>
                    ) : (
                      <>
                        <div className="w-full h-1.5 rounded-full bg-gradient-to-r from-teal-400 via-sky-400 to-amber-300 opacity-80" />
                        <span className="w-13 shrink-0 whitespace-nowrap text-right text-sm font-semibold leading-none tabular-nums">
                          ∞
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
        <div data-section="traffic" className="space-y-1.5 pt-0.5">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="w-10 shrink-0 whitespace-nowrap text-[11px] font-semibold tracking-wide text-secondary-foreground">
              LOAD
            </span>
            {isOnline && stats ? (
              <div className="flex items-center justify-end gap-2 font-medium tabular-nums">
                <span className="text-emerald-600 dark:text-emerald-400">
                  {stats.load.toFixed(2)}
                </span>
                <span className="text-primary">{stats.load5.toFixed(2)}</span>
                <span className="text-sky-600 dark:text-sky-400">
                  {stats.load15.toFixed(2)}
                </span>
              </div>
            ) : (
              <span className="tabular-nums text-right text-secondary-foreground">
                {t("node.notAvailable")}
              </span>
            )}
          </div>
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="w-10 shrink-0 whitespace-nowrap text-[11px] font-semibold tracking-wide text-secondary-foreground">
              NET
            </span>
            <div className="flex items-center justify-end gap-2 font-medium tabular-nums text-right">
              <span className="text-emerald-600 dark:text-emerald-400">
                ▼ {stats ? formatBytes(stats.net_in, true) : t("node.notAvailable")}
              </span>
              <span className="text-sky-600 dark:text-sky-400">
                ▲ {stats ? formatBytes(stats.net_out, true) : t("node.notAvailable")}
              </span>
            </div>
          </div>
          {showTraffic && selectTrafficProgressStyle !== "circular" && (
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="w-10 shrink-0 whitespace-nowrap text-[11px] font-semibold tracking-wide text-secondary-foreground">
                TRF
              </span>
              <div className="flex items-center justify-end gap-1.5 flex-wrap font-medium tabular-nums text-right">
                <span className="text-emerald-600 dark:text-emerald-400">
                  ▼ {stats ? formatBytes(stats.net_total_down) : t("node.notAvailable")}
                </span>
                <span className="text-sky-600 dark:text-sky-400">
                  ▲ {stats ? formatBytes(stats.net_total_up) : t("node.notAvailable")}
                </span>
                {trafficLimitEnabled && (
                  <>
                    <span className="text-secondary-foreground/60">/</span>
                    <span className="text-amber-600 dark:text-amber-400">
                      📦{" "}
                      {trafficLimitInfinite
                        ? "∞"
                        : formatBytes(node.traffic_limit ?? 0)}
                    </span>
                  </>
                )}
              </div>
            </div>
          )}
          {showTraffic && selectTrafficProgressStyle === "circular" && (
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="w-10 shrink-0 whitespace-nowrap text-[11px] font-semibold tracking-wide text-secondary-foreground">
                TRF
              </span>
              <div className="flex-1 flex items-center justify-end gap-2.5 min-w-0 tabular-nums">
                <div className="text-right leading-snug space-y-0.5 min-w-0">
                  <div>
                    <span className="text-emerald-600 dark:text-emerald-400">
                      ▼{" "}
                      {stats
                        ? formatBytes(stats.net_total_down)
                        : t("node.notAvailable")}
                    </span>
                    <span className="ml-2 text-sky-600 dark:text-sky-400">
                      ▲{" "}
                      {stats
                        ? formatBytes(stats.net_total_up)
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
