import type { DiskIoMetrics, ProbeValue } from "./cfsm";

export interface RpcNodeStatus {
  client: string;
  time: string;
  last_updated_ms: number;
  cpu: number;
  gpu: number;
  gpu_detail?: Array<{
    name: string;
    memory_total: number;
    memory_used: number;
    utilization: number;
    temperature: number;
  }>;
  ram: number;
  ram_total: number;
  swap: number;
  swap_total: number;
  load: number;
  load5: number;
  load15: number;
  temp: number;
  disk: number;
  disk_total: number;
  disk_io?: DiskIoMetrics;
  net_in: number;
  net_out: number;
  net_total_up: number;
  net_total_down: number;
  net_rx_total: number;
  net_tx_total: number;
  process: number;
  connections: number;
  connections_udp: number;
  online: boolean;
  uptime: number;
  probe_metrics?: Record<string, ProbeValue>;
}

export type RpcNodeStatusMap = Record<string, RpcNodeStatus>;
