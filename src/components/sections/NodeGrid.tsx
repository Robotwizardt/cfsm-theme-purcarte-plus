import { useState, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { cn, formatBytes, getOSImage } from "@/utils";
import type { NodeData } from "@/types/node";
import Flag from "./Flag";
import { Tag } from "../ui/tag";
import { useNodeCommons } from "@/hooks/useNodeCommons";
import { useAppConfig } from "@/config";
import { useLocale } from "@/config/hooks";
import { NodeDisplayContainer } from "./NodeDisplay";
import { MiniPingStrip } from "./MiniPingStrip";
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
    enabled: false,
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

function getCfsmUsageColor(percent: number): string {
  const p = Math.max(0, Math.min(100, percent));
  if (p >= 95) return "var(--cfsm-red)";
  if (p >= 80) return "var(--cfsm-yellow)";
  if (p >= 50) return "var(--cfsm-blue)";
  return "var(--cfsm-green)";
}

interface NodeGridProps {
  node: NodeData;
  enableSwap: boolean;
  selectTrafficProgressStyle: "compact" | "linear" | "circular";
  cardVariant?: "bar" | "ring";
}

export const NodeGrid = ({
  node,
  enableSwap: _enableSwap,
  selectTrafficProgressStyle: _selectTrafficProgressStyle,
  cardVariant = "bar",
}: NodeGridProps) => {
  void _enableSwap;
  void _selectTrafficProgressStyle;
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
  const { enableFinanceWidget } = useAppConfig();
  const { t } = useLocale();

  const detailPath = `/server/${encodeURIComponent(node.uuid)}${
    node.apiIndex ? `?apiIndex=${node.apiIndex}` : ""
  }`;

  const ipStackBadge =
    node.ip_v4 === "1" && node.ip_v6 === "1"
      ? { label: "IPv4/6", className: "bg-(--cfsm-cyan)" }
      : node.ip_v4 === "1"
        ? { label: "IPv4", className: "bg-(--cfsm-purple)" }
        : node.ip_v6 === "1"
          ? { label: "IPv6", className: "bg-(--cfsm-pink)" }
          : null;

  const isExpired = daysLeft !== null && daysLeft <= 0;

  const renderHeaderAndMeta = () => (
    <>
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <Link
          to={detailPath}
          className="flex items-center gap-2 min-w-0 flex-1 text-inherit hover:opacity-80 transition-opacity">
          <Flag flag={node.region} size="4" apiIndex={node.apiIndex} />
          <img
            src={getOSImage(node.os, node.apiIndex)}
            alt={node.os}
            className="w-4 h-4 object-contain shrink-0"
          />
          <span className="text-[13px] font-semibold text-primary truncate">
            {node.name}
          </span>
        </Link>
        <span
          className="shrink-0 rounded-[3px] border px-2 py-[2px] text-[11px] font-bold tracking-wider leading-tight"
          style={{
            color: isOnline ? "var(--cfsm-green)" : "var(--cfsm-red)",
            borderColor: isOnline ? "var(--cfsm-green)" : "var(--cfsm-red)",
          }}>
          {isOnline ? t("node.online") : t("node.offline")}
        </span>
      </div>

      <div
        className="flex items-center justify-between gap-2 mb-2.5 text-[12px]"
        data-section="tags">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0 text-primary">
          {price && (
            <>
              <span
                ref={enableFinanceWidget ? setPriceTagElement : undefined}
                className={cn(
                  "inline-flex items-center gap-1 tabular-nums whitespace-nowrap",
                  enableFinanceWidget && "cursor-pointer hover:underline"
                )}>
                <span>💰</span>
                <span>{price}</span>
              </span>
              <FinancePriceTag node={node} triggerElement={priceTagElement} />
            </>
          )}
          {showExpire && daysLeftShortText && (
            <span
              title={expired_at}
              className={cn(
                "inline-flex items-center gap-1 tabular-nums whitespace-nowrap",
                isExpired && "text-(--cfsm-red)"
              )}>
              <span>📅</span>
              <span>{daysLeftShortText}</span>
            </span>
          )}
        </div>
        <div className="flex items-center gap-1 flex-wrap justify-end shrink-0">
          {customTagList.length > 0 && <Tag tags={customTagList} />}
          {ipStackBadge && (
            <span
              className={cn(
                "rounded-[3px] px-1.5 py-[2px] text-[9px] font-bold tracking-wide leading-tight text-white",
                ipStackBadge.className
              )}>
              {ipStackBadge.label}
            </span>
          )}
        </div>
      </div>
    </>
  );

  if (cardVariant === "ring") {
    const hasSwap = node.swap_total > 0;
    const ramUsedText = stats ? formatBytes(stats.ram) : t("node.notAvailable");
    const ramTotalText =
      node.mem_total > 0 ? formatBytes(node.mem_total) : t("node.notAvailable");
    const diskUsedText = stats ? formatBytes(stats.disk) : t("node.notAvailable");
    const diskTotalText =
      node.disk_total > 0 ? formatBytes(node.disk_total) : t("node.notAvailable");

    const limitUsedBytes = (() => {
      if (!stats) return 0;
      if (node.traffic_limit_type === "up") return stats.net_total_up;
      if (node.traffic_limit_type === "down") return stats.net_total_down;
      if (node.traffic_limit_type === "sum")
        return stats.net_total_up + stats.net_total_down;
      return Math.max(stats.net_total_up, stats.net_total_down);
    })();

    const limitText =
      trafficLimitEnabled && !trafficLimitInfinite && node.traffic_limit
        ? `${formatBytes(limitUsedBytes)} / ${formatBytes(node.traffic_limit)}`
        : stats
          ? `↓ ${formatBytes(stats.net_total_down)} ↑ ${formatBytes(stats.net_total_up)}`
          : t("node.notAvailable");

    return (
      <Card
        data-card-type="grid"
        className={cn(
          "cfsm-server-card flex flex-col justify-between p-3.5 text-[12px]",
          isConfirmedOffline &&
            "striped-bg-red-translucent-diagonal ring-2 ring-red-500/50"
        )}>
        <div>
          {renderHeaderAndMeta()}
          <div className="my-3 border-t border-(--cfsm-divider)" />

          <div className="grid grid-cols-3 gap-3.5 text-center">
            <Link to={detailPath} className="flex flex-col items-center min-w-0 text-inherit">
              <div
                className="relative w-full max-w-[110px] aspect-square flex items-center justify-center"
                style={
                  {
                    "--ring-thickness": "5px",
                    "--ring-value": `${Math.max(0, Math.min(100, cpuUsage))}`,
                    "--ring-color": getCfsmUsageColor(cpuUsage),
                  } as CSSProperties
                }>
                <span className="absolute inset-0 rounded-full border-[5px] border-(--cfsm-track-bg)" />
                <span className="absolute inset-0 rounded-full cfsm-ring-progress" />
                <span className="relative z-10 text-[20px] font-bold text-primary tabular-nums">
                  {Math.round(isOnline ? cpuUsage : 0)}%
                </span>
              </div>
              <div className="mt-2.5 text-[13px] font-bold text-primary">CPU</div>
              <div className="mt-0.5 text-[10px] text-secondary-foreground tabular-nums">
                {node.cpu_cores} {t("node.cores")}
              </div>
            </Link>

            <Link to={detailPath} className="flex flex-col items-center min-w-0 text-inherit">
              <div
                className="relative w-full max-w-[110px] aspect-square flex items-center justify-center"
                style={
                  {
                    "--ring-thickness": "5px",
                    "--ring-value": `${Math.max(0, Math.min(100, memUsage))}`,
                    "--ring-color": getCfsmUsageColor(memUsage),
                    "--swap-ring-thickness": "3px",
                    "--swap-ring-value": `${Math.max(0, Math.min(100, swapUsage))}`,
                    "--swap-ring-color": getCfsmUsageColor(swapUsage),
                  } as CSSProperties
                }>
                <span className="absolute inset-0 rounded-full border-[5px] border-(--cfsm-track-bg)" />
                <span className="absolute inset-0 rounded-full cfsm-ring-progress" />
                {hasSwap && (
                  <>
                    <span className="absolute inset-[7%] rounded-full border-[3px] border-(--cfsm-track-bg) opacity-55" />
                    <span className="absolute inset-[7%] rounded-full cfsm-ring-swap-progress opacity-55" />
                  </>
                )}
                <span className="relative z-10 flex flex-col items-center leading-none text-primary tabular-nums">
                  <span
                    className={
                      hasSwap ? "text-[14px] font-bold" : "text-[20px] font-bold"
                    }>
                    {Math.round(isOnline ? memUsage : 0)}%
                  </span>
                  {hasSwap && (
                    <span className="text-[10px] font-semibold opacity-55 mt-0.5">
                      {Math.round(isOnline ? swapUsage : 0)}%
                    </span>
                  )}
                </span>
              </div>
              <div className="mt-2.5 text-[13px] font-bold text-primary">
                {t("node.mem")}
              </div>
              <div className="mt-0.5 text-[10px] text-secondary-foreground tabular-nums truncate w-full">
                {ramUsedText} / {ramTotalText}
              </div>
            </Link>

            <Link to={detailPath} className="flex flex-col items-center min-w-0 text-inherit">
              <div
                className="relative w-full max-w-[110px] aspect-square flex items-center justify-center"
                style={
                  {
                    "--ring-thickness": "5px",
                    "--ring-value": `${Math.max(0, Math.min(100, diskUsage))}`,
                    "--ring-color": getCfsmUsageColor(diskUsage),
                  } as CSSProperties
                }>
                <span className="absolute inset-0 rounded-full border-[5px] border-(--cfsm-track-bg)" />
                <span className="absolute inset-0 rounded-full cfsm-ring-progress" />
                <span className="relative z-10 text-[20px] font-bold text-primary tabular-nums">
                  {Math.round(isOnline ? diskUsage : 0)}%
                </span>
              </div>
              <div className="mt-2.5 text-[13px] font-bold text-primary">
                {t("node.disk")}
              </div>
              <div className="mt-0.5 text-[10px] text-secondary-foreground tabular-nums truncate w-full">
                {diskUsedText} / {diskTotalText}
              </div>
            </Link>
          </div>
        </div>

        <div className="mt-4 rounded-[6px] cfsm-sub-glass p-3 text-xs">
          <div className="flex items-center justify-between gap-2 pb-2">
            <span className="text-secondary-foreground">{t("node.network")}</span>
            <div className="flex items-center gap-3 font-medium tabular-nums">
              <span className="text-(--cfsm-green)">
                ↑ {stats ? formatBytes(stats.net_out, true) : t("node.notAvailable")}
              </span>
              <span className="text-(--cfsm-blue)">
                ↓ {stats ? formatBytes(stats.net_in, true) : t("node.notAvailable")}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 py-2 border-t border-(--cfsm-divider)">
            <span className="text-secondary-foreground">{t("node.load")}</span>
            <div className="flex items-center gap-3 text-secondary-foreground tabular-nums">
              {isOnline && stats ? (
                <>
                  <span>{stats.load.toFixed(2)}</span>
                  <span>{stats.load5.toFixed(2)}</span>
                  <span>{stats.load15.toFixed(2)}</span>
                </>
              ) : (
                <span>{t("node.notAvailable")}</span>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 py-2 border-t border-(--cfsm-divider)">
            <span className="text-secondary-foreground">
              {t("statsBar.traffic", { defaultValue: "总流量" })}
            </span>
            <div className="flex items-center gap-3 text-secondary-foreground tabular-nums">
              <span>
                ↓ {stats ? formatBytes(stats.net_total_down) : t("node.notAvailable")}
              </span>
              <span>
                ↑ {stats ? formatBytes(stats.net_total_up) : t("node.notAvailable")}
              </span>
            </div>
          </div>

          {showTraffic && (
            <div className="pt-2 border-t border-(--cfsm-divider)">
              <div className="flex items-center justify-between gap-2 mb-2 text-secondary-foreground tabular-nums">
                <span>{t("node.monthlyTraffic", { defaultValue: "月流量" })}</span>
                <span>
                  {limitText}
                  {trafficLimitEnabled && !trafficLimitInfinite
                    ? ` | ${trafficPercentage.toFixed(1)}%`
                    : ""}
                </span>
              </div>
              <div className="h-[5px] rounded-full overflow-hidden bg-(--cfsm-track-bg)">
                {trafficLimitEnabled && !trafficLimitInfinite ? (
                  <div
                    className="h-full rounded-full transition-[width] duration-200"
                    style={{
                      width: `${Math.max(0, Math.min(100, trafficPercentage))}%`,
                      backgroundColor: getCfsmUsageColor(trafficPercentage),
                    }}
                  />
                ) : (
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: "100%",
                      backgroundImage:
                        "linear-gradient(to right, #00d4aa, #4da6ff, #ffb870, #f85149)",
                    }}
                  />
                )}
              </div>
            </div>
          )}

          <MiniPingStrip node={node} stats={stats} variant="ring" />
        </div>
      </Card>
    );
  }

  return (
    <Card
      data-card-type="grid"
      className={cn(
        "cfsm-server-card flex flex-col justify-between p-3.5 text-[12px]",
        isConfirmedOffline &&
          "striped-bg-red-translucent-diagonal ring-2 ring-red-500/50"
      )}>
      <div>
        {renderHeaderAndMeta()}

        <Link to={detailPath} className="block text-inherit space-y-1 mb-2">
          <div className="flex items-center justify-between gap-2.5">
            <span className="w-9 shrink-0 font-medium text-primary">CPU</span>
            <div className="flex-1 flex items-center gap-2.5 min-w-0">
              <div className="flex-1 h-[4px] rounded-[2px] overflow-hidden bg-(--cfsm-track-bg)">
                <div
                  className="h-full rounded-[2px] transition-[width] duration-200"
                  style={{
                    width: `${Math.max(0, Math.min(100, cpuUsage))}%`,
                    backgroundColor: getCfsmUsageColor(cpuUsage),
                  }}
                />
              </div>
              <span className="w-[50px] shrink-0 text-right font-semibold text-secondary-foreground tabular-nums">
                {isOnline ? `${cpuUsage.toFixed(2)}%` : t("node.notAvailable")}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2.5">
            <span className="w-9 shrink-0 font-medium text-primary">
              {t("node.mem")}
            </span>
            <div className="flex-1 flex items-center gap-2.5 min-w-0">
              <div className="flex-1 h-[4px] rounded-[2px] overflow-hidden bg-(--cfsm-track-bg)">
                <div
                  className="h-full rounded-[2px] transition-[width] duration-200"
                  style={{
                    width: `${Math.max(0, Math.min(100, memUsage))}%`,
                    backgroundColor: getCfsmUsageColor(memUsage),
                  }}
                />
              </div>
              <span className="w-[50px] shrink-0 text-right font-semibold text-secondary-foreground tabular-nums">
                {isOnline ? `${memUsage.toFixed(2)}%` : t("node.notAvailable")}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2.5">
            <span className="w-9 shrink-0 font-medium text-primary">
              {t("node.disk")}
            </span>
            <div className="flex-1 flex items-center gap-2.5 min-w-0">
              <div className="flex-1 h-[4px] rounded-[2px] overflow-hidden bg-(--cfsm-track-bg)">
                <div
                  className="h-full rounded-[2px] transition-[width] duration-200"
                  style={{
                    width: `${Math.max(0, Math.min(100, diskUsage))}%`,
                    backgroundColor: getCfsmUsageColor(diskUsage),
                  }}
                />
              </div>
              <span className="w-[50px] shrink-0 text-right font-semibold text-secondary-foreground tabular-nums">
                {isOnline ? `${diskUsage.toFixed(2)}%` : t("node.notAvailable")}
              </span>
            </div>
          </div>

          {showTraffic && (
            <div className="flex items-center justify-between gap-2.5">
              <span className="w-9 shrink-0 font-medium text-primary">
                {t("node.use", { defaultValue: "用量" })}
              </span>
              <div className="flex-1 flex items-center gap-2.5 min-w-0">
                {trafficLimitEnabled && !trafficLimitInfinite ? (
                  <>
                    <div className="flex-1 h-[4px] rounded-[2px] overflow-hidden bg-(--cfsm-track-bg)">
                      <div
                        className="h-full rounded-[2px] transition-[width] duration-200"
                        style={{
                          width: `${Math.max(0, Math.min(100, trafficPercentage))}%`,
                          backgroundColor: getCfsmUsageColor(trafficPercentage),
                        }}
                      />
                    </div>
                    <span className="w-[50px] shrink-0 text-right font-semibold text-secondary-foreground tabular-nums">
                      {trafficPercentage.toFixed(2)}%
                    </span>
                  </>
                ) : (
                  <>
                    <div className="flex-1 h-[4px] rounded-[2px] overflow-hidden bg-(--cfsm-track-bg)">
                      <div
                        className="h-full rounded-[2px]"
                        style={{
                          width: "100%",
                          backgroundImage:
                            "linear-gradient(to right, #00d4aa, #4da6ff, #ffb870, #f85149)",
                        }}
                      />
                    </div>
                    <span className="w-[50px] shrink-0 text-right font-semibold text-secondary-foreground text-[17px] leading-none">
                      ∞
                    </span>
                  </>
                )}
              </div>
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-0.5">
            <span className="w-9 shrink-0 font-medium text-primary">
              {t("node.load")}
            </span>
            <div className="flex items-center justify-end gap-2 font-medium tabular-nums">
              {isOnline && stats ? (
                <>
                  <span className="text-(--cfsm-green)">{stats.load.toFixed(2)}</span>
                  <span className="text-primary">{stats.load5.toFixed(2)}</span>
                  <span className="text-(--cfsm-blue)">{stats.load15.toFixed(2)}</span>
                </>
              ) : (
                <span className="text-secondary-foreground">{t("node.notAvailable")}</span>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="w-9 shrink-0 font-medium text-primary">
              {t("node.network")}
            </span>
            <div className="flex items-center justify-end gap-2 font-medium tabular-nums">
              <span className="text-(--cfsm-green)">
                ▼ {stats ? formatBytes(stats.net_in, true) : t("node.notAvailable")}
              </span>
              <span className="text-(--cfsm-blue)">
                ▲ {stats ? formatBytes(stats.net_out, true) : t("node.notAvailable")}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="w-9 shrink-0 font-medium text-primary">
              {t("node.traffic")}
            </span>
            <div className="flex items-center justify-end gap-2 flex-wrap font-medium tabular-nums">
              <span className="text-(--cfsm-green)">
                ▼ {stats ? formatBytes(stats.net_total_down) : t("node.notAvailable")}
              </span>
              <span className="text-(--cfsm-blue)">
                ▲ {stats ? formatBytes(stats.net_total_up) : t("node.notAvailable")}
              </span>
              {showTraffic && trafficLimitEnabled && !trafficLimitInfinite && node.traffic_limit && (
                <span className="text-(--cfsm-yellow)">
                  / 📦 {formatBytes(node.traffic_limit)}
                </span>
              )}
            </div>
          </div>
        </Link>
      </div>

      <MiniPingStrip node={node} stats={stats} />
    </Card>
  );
};
