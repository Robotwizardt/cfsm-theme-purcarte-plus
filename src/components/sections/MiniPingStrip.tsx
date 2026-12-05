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
  lossPoints: Array<{ ts: number; value: ProbeValue }>;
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

    const seriesLossPoints = lossWindow
      .map((pt) => ({
        ts: Number(pt.ts || 0),
        value: normalizeProbeValue(pt[def.key]),
      }))
      .filter((pt) => pt.value !== false);

    // 三态语义：false/未返回 表示未配置，不显示；null=超时、0=有效值
    const hasConfiguredHistory =
      seriesPoints.length > 0 || seriesLossPoints.length > 0;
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
      lossPoints: seriesLossPoints.slice(-24),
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

function getPingColor(val: ProbeValue): string {
  if (val === null || val === false) return "var(--cfsm-red)";
  if (val < 100) return "var(--cfsm-green)";
  if (val < 180) return "var(--cfsm-blue)";
  if (val < 260) return "var(--cfsm-yellow)";
  return "var(--cfsm-red)";
}

function getLossColor(val: ProbeValue): string {
  if (val === null || val === false) return "var(--cfsm-red)";
  if (val <= 0) return "var(--cfsm-green)";
  if (val < 5) return "var(--cfsm-blue)";
  if (val < 20) return "var(--cfsm-yellow)";
  return "var(--cfsm-red)";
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
    variant = "bar",
  }: {
    node: NodeData;
    stats?: RpcNodeStatus;
    compact?: boolean;
    variant?: "bar" | "ring";
  }) => {
    const { siteConfig } = useAppConfig();
    const { cfsmSysConfig } = useNodeData();
    const { t } = useLocale();

    const showThreeNet = cfsmSysConfig?.show_three_net_details === true;

    const summaries = useMemo(() => {
      if (!showThreeNet) return [];
      const getLabel = (configKey: string, fallback: string) =>
        String(
          (siteConfig as Record<string, unknown> | null)?.[configKey] ||
            (cfsmSysConfig as Record<string, unknown> | null)?.[configKey] ||
            fallback
        );
      return buildProbeSummaries(node, stats, getLabel);
    }, [showThreeNet, node, stats, siteConfig, cfsmSysConfig]);

    if (!showThreeNet || summaries.length === 0) {
      return null;
    }

    const timeoutText = t("common.timeout", { defaultValue: "超时" });
    const visibleItems = summaries.slice(0, compact ? 4 : 8);

    if (compact) {
      const compactCols =
        visibleItems.length === 1
          ? "grid-cols-1"
          : visibleItems.length === 3
            ? "grid-cols-3"
            : "grid-cols-2";
      return (
        <div className="pt-2 border-t border-(--cfsm-divider)">
          <div className={`grid ${compactCols} gap-1.5`}>
            {visibleItems.map((item) => (
              <div
                key={item.key}
                className="flex items-center justify-between gap-1 rounded-[4px] cfsm-sub-glass px-2 py-1 text-[11px] leading-none min-w-0">
                <span className="truncate text-secondary-foreground font-medium">
                  {item.label}
                </span>
                <span
                  className="tabular-nums font-semibold shrink-0"
                  style={{ color: getPingColor(item.latestPing) }}>
                  {formatPingBadge(item.latestPing, timeoutText)}
                </span>
              </div>
            ))}
          </div>
        </div>
      );
    }

    return (
      <div
        className={
          variant === "ring"
            ? "mt-3 pt-2.5 border-t border-(--cfsm-divider)"
            : "rounded-[6px] cfsm-sub-glass p-2 mt-2"
        }>
        <div className="grid grid-cols-2 gap-[18px]">
          <div className="flex flex-col gap-[7px] min-w-0">
            {visibleItems.map((item) => {
              const pingSamples =
                item.points.length > 0
                  ? item.points.slice(-20)
                  : item.latestPing !== false
                    ? [{ ts: 0, value: item.latestPing }]
                    : [];
              return (
                <div key={`p-${item.key}`} className="flex flex-col gap-[3px] min-w-0">
                  <div className="flex items-baseline justify-between gap-1.5 min-w-0">
                    <span className="truncate text-[10.5px] font-semibold text-secondary-foreground">
                      {item.label}
                    </span>
                    <span
                      className="shrink-0 text-[11.5px] font-bold tabular-nums whitespace-nowrap"
                      style={{ color: getPingColor(item.latestPing) }}>
                      {formatPingBadge(item.latestPing, timeoutText)}
                    </span>
                  </div>
                  <div className="flex items-end gap-[2px] h-[11px] min-w-0">
                    {pingSamples.map((pt, idx) => {
                      const measured = typeof pt.value === "number";
                      return (
                        <span
                          key={`${item.key}-p-${idx}`}
                          className="flex-1 min-w-[2px] rounded-[2px]"
                          style={{
                            height: measured ? "84%" : "25%",
                            backgroundColor: getPingColor(pt.value),
                            opacity: measured ? 0.9 : 0.52,
                          }}
                        />
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-col gap-[7px] min-w-0">
            {visibleItems.map((item) => {
              const pingSamples =
                item.points.length > 0
                  ? item.points.slice(-20)
                  : item.latestPing !== false
                    ? [{ ts: 0, value: item.latestPing }]
                    : [];
              const fallbackLossSamples =
                pingSamples.length > 0
                  ? pingSamples.map((pt) => ({
                      ts: pt.ts,
                      value: (pt.value === null ? 100 : 0) as ProbeValue,
                    }))
                  : item.latestLoss !== false
                    ? [{ ts: 0, value: item.latestLoss }]
                    : [];
              const lossSamples = (
                item.lossPoints.length > 0 ? item.lossPoints : fallbackLossSamples
              ).slice(-20);
              const lossLabel = formatLossBadge(item.latestLoss);

              return (
                <div key={`l-${item.key}`} className="flex flex-col gap-[3px] min-w-0">
                  <div className="flex items-baseline justify-end min-w-0">
                    <span
                      className="shrink-0 text-[11.5px] font-bold tabular-nums whitespace-nowrap"
                      style={{ color: getLossColor(item.latestLoss) }}>
                      {lossLabel ?? "--"}
                    </span>
                  </div>
                  <div className="flex items-end justify-end gap-[2px] h-[11px] min-w-0">
                    {lossSamples.map((pt, idx) => {
                      const hasLoss = typeof pt.value === "number";
                      return (
                        <span
                          key={`${item.key}-l-${idx}`}
                          className="flex-1 min-w-[2px] rounded-[2px]"
                          style={{
                            height: hasLoss ? "84%" : "25%",
                            backgroundColor: getLossColor(pt.value),
                            opacity: hasLoss ? 0.9 : 0.52,
                          }}
                        />
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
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

    const summaries = useMemo(() => {
      if (!showThreeNet) return [];
      const getLabel = (configKey: string, fallback: string) =>
        String(
          (siteConfig as Record<string, unknown> | null)?.[configKey] ||
            (cfsmSysConfig as Record<string, unknown> | null)?.[configKey] ||
            fallback
        );
      return buildProbeSummaries(node, stats, getLabel);
    }, [showThreeNet, node, stats, siteConfig, cfsmSysConfig]);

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

        {showThreeNet && summaries.length > 0 ? (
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
