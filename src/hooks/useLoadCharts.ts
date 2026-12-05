import { useMemo } from "react";
import type {
  HistoryRecord,
  LoadHistoryResponse,
  NodeData,
} from "@/types/node";
import {
  calculateAutoMaxPoints,
  lttbDownsamplePreservingGaps,
} from "@/utils/downsample";
import {
  insertAdaptiveSeriesGapRows,
  resolveHistoryBounds,
  type HistoryBounds,
} from "@/utils/RecordHelper";

const HISTORY_NUMERIC_KEYS: Array<keyof HistoryRecord> = [
  "cpu",
  "gpu",
  "ram",
  "ram_total",
  "swap",
  "swap_total",
  "load",
  "temp",
  "disk",
  "disk_total",
  "net_in",
  "net_out",
  "net_total_up",
  "net_total_down",
  "process",
  "connections",
  "connections_udp",
  "disk_read_bps",
  "disk_write_bps",
  "disk_read_iops",
  "disk_write_iops",
  "disk_await_ms",
  "disk_util",
];

const toFiniteNumber = (value: unknown): number | null => {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
};

const normalizeHistoryRecord = (record: HistoryRecord): HistoryRecord => {
  const normalized: Record<string, unknown> = { ...record };
  for (const key of HISTORY_NUMERIC_KEYS) {
    normalized[key] = toFiniteNumber(record[key]);
  }
  return normalized as unknown as HistoryRecord;
};

const createEmptyHistoryRecord = (
  client: string,
  time: number
): HistoryRecord => {
  const record: Record<string, unknown> = {
    client,
    time: new Date(time).toISOString(),
  };
  for (const key of HISTORY_NUMERIC_KEYS) record[key] = null;
  return record as unknown as HistoryRecord;
};

export const useLoadCharts = (
  node: NodeData | null,
  hours: number,
  loadHistory: LoadHistoryResponse | null,
  loading: boolean,
  error: string | null
) => {
  const historicalData = useMemo(
    () => (loadHistory?.records || []).map(normalizeHistoryRecord),
    [loadHistory]
  );

  const isDataEmpty = useMemo(
    () =>
      !historicalData.some((record) =>
        HISTORY_NUMERIC_KEYS.some((key) => {
          const value = record[key];
          return typeof value === "number" && Number.isFinite(value);
        })
      ),
    [historicalData]
  );

  const historyBounds: HistoryBounds | null = useMemo(() => {
    const anchorEnd = loadHistory?.to
      ? new Date(loadHistory.to).getTime()
      : Date.now();
    return resolveHistoryBounds(
      hours,
      null,
      loadHistory,
      Number.isFinite(anchorEnd) ? anchorEnd : Date.now()
    );
  }, [hours, loadHistory]);

  const chartData = useMemo(() => {
    const mappedData = historicalData.map((record) => ({
      ...record,
      time: new Date(record.time).getTime(),
    }));

    const sortedData = mappedData
      .filter((d) => Number.isFinite(d.time))
      .sort((a, b) => a.time - b.time);

    const bounds = historyBounds;
    const boundedData = bounds
      ? sortedData.filter((d) => d.time >= bounds.start && d.time <= bounds.end)
      : sortedData;
    const stringifiedData = boundedData.map((d) => ({
      ...d,
      time: new Date(d.time).toISOString(),
    })) as HistoryRecord[];

    if (bounds) {
      const client = node?.uuid || stringifiedData[0]?.client || "";
      const timestamps = new Set(boundedData.map((item) => item.time));
      if (!timestamps.has(bounds.start)) {
        stringifiedData.push(createEmptyHistoryRecord(client, bounds.start));
      }
      if (!timestamps.has(bounds.end)) {
        stringifiedData.push(createEmptyHistoryRecord(client, bounds.end));
      }
      stringifiedData.sort(
        (a, b) => new Date(a.time).getTime() - new Date(b.time).getTime()
      );
    }

    const fallbackIntervalMs =
      hours > 120 ? 60 * 60_000 : hours > 4 ? 15 * 60_000 : 60_000;
    return insertAdaptiveSeriesGapRows(
      stringifiedData,
      HISTORY_NUMERIC_KEYS as string[],
      fallbackIntervalMs
    )
      .map((d) => ({ ...d, time: new Date(d.time!).getTime() }))
      .filter((d) => Number.isFinite(d.time));
  }, [historicalData, hours, node?.uuid, historyBounds]);

  const sampledChartData = useMemo(() => {
    if (chartData.length === 0) return chartData;

    const maxPoints = calculateAutoMaxPoints(
      chartData.length,
      HISTORY_NUMERIC_KEYS.length
    );
    if (maxPoints <= 0 || chartData.length <= maxPoints) return chartData;

    return lttbDownsamplePreservingGaps(
      chartData,
      maxPoints,
      HISTORY_NUMERIC_KEYS as string[]
    );
  }, [chartData]);

  const memoryChartData = useMemo(() => {
    return sampledChartData.map((item) => ({
      ...item,
      ram:
        typeof item.ram === "number" && Number.isFinite(item.ram)
          ? (item.ram / (node?.mem_total || 1)) * 100
          : null,
      ram_raw: item.ram,
      swap:
        typeof item.swap === "number" && Number.isFinite(item.swap)
          ? (item.swap / (node?.swap_total || 1)) * 100
          : null,
      swap_raw: item.swap,
    }));
  }, [sampledChartData, node?.mem_total, node?.swap_total]);

  return {
    loading,
    error,
    chartData: sampledChartData,
    memoryChartData,
    isDataEmpty,
    historyBounds,
  };
};
