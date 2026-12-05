import { useNavigate } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useNodeCommons } from "@/hooks/useNodeCommons";
import { useLocale } from "@/config/hooks";
import type { NodeData } from "@/types/node";
import { formatBytes, formatLastSeen, getOSImage, resolveRegionCode } from "@/utils";
import Flag from "./Flag";

interface NodeTableProps {
  nodes: NodeData[];
  enableSwap: boolean;
  enableListItemProgressBar: boolean;
  selectTrafficProgressStyle: "compact" | "linear" | "circular";
}

function getCfsmUsageColor(percent: number): string {
  const p = Math.max(0, Math.min(100, percent));
  if (p >= 95) return "var(--cfsm-red)";
  if (p >= 80) return "var(--cfsm-yellow)";
  if (p >= 50) return "var(--cfsm-blue)";
  return "var(--cfsm-green)";
}

export const NodeTable = ({ nodes }: NodeTableProps) => {
  const { t } = useLocale();

  return (
    <Card className="overflow-hidden p-0">
      <ScrollArea className="w-full" showHorizontalScrollbar>
        <div className="node-live-surface min-w-[980px]">
          <table className="w-full border-collapse text-[11px] text-primary">
            <thead>
              <tr className="cfsm-sub-glass border-x-0 border-t-0 text-left font-semibold tracking-wider text-primary">
                <th className="w-8 py-2 px-2" />
                <th className="py-2 px-2 whitespace-nowrap">
                  {t("table.hostname", { defaultValue: "主机名" })}
                </th>
                <th className="py-2 px-2 whitespace-nowrap">
                  {t("table.region", { defaultValue: "地区" })}
                </th>
                <th className="py-2 px-2 whitespace-nowrap">
                  {t("table.osArch", { defaultValue: "系统/架构" })}
                </th>
                <th className="py-2 px-2 whitespace-nowrap">CPU</th>
                <th className="py-2 px-2 whitespace-nowrap">{t("node.mem")}</th>
                <th className="py-2 px-2 whitespace-nowrap">{t("node.disk")}</th>
                <th className="py-2 px-2 whitespace-nowrap">
                  {t("node.use", { defaultValue: "用量" })}
                </th>
                <th className="py-2 px-2 whitespace-nowrap w-[110px]">TCP/UDP</th>
                <th className="py-2 px-2 whitespace-nowrap w-[95px]">
                  {t("table.download", { defaultValue: "下载" })}
                </th>
                <th className="py-2 px-2 whitespace-nowrap w-[95px]">
                  {t("table.upload", { defaultValue: "上传" })}
                </th>
                <th className="py-2 px-2 whitespace-nowrap w-[75px]">
                  {t("table.update", { defaultValue: "更新" })}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-(--cfsm-divider)">
              {nodes.map((node) => (
                <NodeTableRow
                  key={`${node.apiIndex ?? 0}:${node.uuid}`}
                  node={node}
                />
              ))}
            </tbody>
          </table>
        </div>
      </ScrollArea>
    </Card>
  );
};

const NodeTableRow = ({ node }: { node: NodeData }) => {
  const navigate = useNavigate();
  const {
    stats,
    isOnline,
    cpuUsage,
    memUsage,
    diskUsage,
    trafficPercentage,
    trafficLimitEnabled,
    trafficLimitInfinite,
    showTraffic,
  } = useNodeCommons(node);
  const { t } = useLocale();

  const detailPath = `/server/${encodeURIComponent(node.uuid)}${
    node.apiIndex ? `?apiIndex=${node.apiIndex}` : ""
  }`;
  const regionCode = resolveRegionCode(node.region || "");
  const osLabel = (node.os || "").split(" ")[0] || "--";

  return (
    <tr
      onClick={() => navigate(detailPath)}
      className="cursor-pointer transition-colors hover:bg-white/25 dark:hover:bg-white/[0.06] tabular-nums">
      <td className="py-2 px-2 text-center">
        <span
          className="inline-block size-2 rounded-full"
          style={{
            backgroundColor: isOnline ? "var(--cfsm-green)" : "var(--cfsm-red)",
          }}
        />
      </td>
      <td className="py-2 px-2 font-bold max-w-[180px] truncate">{node.name}</td>
      <td className="py-2 px-2 whitespace-nowrap">
        <span className="inline-flex items-center gap-1.5">
          <Flag flag={node.region} size="3.5" apiIndex={node.apiIndex} />
          <span>{regionCode}</span>
        </span>
      </td>
      <td className="py-2 px-2 whitespace-nowrap">
        <span className="inline-flex items-center gap-1.5">
          <img
            src={getOSImage(node.os, node.apiIndex)}
            alt={node.os}
            className="w-3.5 h-3.5 object-contain shrink-0"
            loading="lazy"
          />
          <span>
            {osLabel} / {node.arch || "--"}
          </span>
        </span>
      </td>
      <td className="py-2 px-2 whitespace-nowrap">
        <div className="flex items-center gap-1.5">
          <div className="w-12 h-[4px] rounded-[2px] overflow-hidden bg-(--cfsm-track-bg)">
            <div
              className="h-full rounded-[2px]"
              style={{
                width: `${Math.max(0, Math.min(100, cpuUsage))}%`,
                backgroundColor: getCfsmUsageColor(cpuUsage),
              }}
            />
          </div>
          <span className="w-10 text-right">
            {isOnline ? `${cpuUsage.toFixed(1)}%` : t("node.notAvailable")}
          </span>
        </div>
      </td>
      <td className="py-2 px-2 whitespace-nowrap">
        <div className="flex items-center gap-1.5">
          <div className="w-12 h-[4px] rounded-[2px] overflow-hidden bg-(--cfsm-track-bg)">
            <div
              className="h-full rounded-[2px]"
              style={{
                width: `${Math.max(0, Math.min(100, memUsage))}%`,
                backgroundColor: getCfsmUsageColor(memUsage),
              }}
            />
          </div>
          <span className="w-11 text-right">
            {isOnline ? `${memUsage.toFixed(2)}%` : t("node.notAvailable")}
          </span>
        </div>
      </td>
      <td className="py-2 px-2 whitespace-nowrap">
        <div className="flex items-center gap-1.5">
          <div className="w-12 h-[4px] rounded-[2px] overflow-hidden bg-(--cfsm-track-bg)">
            <div
              className="h-full rounded-[2px]"
              style={{
                width: `${Math.max(0, Math.min(100, diskUsage))}%`,
                backgroundColor: getCfsmUsageColor(diskUsage),
              }}
            />
          </div>
          <span className="w-11 text-right">
            {isOnline ? `${diskUsage.toFixed(2)}%` : t("node.notAvailable")}
          </span>
        </div>
      </td>
      <td className="py-2 px-2 whitespace-nowrap">
        {showTraffic && trafficLimitEnabled && !trafficLimitInfinite ? (
          <div className="flex items-center gap-1.5">
            <div className="w-12 h-[4px] rounded-[2px] overflow-hidden bg-(--cfsm-track-bg)">
              <div
                className="h-full rounded-[2px]"
                style={{
                  width: `${Math.max(0, Math.min(100, trafficPercentage))}%`,
                  backgroundColor: getCfsmUsageColor(trafficPercentage),
                }}
              />
            </div>
            <span className="w-10 text-right">{trafficPercentage.toFixed(1)}%</span>
          </div>
        ) : (
          <span className="text-secondary-foreground">-</span>
        )}
      </td>
      <td className="py-2 px-2 whitespace-nowrap font-bold">
        {stats ? `${stats.connections ?? 0} / ${stats.connections_udp ?? 0}` : "-"}
      </td>
      <td className="py-2 px-2 whitespace-nowrap">
        {stats ? formatBytes(stats.net_in, true) : t("node.notAvailable")}
      </td>
      <td className="py-2 px-2 whitespace-nowrap">
        {stats ? formatBytes(stats.net_out, true) : t("node.notAvailable")}
      </td>
      <td className="py-2 px-2 whitespace-nowrap text-secondary-foreground">
        {stats?.time ? formatLastSeen(stats.time, t) : t("node.notAvailable")}
      </td>
    </tr>
  );
};
