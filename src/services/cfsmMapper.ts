import type {
  CfsmBatchSample,
  CfsmHistoryRow,
  CfsmServer,
  CfsmSiteConfig,
  DiskIoMetrics,
  GpuInfoItem,
  ProbeValue,
} from "@/types/cfsm";
import type {
  HistoryRecord,
  LoadHistoryResponse,
  NodeData,
  PingHistoryRecord,
  PingHistoryResponse,
  PingTask,
} from "@/types/node";
import type { RpcNodeStatus } from "@/types/rpc";

export const ONLINE_THRESHOLD_MS = 300_000;

export const PROBE_NODE_DEFS = [
  { key: "ct", pingField: "ping_ct", lossField: "loss_ct", configKey: "custom_ct_name", fallback: "电信" },
  { key: "cu", pingField: "ping_cu", lossField: "loss_cu", configKey: "custom_cu_name", fallback: "联通" },
  { key: "cm", pingField: "ping_cm", lossField: "loss_cm", configKey: "custom_cm_name", fallback: "移动" },
  { key: "bd", pingField: "ping_bd", lossField: "loss_bd", configKey: "custom_bd_name", fallback: "BGP" },
  { key: "node_1", pingField: "ping_node_1", lossField: "loss_node_1", configKey: "node_1_name", fallback: "Node 1" },
  { key: "node_2", pingField: "ping_node_2", lossField: "loss_node_2", configKey: "node_2_name", fallback: "Node 2" },
  { key: "node_3", pingField: "ping_node_3", lossField: "loss_node_3", configKey: "node_3_name", fallback: "Node 3" },
  { key: "node_4", pingField: "ping_node_4", lossField: "loss_node_4", configKey: "node_4_name", fallback: "Node 4" },
] as const;

const DISK_IO_FIELDS = [
  "read_bps",
  "write_bps",
  "read_iops",
  "write_iops",
  "await_ms",
  "util",
] as const;

export function normalizeTimestampMs(value: unknown): number {
  if (value === null || value === undefined || value === "") return 0;
  const num = Number(value);
  if (Number.isFinite(num) && num > 0) {
    return num < 10_000_000_000 ? num * 1000 : num;
  }
  const parsed = Date.parse(String(value));
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

export function isCfsmServerOnline(
  lastUpdatedMs: number,
  now = Date.now()
): boolean {
  return lastUpdatedMs > 0 && now - lastUpdatedMs < ONLINE_THRESHOLD_MS;
}

export function mibToBytes(value: unknown): number {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return num * 1024 * 1024;
}

export function parseCfsmPrice(raw: unknown): number {
  if (raw === null || raw === undefined) return 0;
  const text = String(raw).trim();
  if (!text) return 0;
  const num = Number.parseFloat(text);
  if (!Number.isFinite(num)) return 0;
  if (num === -1 || num === 0) return -1;
  return num > 0 ? num : 0;
}

export function parseBillingCycleDays(raw: unknown): number {
  const text = String(raw ?? "").trim().toLowerCase();
  const map: Record<string, number> = {
    month: 30,
    monthly: 30,
    quarter: 90,
    quarterly: 90,
    half_year: 180,
    "half-year": 180,
    year: 365,
    yearly: 365,
    two_years: 730,
    three_years: 1095,
    four_years: 1460,
    five_years: 1825,
  };
  if (text in map) return map[text];
  const parsed = Number.parseInt(text, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 30;
}

export function mapTrafficCalcType(
  raw: unknown
): "sum" | "max" | "min" | "up" | "down" {
  const text = String(raw ?? "total").trim().toLowerCase();
  if (text === "dl" || text === "down") return "down";
  if (text === "ul" || text === "up") return "up";
  if (text === "max") return "max";
  return "sum";
}

export function parseTrafficLimitBytes(limitGb: unknown): number | undefined {
  const num = Number.parseFloat(String(limitGb ?? ""));
  if (!Number.isFinite(num) || num <= 0) return undefined;
  return num * 1024 * 1024 * 1024;
}

export function parseLoadAvg(raw: unknown): [number, number, number] {
  const text = String(raw ?? "").trim();
  if (!text) return [0, 0, 0];
  const parts = text.split(/\s+/);
  return [
    Number.parseFloat(parts[0] || "0") || 0,
    Number.parseFloat(parts[1] || "0") || 0,
    Number.parseFloat(parts[2] || "0") || 0,
  ];
}

export function computeUptimeSeconds(
  bootTime: unknown,
  nowMs = Date.now()
): number {
  const bootMs = normalizeTimestampMs(bootTime);
  if (!bootMs || bootMs > nowMs) return 0;
  return Math.max(0, Math.floor((nowMs - bootMs) / 1000));
}

export function parseGpuInfo(raw: unknown): GpuInfoItem[] {
  let list: unknown = raw;
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed || trimmed === "null") return [];
    try {
      list = JSON.parse(trimmed);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(list)) return [];
  const items: GpuInfoItem[] = [];
  for (const entry of list) {
    if (!entry || typeof entry !== "object") continue;
    const obj = entry as Record<string, unknown>;
    const name = String(obj.name ?? "").trim();
    if (!name) continue;
    const infoNum =
      obj.info === null || obj.info === undefined || obj.info === ""
        ? null
        : Number(obj.info);
    items.push({
      id: obj.id !== undefined ? String(obj.id) : undefined,
      name,
      info: infoNum !== null && Number.isFinite(infoNum) ? infoNum : null,
    });
  }
  return items;
}

export function parseDiskIo(source: unknown): DiskIoMetrics | undefined {
  if (!source || typeof source !== "object" || Array.isArray(source)) {
    return undefined;
  }
  const disk = (source as Record<string, unknown>).disk;
  if (!disk || typeof disk !== "object" || Array.isArray(disk)) {
    return undefined;
  }
  const diskObj = disk as Record<string, unknown>;
  const hasValid = DISK_IO_FIELDS.some((field) => {
    if (!Object.prototype.hasOwnProperty.call(diskObj, field)) return false;
    const val = diskObj[field];
    if (val === null || val === undefined || val === "") return false;
    return Number.isFinite(Number(val));
  });
  if (!hasValid) return undefined;

  const toNum = (val: unknown) => {
    if (val === null || val === undefined || val === "") return 0;
    const n = Number(val);
    return Number.isFinite(n) ? n : 0;
  };

  return {
    read_bps: toNum(diskObj.read_bps),
    write_bps: toNum(diskObj.write_bps),
    read_iops: toNum(diskObj.read_iops),
    write_iops: toNum(diskObj.write_iops),
    await_ms: toNum(diskObj.await_ms),
    util: toNum(diskObj.util),
  };
}

export function normalizeProbeValue(value: unknown): ProbeValue {
  if (value === false || value === "false" || value === undefined) return false;
  if (value === null || value === "") return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

function extractProbeMetrics(
  source: Partial<CfsmServer>
): Record<string, ProbeValue> {
  const out: Record<string, ProbeValue> = {};
  for (const def of PROBE_NODE_DEFS) {
    out[def.pingField] = normalizeProbeValue(
      (source as Record<string, unknown>)[def.pingField]
    );
    out[def.lossField] = normalizeProbeValue(
      (source as Record<string, unknown>)[def.lossField]
    );
  }
  return out;
}

function normalizeFlagReachability(val: unknown): "0" | "1" {
  const s = String(val ?? "").trim().toLowerCase();
  return s && s !== "0" && s !== "false" ? "1" : "0";
}

export function mapCfsmServerToNodeData(
  server: CfsmServer,
  apiIndex = 0
): NodeData {
  const gpuList = parseGpuInfo(server.gpu_info);
  const gpuNames = [...new Set(gpuList.map((g) => g.name))];
  const lastUpdatedMs = normalizeTimestampMs(
    server.last_updated ?? server.report_timestamp ?? server.timestamp
  );
  const diskIo = parseDiskIo(server);

  return {
    uuid: String(server.id),
    name: String(server.name || server.id),
    cpu_name: String(server.cpu_info || ""),
    virtualization: "",
    arch: String(server.arch || ""),
    cpu_cores: Number.parseInt(String(server.cpu_cores ?? 0), 10) || 0,
    os: String(server.os || ""),
    kernel_version: String(server.kernel_version || ""),
    gpu_name: gpuNames.join(", "),
    region: String(server.region || ""),
    mem_total: mibToBytes(server.ram_total),
    swap_total: mibToBytes(server.swap_total),
    disk_total: mibToBytes(server.disk_total),
    weight: Number(server.sort_order ?? 0) || 0,
    price: parseCfsmPrice(server.price),
    billing_cycle: parseBillingCycleDays(server.billing_cycle),
    currency: String(server.currency || "¥"),
    expired_at: server.expire_date ? String(server.expire_date) : null,
    auto_renewal: String(server.auto_renewal ?? "0") === "1",
    group: String(server.server_group || ""),
    tags: String(server.tags || ""),
    public_remark: "",
    hidden: String(server.is_hidden ?? "0") === "1",
    traffic_limit: parseTrafficLimitBytes(server.traffic_limit),
    traffic_limit_type: mapTrafficCalcType(server.traffic_calc_type),
    created_at: "",
    updated_at: lastUpdatedMs ? new Date(lastUpdatedMs).toISOString() : "",
    apiIndex,
    source: server.source,
    ip_v4: normalizeFlagReachability(server.ip_v4),
    ip_v6: normalizeFlagReachability(server.ip_v6),
    pingWindow: Array.isArray(server.ping) ? server.ping : [],
    lossWindow: Array.isArray(server.loss) ? server.loss : [],
    diskIo,
    gpuList,
    probeMetrics: extractProbeMetrics(server),
    netRxTotal: Number.parseFloat(String(server.net_rx ?? 0)) || 0,
    netTxTotal: Number.parseFloat(String(server.net_tx ?? 0)) || 0,
    agentVersion: server.agent_version,
    cfsmRaw: server,
  };
}

export function mapCfsmServerToLiveStatus(
  server: CfsmServer,
  nowMs = Date.now()
): RpcNodeStatus {
  const lastUpdatedMs = normalizeTimestampMs(
    server.last_updated ?? server.report_timestamp ?? server.timestamp
  );
  const [load1, load5, load15] = parseLoadAvg(server.load_avg);
  const gpuList = parseGpuInfo(server.gpu_info);
  const validGpus = gpuList.filter(
    (g) => typeof g.info === "number" && Number.isFinite(g.info)
  );
  const gpuAvg =
    validGpus.length > 0
      ? validGpus.reduce((acc, g) => acc + (g.info || 0), 0) / validGpus.length
      : 0;

  const netRxMonthly = Number.parseFloat(String(server.net_rx_monthly ?? "")) || 0;
  const netTxMonthly = Number.parseFloat(String(server.net_tx_monthly ?? "")) || 0;
  const netRxTotal = Number.parseFloat(String(server.net_rx ?? 0)) || 0;
  const netTxTotal = Number.parseFloat(String(server.net_tx ?? 0)) || 0;

  return {
    client: String(server.id),
    time: lastUpdatedMs ? new Date(lastUpdatedMs).toISOString() : "",
    last_updated_ms: lastUpdatedMs,
    cpu: Number.parseFloat(String(server.cpu ?? 0)) || 0,
    gpu: gpuAvg,
    gpu_detail:
      gpuList.length > 0
        ? gpuList.map((g) => ({
            name: g.name,
            memory_total: 0,
            memory_used: 0,
            utilization: g.info ?? 0,
            temperature: 0,
          }))
        : undefined,
    ram: mibToBytes(server.ram_used),
    ram_total: mibToBytes(server.ram_total),
    swap: mibToBytes(server.swap_used),
    swap_total: mibToBytes(server.swap_total),
    load: load1,
    load5,
    load15,
    temp: 0,
    disk: mibToBytes(server.disk_used),
    disk_total: mibToBytes(server.disk_total),
    disk_io: parseDiskIo(server),
    net_in: Number.parseFloat(String(server.net_in_speed ?? 0)) || 0,
    net_out: Number.parseFloat(String(server.net_out_speed ?? 0)) || 0,
    net_total_up: netTxMonthly || netTxTotal,
    net_total_down: netRxMonthly || netRxTotal,
    net_rx_total: netRxTotal,
    net_tx_total: netTxTotal,
    process: Number.parseInt(String(server.processes ?? 0), 10) || 0,
    connections: Number.parseInt(String(server.tcp_conn ?? 0), 10) || 0,
    connections_udp: Number.parseInt(String(server.udp_conn ?? 0), 10) || 0,
    online: isCfsmServerOnline(lastUpdatedMs, nowMs),
    uptime: computeUptimeSeconds(server.boot_time, nowMs),
    probe_metrics: extractProbeMetrics(server),
  };
}

/**
 * 增量合并 WebSocket `batchUpdate` / `latestReportUpdates` 样本：
 * 高频样本只含 CPU/内存/Swap/网速，report 级样本才含磁盘、GPU、ping/loss 等。
 * 对缺失字段保留旧值，绝不整对象覆盖成 undefined/0。
 */
export function mergeCfsmSampleIntoStatus(
  prev: RpcNodeStatus | undefined,
  serverId: string,
  sample: CfsmBatchSample,
  fallbackBootTime?: string | number
): RpcNodeStatus {
  const data = sample.data || sample.payload || sample.metrics;
  const nowMs = Date.now();
  const sampleTs = normalizeTimestampMs(
    sample.ts ?? sample.timestamp ?? data?.last_updated ?? data?.timestamp
  );
  const lastUpdatedMs = sampleTs || prev?.last_updated_ms || nowMs;

  const next: RpcNodeStatus = prev
    ? {
        ...prev,
        time: new Date(lastUpdatedMs).toISOString(),
        last_updated_ms: lastUpdatedMs,
        online: isCfsmServerOnline(lastUpdatedMs, nowMs),
      }
    : mapCfsmServerToLiveStatus({
        id: serverId,
        name: serverId,
        last_updated: lastUpdatedMs,
        boot_time: fallbackBootTime,
      });

  if (!data || typeof data !== "object") return next;
  const raw = data as Record<string, unknown>;
  const has = (k: string) => Object.prototype.hasOwnProperty.call(raw, k) && raw[k] !== undefined;

  if (has("cpu")) next.cpu = Number.parseFloat(String(raw.cpu)) || 0;
  if (has("ram_used")) next.ram = mibToBytes(raw.ram_used);
  if (has("ram_total")) next.ram_total = mibToBytes(raw.ram_total);
  if (has("swap_used")) next.swap = mibToBytes(raw.swap_used);
  if (has("swap_total")) next.swap_total = mibToBytes(raw.swap_total);
  if (has("disk_used")) next.disk = mibToBytes(raw.disk_used);
  if (has("disk_total")) next.disk_total = mibToBytes(raw.disk_total);

  if (has("net_in_speed")) {
    next.net_in = Number.parseFloat(String(raw.net_in_speed)) || 0;
  }
  if (has("net_out_speed")) {
    next.net_out = Number.parseFloat(String(raw.net_out_speed)) || 0;
  }
  if (has("net_rx")) {
    next.net_rx_total = Number.parseFloat(String(raw.net_rx)) || 0;
  }
  if (has("net_tx")) {
    next.net_tx_total = Number.parseFloat(String(raw.net_tx)) || 0;
  }
  if (has("net_rx_monthly")) {
    next.net_total_down = Number.parseFloat(String(raw.net_rx_monthly)) || 0;
  } else if (has("net_rx") && !next.net_total_down) {
    next.net_total_down = next.net_rx_total;
  }
  if (has("net_tx_monthly")) {
    next.net_total_up = Number.parseFloat(String(raw.net_tx_monthly)) || 0;
  } else if (has("net_tx") && !next.net_total_up) {
    next.net_total_up = next.net_tx_total;
  }

  if (has("load_avg")) {
    const [l1, l5, l15] = parseLoadAvg(raw.load_avg);
    next.load = l1;
    next.load5 = l5;
    next.load15 = l15;
  }
  if (has("processes")) {
    next.process = Number.parseInt(String(raw.processes), 10) || 0;
  }
  if (has("tcp_conn")) {
    next.connections = Number.parseInt(String(raw.tcp_conn), 10) || 0;
  }
  if (has("udp_conn")) {
    next.connections_udp = Number.parseInt(String(raw.udp_conn), 10) || 0;
  }
  if (has("boot_time")) {
    next.uptime = computeUptimeSeconds(raw.boot_time, nowMs);
  } else if (fallbackBootTime) {
    next.uptime = computeUptimeSeconds(fallbackBootTime, nowMs);
  }

  if (has("disk")) {
    const diskIo = parseDiskIo(raw);
    if (diskIo) next.disk_io = diskIo;
  }

  if (has("gpu_info")) {
    const gpus = parseGpuInfo(raw.gpu_info);
    if (gpus.length > 0) {
      const valid = gpus.filter((g) => typeof g.info === "number");
      next.gpu =
        valid.length > 0
          ? valid.reduce((a, b) => a + (b.info || 0), 0) / valid.length
          : 0;
      next.gpu_detail = gpus.map((g) => ({
        name: g.name,
        memory_total: 0,
        memory_used: 0,
        utilization: g.info ?? 0,
        temperature: 0,
      }));
    }
  }

  // Merge probe metrics incrementally
  const prevProbes = next.probe_metrics ? { ...next.probe_metrics } : {};
  let probeChanged = false;
  for (const def of PROBE_NODE_DEFS) {
    if (has(def.pingField)) {
      prevProbes[def.pingField] = normalizeProbeValue(raw[def.pingField]);
      probeChanged = true;
    }
    if (has(def.lossField)) {
      prevProbes[def.lossField] = normalizeProbeValue(raw[def.lossField]);
      probeChanged = true;
    }
  }
  if (probeChanged) {
    next.probe_metrics = prevProbes;
  }

  return next;
}

export function mapCfsmHistoryRowToRecord(
  serverId: string,
  row: CfsmHistoryRow,
  node?: NodeData
): HistoryRecord {
  const tsMs = normalizeTimestampMs(row.timestamp);
  const [load1] = parseLoadAvg(row.load_avg);
  const gpus = parseGpuInfo(row.gpu_info);
  const validGpus = gpus.filter((g) => typeof g.info === "number");
  const gpuAvg =
    validGpus.length > 0
      ? validGpus.reduce((a, b) => a + (b.info || 0), 0) / validGpus.length
      : null;

  const ramUsed =
    row.ram_used !== undefined && row.ram_used !== null
      ? mibToBytes(row.ram_used)
      : null;
  const ramTotal =
    row.ram_total !== undefined && row.ram_total !== null
      ? mibToBytes(row.ram_total)
      : node?.mem_total ?? null;
  const swapUsed =
    row.swap_used !== undefined && row.swap_used !== null
      ? mibToBytes(row.swap_used)
      : null;
  const swapTotal =
    row.swap_total !== undefined && row.swap_total !== null
      ? mibToBytes(row.swap_total)
      : node?.swap_total ?? null;
  const diskUsed =
    row.disk_used !== undefined && row.disk_used !== null
      ? mibToBytes(row.disk_used)
      : null;
  const diskTotal =
    row.disk_total !== undefined && row.disk_total !== null
      ? mibToBytes(row.disk_total)
      : node?.disk_total ?? null;

  // Disk IO strictly from row.disk object
  const diskIo = parseDiskIo(row);

  return {
    client: serverId,
    time: new Date(tsMs || Date.now()).toISOString(),
    cpu:
      row.cpu !== undefined && row.cpu !== null
        ? Number.parseFloat(String(row.cpu))
        : null,
    gpu: gpuAvg,
    ram: ramUsed,
    ram_total: ramTotal,
    swap: swapUsed,
    swap_total: swapTotal,
    load: row.load_avg !== undefined ? load1 : null,
    temp: null,
    disk: diskUsed,
    disk_total: diskTotal,
    net_in:
      row.net_in_speed !== undefined && row.net_in_speed !== null
        ? Number.parseFloat(String(row.net_in_speed))
        : null,
    net_out:
      row.net_out_speed !== undefined && row.net_out_speed !== null
        ? Number.parseFloat(String(row.net_out_speed))
        : null,
    net_total_up:
      row.net_tx !== undefined && row.net_tx !== null
        ? Number.parseFloat(String(row.net_tx))
        : null,
    net_total_down:
      row.net_rx !== undefined && row.net_rx !== null
        ? Number.parseFloat(String(row.net_rx))
        : null,
    process:
      row.processes !== undefined && row.processes !== null
        ? Number.parseInt(String(row.processes), 10)
        : null,
    connections:
      row.tcp_conn !== undefined && row.tcp_conn !== null
        ? Number.parseInt(String(row.tcp_conn), 10)
        : null,
    connections_udp:
      row.udp_conn !== undefined && row.udp_conn !== null
        ? Number.parseInt(String(row.udp_conn), 10)
        : null,
    ...(diskIo
      ? {
          disk_read_bps: diskIo.read_bps,
          disk_write_bps: diskIo.write_bps,
          disk_read_iops: diskIo.read_iops,
          disk_write_iops: diskIo.write_iops,
          disk_await_ms: diskIo.await_ms,
          disk_util: diskIo.util,
        }
      : {}),
  };
}

export function mapCfsmHistoryToLoadAndPing(
  serverId: string,
  rows: CfsmHistoryRow[],
  siteConfig: CfsmSiteConfig | null,
  node?: NodeData
): {
  loadHistory: LoadHistoryResponse;
  pingHistory: PingHistoryResponse;
  hasDiskIo: boolean;
} {
  const sorted = [...rows].sort(
    (a, b) => normalizeTimestampMs(a.timestamp) - normalizeTimestampMs(b.timestamp)
  );

  const records = sorted.map((r) => mapCfsmHistoryRowToRecord(serverId, r, node));
  const hasDiskIo = records.some(
    (r) =>
      r.disk_read_bps !== undefined ||
      r.disk_write_bps !== undefined ||
      r.disk_util !== undefined
  );

  const tasks: PingTask[] = [];
  const pingRecords: PingHistoryRecord[] = [];

  PROBE_NODE_DEFS.forEach((def, idx) => {
    const taskId = idx + 1;
    // Check if any row (or current node probeMetrics) has non-false ping/loss for this probe
    let hasConfigured = false;
    let latestPing: number | null = null;
    let latestLoss: number | null = null;

    if (node?.probeMetrics) {
      const currP = node.probeMetrics[def.pingField];
      const currL = node.probeMetrics[def.lossField];
      if (currP !== false && currP !== undefined) {
        hasConfigured = true;
        latestPing = currP;
      }
      if (currL !== false && currL !== undefined) {
        hasConfigured = true;
        latestLoss = currL;
      }
    }

    const seriesPoints: PingHistoryRecord[] = [];
    let totalSamples = 0;
    let validLossSum = 0;
    let validLossCount = 0;
    let timeoutCount = 0;

    for (const row of sorted) {
      const tsMs = normalizeTimestampMs(row.timestamp);
      if (!tsMs) continue;
      const rawPing = (row as unknown as Record<string, unknown>)[def.pingField];
      const rawLoss = (row as unknown as Record<string, unknown>)[def.lossField];
      const pVal = normalizeProbeValue(rawPing);
      const lVal = normalizeProbeValue(rawLoss);

      if (pVal === false && lVal === false) {
        continue;
      }
      hasConfigured = true;
      totalSamples += 1;

      if (pVal === null) {
        timeoutCount += 1;
      } else if (typeof pVal === "number") {
        latestPing = pVal;
      }

      if (typeof lVal === "number") {
        validLossSum += lVal;
        validLossCount += 1;
        latestLoss = lVal;
      }

      seriesPoints.push({
        task_id: taskId,
        time: new Date(tsMs).toISOString(),
        value: typeof pVal === "number" ? pVal : null,
        loss_ratio:
          typeof lVal === "number"
            ? Math.max(0, Math.min(100, lVal)) / 100
            : null,
      });
    }

    if (!hasConfigured) return;

    const label =
      String(
        (siteConfig as Record<string, unknown> | null)?.[def.configKey] || ""
      ).trim() || def.fallback;

    const computedLoss =
      validLossCount > 0
        ? Number((validLossSum / validLossCount).toFixed(1))
        : totalSamples > 0
          ? Number(((timeoutCount / totalSamples) * 100).toFixed(1))
          : latestLoss;

    tasks.push({
      id: taskId,
      key: def.key,
      interval: 60,
      name: label,
      loss: computedLoss,
      latestPing,
    });
    pingRecords.push(...seriesPoints);
  });

  const fromMs =
    sorted.length > 0 ? normalizeTimestampMs(sorted[0].timestamp) : undefined;
  const toMs =
    sorted.length > 0
      ? normalizeTimestampMs(sorted[sorted.length - 1].timestamp)
      : undefined;

  return {
    loadHistory: {
      count: records.length,
      records,
      from: fromMs ? new Date(fromMs).toISOString() : undefined,
      to: toMs ? new Date(toMs).toISOString() : undefined,
    },
    pingHistory: {
      count: pingRecords.length,
      records: pingRecords,
      tasks,
      from: fromMs ? new Date(fromMs).toISOString() : undefined,
      to: toMs ? new Date(toMs).toISOString() : undefined,
    },
    hasDiskIo,
  };
}

export function appendLiveSampleToHistory(
  prev: {
    loadHistory: LoadHistoryResponse;
    pingHistory: PingHistoryResponse;
    hasDiskIo: boolean;
  },
  serverId: string,
  sample: CfsmBatchSample,
  siteConfig: CfsmSiteConfig | null,
  node?: NodeData | null,
  windowHours = 0.167
): {
  loadHistory: LoadHistoryResponse;
  pingHistory: PingHistoryResponse;
  hasDiskIo: boolean;
} {
  const data = sample.data || sample.payload || sample.metrics;
  if (!data || typeof data !== "object") return prev;

  const tsMs =
    normalizeTimestampMs(
      sample.ts ?? sample.timestamp ?? data.last_updated ?? data.timestamp
    ) || Date.now();
  const tsIso = new Date(tsMs).toISOString();
  const cutoffMs = tsMs - windowHours * 3_600_000;

  const raw = data as Record<string, unknown>;
  const has = (k: string) =>
    Object.prototype.hasOwnProperty.call(raw, k) && raw[k] !== undefined;

  const prevLastLoad =
    prev.loadHistory.records[prev.loadHistory.records.length - 1];

  const [load1] = has("load_avg")
    ? parseLoadAvg(raw.load_avg)
    : [prevLastLoad?.load ?? null];

  const gpus = has("gpu_info") ? parseGpuInfo(raw.gpu_info) : [];
  const validGpus = gpus.filter((g) => typeof g.info === "number");
  const gpuAvg = has("gpu_info")
    ? validGpus.length > 0
      ? validGpus.reduce((a, b) => a + (b.info || 0), 0) / validGpus.length
      : null
    : prevLastLoad?.gpu ?? null;

  const diskIo = has("disk") ? parseDiskIo(raw) : undefined;

  const nextLoadRec: HistoryRecord = {
    client: serverId,
    time: tsIso,
    cpu: has("cpu") ? Number.parseFloat(String(raw.cpu)) : prevLastLoad?.cpu ?? null,
    gpu: gpuAvg,
    ram: has("ram_used") ? mibToBytes(raw.ram_used) : prevLastLoad?.ram ?? null,
    ram_total: has("ram_total")
      ? mibToBytes(raw.ram_total)
      : prevLastLoad?.ram_total ?? node?.mem_total ?? null,
    swap: has("swap_used")
      ? mibToBytes(raw.swap_used)
      : prevLastLoad?.swap ?? null,
    swap_total: has("swap_total")
      ? mibToBytes(raw.swap_total)
      : prevLastLoad?.swap_total ?? node?.swap_total ?? null,
    load: load1,
    temp: null,
    disk: has("disk_used")
      ? mibToBytes(raw.disk_used)
      : prevLastLoad?.disk ?? null,
    disk_total: has("disk_total")
      ? mibToBytes(raw.disk_total)
      : prevLastLoad?.disk_total ?? node?.disk_total ?? null,
    net_in: has("net_in_speed")
      ? Number.parseFloat(String(raw.net_in_speed))
      : prevLastLoad?.net_in ?? null,
    net_out: has("net_out_speed")
      ? Number.parseFloat(String(raw.net_out_speed))
      : prevLastLoad?.net_out ?? null,
    net_total_up: has("net_tx")
      ? Number.parseFloat(String(raw.net_tx))
      : prevLastLoad?.net_total_up ?? null,
    net_total_down: has("net_rx")
      ? Number.parseFloat(String(raw.net_rx))
      : prevLastLoad?.net_total_down ?? null,
    process: has("processes")
      ? Number.parseInt(String(raw.processes), 10)
      : prevLastLoad?.process ?? null,
    connections: has("tcp_conn")
      ? Number.parseInt(String(raw.tcp_conn), 10)
      : prevLastLoad?.connections ?? null,
    connections_udp: has("udp_conn")
      ? Number.parseInt(String(raw.udp_conn), 10)
      : prevLastLoad?.connections_udp ?? null,
    ...(diskIo
      ? {
          disk_read_bps: diskIo.read_bps,
          disk_write_bps: diskIo.write_bps,
          disk_read_iops: diskIo.read_iops,
          disk_write_iops: diskIo.write_iops,
          disk_await_ms: diskIo.await_ms,
          disk_util: diskIo.util,
        }
      : {}),
  };

  const mergedLoadRecords = [...prev.loadHistory.records, nextLoadRec]
    .filter((rec) => new Date(rec.time).getTime() >= cutoffMs)
    .slice(-600);

  let nextTasks = prev.pingHistory.tasks;
  const appendedPingRecords: PingHistoryRecord[] = [];

  PROBE_NODE_DEFS.forEach((def, idx) => {
    if (!has(def.pingField) && !has(def.lossField)) return;
    const pVal = normalizeProbeValue(raw[def.pingField]);
    const lVal = normalizeProbeValue(raw[def.lossField]);
    if (pVal === false && lVal === false) return;

    const taskId = idx + 1;
    if (!nextTasks.some((t) => t.id === taskId)) {
      const label =
        String(
          (siteConfig as Record<string, unknown> | null)?.[def.configKey] || ""
        ).trim() || def.fallback;
      nextTasks = [
        ...nextTasks,
        {
          id: taskId,
          key: def.key,
          interval: 60,
          name: label,
          loss: typeof lVal === "number" ? lVal : null,
          latestPing: typeof pVal === "number" ? pVal : null,
        },
      ];
    }

    appendedPingRecords.push({
      task_id: taskId,
      time: tsIso,
      value: typeof pVal === "number" ? pVal : null,
      loss_ratio:
        typeof lVal === "number" ? Math.max(0, Math.min(100, lVal)) / 100 : null,
    });
  });

  const mergedPingRecords =
    appendedPingRecords.length > 0
      ? [...prev.pingHistory.records, ...appendedPingRecords]
          .filter((rec) => new Date(rec.time).getTime() >= cutoffMs)
          .slice(-2400)
      : prev.pingHistory.records;

  return {
    loadHistory: {
      count: mergedLoadRecords.length,
      records: mergedLoadRecords,
      from: mergedLoadRecords[0]?.time ?? prev.loadHistory.from,
      to: tsIso,
    },
    pingHistory: {
      count: mergedPingRecords.length,
      records: mergedPingRecords,
      tasks: nextTasks,
      from: mergedLoadRecords[0]?.time ?? prev.pingHistory.from,
      to: tsIso,
    },
    hasDiskIo: prev.hasDiskIo || Boolean(diskIo),
  };
}
