export type ProbeValue = number | null | false;

export interface DiskIoMetrics {
  read_bps: number;
  write_bps: number;
  read_iops: number;
  write_iops: number;
  await_ms: number;
  util: number;
}

export interface GpuInfoItem {
  id?: string;
  name: string;
  info: number | null;
}

export interface LatencyWindowPoint {
  ts: number;
  ct?: ProbeValue;
  cu?: ProbeValue;
  cm?: ProbeValue;
  bd?: ProbeValue;
  node_1?: ProbeValue;
  node_2?: ProbeValue;
  node_3?: ProbeValue;
  node_4?: ProbeValue;
  [key: string]: ProbeValue | number | undefined;
}

export interface CfsmSysConfig {
  show_price?: boolean;
  show_expire?: boolean;
  show_tf?: boolean;
  show_three_net_details?: boolean;
  custom_ct_name?: string;
  custom_cu_name?: string;
  custom_cm_name?: string;
  custom_bd_name?: string;
  node_1_name?: string;
  node_2_name?: string;
  node_3_name?: string;
  node_4_name?: string;
  display_mode?: string;
  long_history_points?: number;
  latency_window?: {
    points: number;
    hours: number;
  };
}

export interface CfsmSiteConfig {
  version: string;
  last_workers_version?: string | null;
  last_agent_version?: string | null;
  is_public: boolean;
  authorization: boolean;
  turnstile_enabled: boolean;
  turnstile_login_enabled: boolean;
  turnstile_site_key: string;
  custom_ct_name?: string;
  custom_cu_name?: string;
  custom_cm_name?: string;
  custom_bd_name?: string;
  node_1_name?: string;
  node_2_name?: string;
  node_3_name?: string;
  node_4_name?: string;
  site_title: string;
  display_mode?: string;
  preferred_theme?: "auto" | "dark" | "light" | string;
  default_language?: "auto" | "zh" | "en" | string;
  theme_options: Record<string, unknown>;
  verified: boolean;
  turnstile_verified: string | null;
  frontend_ws_timeout_minutes: number;
  long_history_points: number;
  custom_bg?: string;
  custom_bg_mobile?: string;
  latency_window?: {
    points: number;
    hours: number;
  };
}

export interface CfsmServer {
  id: string;
  name: string;
  server_group?: string;
  tags?: string;
  price?: string | number;
  billing_cycle?: string;
  auto_renewal?: string;
  currency?: string;
  expire_date?: string;
  traffic_limit?: string | number;
  traffic_calc_type?: string;
  reset_day?: number;
  report_interval?: number;
  wss_report_interval?: number;
  is_hidden?: "0" | "1" | string;
  sort_order?: number;
  cpu?: number | string;
  load_avg?: string;
  net_in_speed?: number | string;
  net_out_speed?: number | string;
  net_rx?: number | string;
  net_tx?: number | string;
  net_rx_monthly?: number | string;
  net_tx_monthly?: number | string;
  processes?: number | string;
  tcp_conn?: number | string;
  udp_conn?: number | string;
  ping_ct?: ProbeValue;
  ping_cu?: ProbeValue;
  ping_cm?: ProbeValue;
  ping_bd?: ProbeValue;
  ping_node_1?: ProbeValue;
  ping_node_2?: ProbeValue;
  ping_node_3?: ProbeValue;
  ping_node_4?: ProbeValue;
  loss_ct?: ProbeValue;
  loss_cu?: ProbeValue;
  loss_cm?: ProbeValue;
  loss_bd?: ProbeValue;
  loss_node_1?: ProbeValue;
  loss_node_2?: ProbeValue;
  loss_node_3?: ProbeValue;
  loss_node_4?: ProbeValue;
  ping?: LatencyWindowPoint[];
  loss?: LatencyWindowPoint[];
  ram_total?: number | string;
  ram_used?: number | string;
  swap_total?: number | string;
  swap_used?: number | string;
  disk_total?: number | string;
  disk_used?: number | string;
  disk?: DiskIoMetrics | null;
  cpu_cores?: number | string;
  cpu_info?: string;
  gpu_info?: GpuInfoItem[] | string | null;
  arch?: string;
  os?: string;
  kernel_version?: string;
  region?: string;
  ip_v4?: "0" | "1" | string;
  ip_v6?: "0" | "1" | string;
  boot_time?: string | number;
  agent_version?: string;
  last_updated?: number;
  timestamp?: number;
  report_timestamp?: number;
  current_timestamp?: number;
  is_online?: boolean;
  sysConfig?: CfsmSysConfig;
  latestReportUpdates?: CfsmBatchUpdate[];
  // multi-site metadata attached by frontend
  apiIndex?: number;
  source?: string;
}

export interface CfsmStats {
  total: number;
  online: number;
  offline: number;
  globalSpeedIn: number;
  globalSpeedOut: number;
  globalNetTx: number;
  globalNetRx: number;
}

export interface CfsmBatchSample {
  ts?: number;
  timestamp?: number;
  data?: Partial<CfsmServer>;
  payload?: Partial<CfsmServer>;
  metrics?: Partial<CfsmServer>;
}

export interface CfsmBatchUpdate {
  serverId: string;
  samples: CfsmBatchSample[];
  source?: string;
  apiIndex?: number;
}

export interface CfsmServersResponse {
  servers: CfsmServer[];
  latestReportUpdates?: CfsmBatchUpdate[];
  stats: CfsmStats;
  regionStats?: Record<string, number>;
  sysConfig?: CfsmSysConfig;
}

export interface CfsmHistoryRow extends Partial<CfsmServer> {
  timestamp: number;
  disk_read_bps?: number | null;
  disk_write_bps?: number | null;
  disk_read_iops?: number | null;
  disk_write_iops?: number | null;
  disk_await_ms?: number | null;
  disk_util?: number | null;
}

export interface CfsmWsMessage {
  type: "hello" | "subscribe" | "subscribed" | "ping" | "pong" | "batchUpdate" | "error";
  ts?: number;
  subscribed?: string;
  scope?: string;
  ids?: string[];
  count?: number;
  serverId?: string;
  updates?: CfsmBatchUpdate[];
  error?: string;
  code?: number;
}

export const ALLOWED_HISTORY_HOURS = [
  0.167, 0.5, 1, 6, 12, 24, 48, 96, 168,
] as const;
export type AllowedHistoryHours = (typeof ALLOWED_HISTORY_HOURS)[number];
