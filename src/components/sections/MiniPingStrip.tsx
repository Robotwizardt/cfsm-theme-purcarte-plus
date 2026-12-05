import { memo, useMemo } from "react";
import { Link } from "react-router-dom";
import { useAppConfig, useLocale } from "@/config/hooks";
import { useNodeData } from "@/contexts/NodeDataContext";
import { PROBE_NODE_DEFS, normalizeProbeValue } from "@/services/cfsmMapper";
import type { LatencyWindowPoint, ProbeValue } from "@/types/cfsm";
import type { NodeData } from "@/types/node";
import type { RpcNodeStatus } from "@/types/rpc";

const SERIES_COLORS = [
  "#3b82f6",
  "#10b981",
  "#f59e0b",
  "#ec4899",
  "#8b5cf6",
  "#06b6d4",
  "#ef4444",
  "#84cc16",
];

interface ProbeSeriesSummary {
  key: string;
  label: string;
  color: string;
  latestPing: ProbeValue;
  latestLoss: ProbeValue;
  points: Array<{ ts: number; value: ProbeValue }>;
}

function buildProbeSummaries(
  node: NodeData,
  stats: RpcNodeStatus | undefined,
  getLabel: (configKey: string, fallback: string) => string
): ProbeSeriesSummary[] {
  const pingWindow: LatencyWindowPoint[] = Array.isArray(node.pingWindow)
    ? node.pingWindow
    : [];
  const lossWindow: LatencyWindowPoint[] = Array.isArray(node.lossWindow)
    ? node.lossWindow
    : [];
  const lastWinPoint =
    pingWindow.length > 0 ? pingWindow[pingWindow.length - 1] : undefined;
  const lastLossPoint =
    lossWindow.length > 0 ? lossWindow[lossWindow.length - 1] : undefined;

  const summaries: ProbeSeriesSummary[] = [];

  PROBE_NODE_DEFS.forEach((def, index) => {
    const livePing = normalizeProbeValue(
      stats?.probe_metrics?.[def.pingField] ??
        node.probeMetrics?.[def.pingField] ??
        lastWinPoint?.[def.key]
    );
    const liveLoss = normalizeProbeValue(
      stats?.probe_metrics?.[def.lossField] ??
        node.probeMetrics?.[def.lossField] ??
        lastLossPoint?.[def.key]
    );

    const seriesPoints = pingWindow
      .map((pt) => ({
        ts: Number(pt.ts || 0),
        value: normalizeProbeValue(pt[def.key]),
      }))
      .filter((pt) => pt.value !== false);

    // 三态语义：false/未返回 表示未配置，不显示；null=超时、0=有效值
    const hasConfiguredHistory = seriesPoints.length > 0;
    const hasConfiguredLive = livePing !== false || liveLoss !== false;
    if (!hasConfiguredHistory && !hasConfiguredLive) {
      return;
    }

    summaries.push({
      key: def.key,
      label: getLabel(def.configKey, def.fallback),
      color: SERIES_COLORS[index % SERIES_COLORS.length],
      latestPing: livePing,
      latestLoss: liveLoss,
      points: seriesPoints.slice(-24),
    });
  });

  return summaries;
}

function formatPingBadge(val: ProbeValue, timeoutLabel: string): string {
  if (val === null) return timeoutLabel;
  if (val === false) return "--";
  return `${Math.round(val)}ms`;
}

function formatLossBadge(val: ProbeValue): string | null {
  if (val === false) return null;
  if (val === null) return "-";
  return `${Number(val.toFixed(1))}%`;
}

const MiniSparklineSvg = memo(
  ({
    points,
    color,
    height = 18,
    width = 72,
  }: {
    points: Array<{ ts: number; value: ProbeValue }>;
    color: string;
    height?: number;
    width?: number;
  }) => {
    if (!points.length) {
      return <svg width={width} height={height} className="opacity-20" />;
    }

    const numericValues = points
      .map((p) => p.value)
      .filter((v): v is number => typeof v === "number" && Number.isFinite(v));
    const maxVal = Math.max(10, ...numericValues);
    const minVal = numericValues.length ? Math.min(0, ...numericValues) : 0;
    const span = Math.max(1, maxVal - minVal);
    const padY = 2;
    const usableH = Math.max(4, height - padY * 2);
    const count = points.length;

    const segments: string[] = [];
    let currentPath: string[] = [];
    const timeoutDots: Array<{ x: number; y: number }> = [];

    points.forEach((pt, idx) => {
      const x = count === 1 ? width / 2 : (idx / (count - 1)) * (width - 2) + 1;
      if (typeof pt.value === "number" && Number.isFinite(pt.value)) {
        const ratio = (pt.value - minVal) / span;
        const y = padY + usableH - ratio * usableH;
        currentPath.push(`${currentPath.length === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`);
      } else {
        if (currentPath.length > 0) {
          segments.push(currentPath.join(" "));
          currentPath = [];
        }
        if (pt.value === null) {
          timeoutDots.push({ x, y: height - 3 });
        }
      }
    });

    if (currentPath.length > 0) {
      segments.push(currentPath.join(" "));
    }

    return (
      <svg
        width="100%"
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
        className="overflow-visible">
        {segments.map((d, idx) => (
          <path
            key={idx}
            d={d}
            fill="none"
            stroke={color}
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}
        {timeoutDots.map((dot, idx) => (
          <circle
            key={`t-${idx}`}
            cx={dot.x}
            cy={dot.y}
            r="1.6"
            fill="#ef4444"
          />
        ))}
      </svg>
    );
  }
);
MiniSparklineSvg.displayName = "MiniSparklineSvg";

export const MiniPingStrip = memo(
  ({
    node,
    stats,
    compact = false,
  }: {
    node: NodeData;
    stats?: RpcNodeStatus;
    compact?: boolean;
  }) => {
    const { siteConfig } = useAppConfig();
    const { cfsmSysConfig } = useNodeData();
    const { t } = useLocale();

    const showThreeNet = cfsmSysConfig?.show_three_net_details === true;
    const hasWindow = Array.isArray(node.pingWindow) && node.pingWindow.length > 0;

    const summaries = useMemo(() => {
      if (!showThreeNet || !hasWindow) return [];
      const getLabel = (configKey: string, fallback: string) =>
        String(
          (siteConfig as Record<string, unknown> | null)?.[configKey] ||
            (cfsmSysConfig as Record<string, unknown> | null)?.[configKey] ||
            fallback
        );
      return buildProbeSummaries(node, stats, getLabel);
    }, [showThreeNet, hasWindow, node, stats, siteConfig, cfsmSysConfig]);

    if (!showThreeNet || !hasWindow || summaries.length === 0) {
      return null;
    }

    const timeoutText = t("common.timeout", { defaultValue: "超时" });
    const lossText = t("ping.loss", { defaultValue: "丢包" });
    const visibleItems = summaries.slice(0, compact ? 4 : 8);
    const count = visibleItems.length;
    const gridColsClass =
      count === 1
        ? "grid-cols-1"
        : count === 3 || count === 5 || count === 6
          ? "grid-cols-3"
          : count >= 7
            ? "grid-cols-4"
            : "grid-cols-2";

    return (
      <div className="pt-2 border-t border-(--gray-a4)">
        <div className={`grid ${gridColsClass} gap-1.5`}>
          {visibleItems.map((item) => {
            const isTimeout = item.latestPing === null;
            const lossLabel = formatLossBadge(item.latestLoss);
            const hasLossAlert =
              typeof item.latestLoss === "number" && item.latestLoss > 0;

            return (
              <div
                key={item.key}
                className="flex flex-col gap-1 rounded-lg border border-(--gray-a4)/45 bg-(--gray-a2)/60 px-2 py-1.5 min-w-0">
                <div className="flex items-center justify-between gap-1 text-[11px] leading-none">
                  <span className="flex items-center gap-1 min-w-0 truncate text-secondary-foreground font-medium">
                    <span
                      className="inline-block size-1.5 rounded-full shrink-0"
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="truncate">{item.label}</span>
                  </span>
                  <span
                    className={`tabular-nums font-semibold shrink-0 ${
                      isTimeout ? "text-red-500" : "text-primary"
                    }`}>
                    {formatPingBadge(item.latestPing, timeoutText)}
                  </span>
                </div>
                {!compact && (
                  <>
                    <div className="h-[14px] w-full">
                      <MiniSparklineSvg
                        points={item.points}
                        color={item.color}
                        height={14}
                        width={84}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[10px] leading-none tabular-nums text-secondary-foreground/75">
                      <span>{lossText}</span>
                      <span className={hasLossAlert ? "text-amber-500 font-medium" : ""}>
                        {lossLabel ?? "--"}
                      </span>
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  }
);
MiniPingStrip.displayName = "MiniPingStrip";

export const MiniPingPreview = memo(
  ({ node, stats }: { node: NodeData; stats?: RpcNodeStatus }) => {
    const { siteConfig } = useAppConfig();
    const { cfsmSysConfig } = useNodeData();
    const { t } = useLocale();

    const showThreeNet = cfsmSysConfig?.show_three_net_details === true;
    const hasWindow = Array.isArray(node.pingWindow) && node.pingWindow.length > 0;

    const summaries = useMemo(() => {
      if (!showThreeNet || !hasWindow) return [];
      const getLabel = (configKey: string, fallback: string) =>
        String(
          (siteConfig as Record<string, unknown> | null)?.[configKey] ||
            (cfsmSysConfig as Record<string, unknown> | null)?.[configKey] ||
            fallback
        );
      return buildProbeSummaries(node, stats, getLabel);
    }, [showThreeNet, hasWindow, node, stats, siteConfig, cfsmSysConfig]);

    const detailUrl = `/server/${encodeURIComponent(node.uuid)}${
      node.apiIndex ? `?apiIndex=${node.apiIndex}` : ""
    }`;
    const timeoutText = t("common.timeout", { defaultValue: "超时" });

    return (
      <div className="rounded-lg border border-(--gray-a4) bg-(--gray-a2) p-3 space-y-3 text-left">
        <div className="flex items-center justify-between gap-2">
          <div className="text-sm font-semibold">
            {t("chart.networkLatency", { defaultValue: "网络延迟概览" })}
          </div>
          <Link
            to={detailUrl}
            className="text-xs text-blue-500 hover:text-blue-600 transition-colors">
            {t("node.viewDetailHistory", { defaultValue: "查看详细历史曲线 →" })}
          </Link>
        </div>

        {showThreeNet && hasWindow && summaries.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
            {summaries.map((item) => {
              const isTimeout = item.latestPing === null;
              const lossLabel = formatLossBadge(item.latestLoss);
              return (
                <div
                  key={item.key}
                  className="rounded-md border border-(--gray-a3) bg-background/40 p-2 space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-1.5 font-medium truncate">
                      <span
                        className="inline-block size-2 rounded-full shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      <span className="truncate">{item.label}</span>
                    </span>
                    <span
                      className={`tabular-nums font-semibold ${
                        isTimeout ? "text-red-500" : ""
                      }`}>
                      {formatPingBadge(item.latestPing, timeoutText)}
                    </span>
                  </div>
                  <div className="h-[24px] w-full">
                    <MiniSparklineSvg
                      points={item.points}
                      color={item.color}
                      height={24}
                      width={120}
                    />
                  </div>
                  <div className="flex justify-between text-[11px] text-secondary-foreground tabular-nums">
                    <span>{t("ping.loss", { defaultValue: "丢包" })}</span>
                    <span>{lossLabel ?? "--"}</span>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="text-xs text-secondary-foreground py-2">
            {t("ping.noWindowData", {
              defaultValue: "暂无三网延迟窗口数据，可进入详情页查看完整历史记录。",
            })}
          </div>
        )}
      </div>
    );
  }
);
MiniPingPreview.displayName = "MiniPingPreview";
