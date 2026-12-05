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

function getPingTextClass(val: ProbeValue): string {
  if (val === null) return "text-rose-600/90 dark:text-rose-400/90";
  if (typeof val !== "number") return "text-secondary-foreground";
  if (val < 100) return "text-emerald-700/85 dark:text-emerald-400/90";
  if (val < 180) return "text-sky-700/85 dark:text-sky-400/90";
  return "text-amber-600/90 dark:text-amber-400/90";
}

function getPingBarClass(val: number): string {
  if (val < 100) return "bg-emerald-500/60 dark:bg-emerald-400/60";
  if (val < 180) return "bg-sky-500/60 dark:bg-sky-400/60";
  return "bg-amber-500/70 dark:bg-amber-400/70";
}

function getLossTextClass(val: ProbeValue): string {
  if (val === null) return "text-rose-600/90 dark:text-rose-400/90";
  if (typeof val !== "number") return "text-secondary-foreground";
  if (val === 0) return "text-emerald-700/85 dark:text-emerald-400/90";
  if (val >= 100) return "text-rose-600/90 dark:text-rose-400/90";
  return "text-amber-600/90 dark:text-amber-400/90";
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
        <div className="pt-2 border-t border-(--gray-a4)">
          <div className={`grid ${compactCols} gap-1.5`}>
            {visibleItems.map((item) => (
              <div
                key={item.key}
                className="flex items-center justify-between gap-1 rounded-lg border border-(--gray-a4)/45 bg-(--gray-a2)/60 px-2 py-1 text-[11px] leading-none min-w-0">
                <span className="truncate text-secondary-foreground font-medium">
                  {item.label}
                </span>
                <span
                  className={`tabular-nums font-semibold shrink-0 ${getPingTextClass(
                    item.latestPing
                  )}`}>
                  {formatPingBadge(item.latestPing, timeoutText)}
                </span>
              </div>
            ))}
          </div>
        </div>
      );
    }

    return (
      <div className="pt-1">
        <div className="rounded-xl border border-white/45 dark:border-white/12 bg-white/28 dark:bg-white/[0.06] shadow-[inset_0_1px_0_rgba(255,255,255,0.45)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] px-2.5 py-2 space-y-1.5">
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
              <div
                key={item.key}
                className="grid grid-cols-2 gap-3 items-end min-w-0">
                <div className="min-w-0">
                  <div className="flex items-center justify-between gap-1 text-[11px] leading-tight mb-1">
                    <span className="truncate text-secondary-foreground font-medium">
                      {item.label}
                    </span>
                    <span
                      className={`tabular-nums font-medium shrink-0 ${getPingTextClass(
                        item.latestPing
                      )}`}>
                      {formatPingBadge(item.latestPing, timeoutText)}
                    </span>
                  </div>
                  <div className="flex items-end gap-[2px] h-1.5">
                    {pingSamples.map((pt, idx) =>
                      typeof pt.value === "number" ? (
                        <span
                          key={`${item.key}-p-${idx}`}
                          className={`flex-1 max-w-[4px] min-w-[2px] h-full rounded-[1.5px] ${getPingBarClass(
                            pt.value
                          )}`}
                        />
                      ) : (
                        <span
                          key={`${item.key}-p-${idx}`}
                          className="flex-1 max-w-[4px] min-w-[2px] h-[2px] rounded-full bg-rose-500/75"
                        />
                      )
                    )}
                  </div>
                </div>

                <div className="min-w-0">
                  <div className="flex items-center justify-end text-[11px] leading-tight mb-1">
                    <span
                      className={`tabular-nums font-medium ${getLossTextClass(
                        item.latestLoss
                      )}`}>
                      {lossLabel ?? "--"}
                    </span>
                  </div>
                  <div className="flex items-end justify-end gap-[2px] h-1.5">
                    {lossSamples.map((pt, idx) => {
                      const isLossFail =
                        pt.value === null ||
                        (typeof pt.value === "number" && pt.value >= 100);
                      const isLossWarn =
                        typeof pt.value === "number" &&
                        pt.value > 0 &&
                        pt.value < 100;
                      return (
                        <span
                          key={`${item.key}-l-${idx}`}
                          className={
                            isLossFail
                              ? "flex-1 max-w-[4px] min-w-[2px] h-[2px] rounded-full bg-rose-500/75"
                              : isLossWarn
                                ? "flex-1 max-w-[4px] min-w-[2px] h-full rounded-[1.5px] bg-amber-500/70 dark:bg-amber-400/70"
                                : "flex-1 max-w-[4px] min-w-[2px] h-full rounded-[1.5px] bg-emerald-500/60 dark:bg-emerald-400/60"
                          }
                        />
                      );
                    })}
                  </div>
                </div>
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
