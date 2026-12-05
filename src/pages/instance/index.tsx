import { useState, useEffect, lazy, Suspense, useMemo, useRef } from "react";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import {
  useNodeData,
  type DetailHistoryResult,
} from "@/contexts/NodeDataContext";
import { useLiveData } from "@/contexts/LiveDataContext";
import { appendLiveSampleToHistory } from "@/services/cfsmMapper";
import {
  ALLOWED_HISTORY_HOURS,
  type AllowedHistoryHours,
} from "@/types/cfsm";
import type { NodeData } from "@/types/node";
import { ArrowLeft } from "lucide-react";
import { cn, getOSImage } from "@/utils";
import Instance from "./Instance";
const LoadCharts = lazy(() => import("./LoadCharts"));
const PingChart = lazy(() => import("./PingChart"));
import Loading from "@/components/loading";
import Flag from "@/components/sections/Flag";
import { Tag } from "@/components/ui/tag";
import { useAppConfig } from "@/config";
import { useLocale } from "@/config/hooks";
import { Card } from "@/components/ui/card";

const DEFAULT_DETAIL_HOURS: AllowedHistoryHours = 0.167;

const InstancePage = () => {
  const { uuid } = useParams<{ uuid: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const {
    nodes: staticNodes,
    loading: nodesLoading,
    loadDetailServer,
    loadDetailHistory,
  } = useNodeData();
  const {
    liveData,
    subscribeDetailRestored,
    subscribeLiveSamples,
  } = useLiveData();

  const { enableInstanceDetail, enablePingChart, siteStatus, siteConfig } =
    useAppConfig();
  const { t } = useLocale();

  const resolvedApiIndex = useMemo(() => {
    const rawParam = searchParams.get("apiIndex");
    if (rawParam !== null && rawParam !== "") {
      const parsed = Number(rawParam);
      if (Number.isInteger(parsed) && parsed >= 0) return parsed;
    }
    const existing = staticNodes.find((n) => n.uuid === uuid);
    return existing?.apiIndex ?? 0;
  }, [searchParams, staticNodes, uuid]);

  const [detailNode, setDetailNode] = useState<NodeData | null>(null);
  const [detailLoading, setDetailLoading] = useState(true);
  const [chartType, setChartType] = useState<"load" | "ping">("load");
  const [displayedChartType, setDisplayedChartType] = useState<"load" | "ping">(
    "load"
  );
  const [chartAnimationState, setChartAnimationState] = useState<
    "idle" | "fading-out" | "fading-in"
  >("fading-in");
  const [selectedHours, setSelectedHours] =
    useState<AllowedHistoryHours>(DEFAULT_DETAIL_HOURS);

  const [historyState, setHistoryState] = useState<DetailHistoryResult>({
    loadHistory: { count: 0, records: [] },
    pingHistory: { count: 0, records: [], tasks: [] },
    hasDiskIo: false,
  });
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [restoreVersion, setRestoreVersion] = useState(0);

  const isAuthenticated =
    siteStatus === "authenticated" || siteStatus === "private-authenticated";

  const availableTimeRanges = useMemo(() => {
    const allowedList = isAuthenticated
      ? ALLOWED_HISTORY_HOURS
      : ALLOWED_HISTORY_HOURS.filter((h) => h <= 24);
    return allowedList.map((hours) => {
      let label: string;
      if (hours < 1) {
        const mins = Math.round(hours * 60);
        label = t("instancePage.minutes", {
          count: mins,
          defaultValue: `${mins}分钟`,
        });
      } else if (hours % 24 === 0 && hours >= 24) {
        label = t("instancePage.days", { count: hours / 24 });
      } else {
        label = t("instancePage.hours", { count: hours });
      }
      return { hours, label };
    });
  }, [isAuthenticated, t]);

  useEffect(() => {
    if (!isAuthenticated && selectedHours > 24) {
      setSelectedHours(DEFAULT_DETAIL_HOURS);
    }
  }, [isAuthenticated, selectedHours]);

  // 1. Load single server metadata + latest metrics via GET /api/server?id=<uuid>
  useEffect(() => {
    if (!uuid) {
      setDetailNode(null);
      setDetailLoading(false);
      return;
    }

    let cancelled = false;
    setDetailLoading(true);

    const cachedNode = staticNodes.find(
      (n) => n.uuid === uuid && (n.apiIndex ?? 0) === resolvedApiIndex
    );
    if (cachedNode) {
      setDetailNode(cachedNode);
    }

    loadDetailServer(uuid, resolvedApiIndex)
      .then((res) => {
        if (cancelled) return;
        if (res?.node) {
          setDetailNode(res.node);
        }
      })
      .finally(() => {
        if (!cancelled) setDetailLoading(false);
      });

    return () => {
      cancelled = true;
    };
    // staticNodes intentionally omitted so REST GET /api/server fires ONLY on (uuid, resolvedApiIndex)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uuid, resolvedApiIndex, loadDetailServer]);

  const detailNodeRef = useRef(detailNode);
  detailNodeRef.current = detailNode;

  // 2. Load unified history ONCE per (uuid, resolvedApiIndex, selectedHours, restoreVersion) in parallel with /api/server
  useEffect(() => {
    if (!uuid) return;

    let cancelled = false;
    setHistoryLoading(true);
    setHistoryError(null);

    loadDetailHistory(
      uuid,
      selectedHours,
      resolvedApiIndex,
      detailNodeRef.current
    )
      .then((result) => {
        if (cancelled) return;
        setHistoryState(result);
      })
      .catch((err) => {
        if (cancelled) return;
        setHistoryError(
          (err as Error)?.message || "Failed to fetch history data"
        );
      })
      .finally(() => {
        if (!cancelled) setHistoryLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [uuid, resolvedApiIndex, selectedHours, restoreVersion, loadDetailHistory]);

  // 3. Reload server snapshot + history on tab visibility restore
  useEffect(() => {
    return subscribeDetailRestored((restoredId, restoredApiIndex) => {
      if (
        restoredId === uuid &&
        restoredApiIndex === resolvedApiIndex
      ) {
        setRestoreVersion((v) => v + 1);
      }
    });
  }, [subscribeDetailRestored, uuid, resolvedApiIndex]);

  // 4. Append live WS samples into 10-minute (0.167h) chart window without extra REST calls
  useEffect(() => {
    if (!uuid || selectedHours !== 0.167) return;
    return subscribeLiveSamples((events) => {
      const relevant = events.filter((e) => e.serverId === uuid);
      if (relevant.length === 0) return;

      setHistoryState((prev) => {
        let next = prev;
        for (const ev of relevant) {
          next = appendLiveSampleToHistory(
            next,
            uuid,
            ev.sample,
            siteConfig,
            detailNodeRef.current,
            0.167
          );
        }
        return next;
      });
    });
  }, [uuid, selectedHours, subscribeLiveSamples, siteConfig]);

  useEffect(() => {
    if (chartType === displayedChartType) {
      if (chartAnimationState === "fading-in") {
        const timer = setTimeout(() => setChartAnimationState("idle"), 300);
        return () => clearTimeout(timer);
      }
      return;
    }

    setChartAnimationState("fading-out");
    const outTimer = setTimeout(() => {
      setDisplayedChartType(chartType);
      setChartAnimationState("fading-in");
    }, 200);

    return () => clearTimeout(outTimer);
  }, [chartType, displayedChartType, chartAnimationState]);

  const handleChartTypeChange = (nextType: "load" | "ping") => {
    if (nextType === chartType || chartAnimationState === "fading-out") {
      return;
    }
    setChartType(nextType);
  };

  const node = detailNode;
  const stats = useMemo(() => {
    if (!node || !liveData) return undefined;
    return liveData[node.uuid];
  }, [node, liveData]);
  const isOnline = stats?.online ?? false;

  if (!node) {
    if (detailLoading || nodesLoading) {
      return (
        <div className="purcarte-blur cfsm-nav-area flex items-center justify-center p-12">
          <Loading text={t("instancePage.loadingNodeInfo")} />
        </div>
      );
    }
    return (
      <div className="purcarte-blur cfsm-nav-area flex items-center justify-center p-12">
        {t("instancePage.nodeNotFound")}
      </div>
    );
  }

  const ipTags = [
    ...(node.ip_v4 === "1" ? ["IPv4"] : []),
    ...(node.ip_v6 === "1" ? ["IPv6"] : []),
  ];

  return (
    <div className="text-card-foreground space-y-5 fade-in @container">
      <div className="purcarte-blur cfsm-nav-area px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-1.5 rounded-[4px] cfsm-sub-glass px-3 py-1.5 text-xs font-semibold text-(--cfsm-cyan) hover:text-(--cfsm-green) transition-colors cursor-pointer">
          <ArrowLeft className="size-3.5" />
          <span>{t("common.back", { defaultValue: "返回" })}</span>
        </button>
        <div className="inline-flex items-center gap-[2px] rounded-[4px] cfsm-sub-glass p-[3px] overflow-x-auto max-w-full">
          {availableTimeRanges.map((range) => (
            <button
              key={range.hours}
              type="button"
              onClick={() => setSelectedHours(range.hours)}
              className={cn(
                "px-2.5 py-1 rounded-[3px] text-xs font-medium whitespace-nowrap transition-all cursor-pointer",
                selectedHours === range.hours
                  ? "bg-(--cfsm-green) text-(--cfsm-active-fg) font-semibold"
                  : "text-secondary-foreground hover:text-primary"
              )}>
              {range.label}
            </button>
          ))}
        </div>
      </div>

      <Card className="p-4 text-primary">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span className="text-(--cfsm-green) font-bold">root@</span>
            <Flag flag={node.region} size="4" apiIndex={resolvedApiIndex} />
            <img
              src={getOSImage(node.os, resolvedApiIndex)}
              alt={node.os}
              className="w-4 h-4 object-contain shrink-0"
            />
            <span className="text-base md:text-lg font-bold truncate md:whitespace-normal md:break-words">
              {node.name}
            </span>
            <span className="text-secondary-foreground/75 font-semibold">:~#</span>
            {ipTags.length > 0 && <Tag tags={ipTags} className="text-xs" />}
          </div>
          <span
            className="inline-flex items-center gap-1.5 rounded-[3px] border px-2.5 py-0.5 text-xs font-bold shrink-0"
            style={{
              color: isOnline ? "var(--cfsm-green)" : "var(--cfsm-red)",
              borderColor: isOnline ? "var(--cfsm-green)" : "var(--cfsm-red)",
            }}>
            <span
              className="size-2 rounded-full"
              style={{
                backgroundColor: isOnline
                  ? "var(--cfsm-green)"
                  : "var(--cfsm-red)",
              }}
            />
            {isOnline ? t("node.online") : t("node.offline")}
          </span>
        </div>
      </Card>

      {enableInstanceDetail && node && <Instance node={node} />}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-[2px] rounded-[4px] cfsm-sub-glass p-[3px]">
          <button
            type="button"
            onClick={() => handleChartTypeChange("load")}
            className={cn(
              "px-4 py-1.5 rounded-[3px] text-xs font-semibold transition-all cursor-pointer",
              chartType === "load"
                ? "bg-(--cfsm-green) text-(--cfsm-active-fg)"
                : "text-secondary-foreground hover:text-primary"
            )}>
            ▸ {t("instancePage.optionLoad")}
          </button>
          {enablePingChart && (
            <button
              type="button"
              onClick={() => handleChartTypeChange("ping")}
              className={cn(
                "px-4 py-1.5 rounded-[3px] text-xs font-semibold transition-all cursor-pointer",
                chartType === "ping"
                  ? "bg-(--cfsm-green) text-(--cfsm-active-fg)"
                  : "text-secondary-foreground hover:text-primary"
              )}>
              ▸ {t("instancePage.optionPing")}
            </button>
          )}
        </div>
      </div>

      <div
        className={
          chartAnimationState === "fading-out"
            ? "fade-out"
            : chartAnimationState === "fading-in"
            ? "fade-in"
            : undefined
        }>
        <Suspense
          fallback={
            <div className="flex items-center justify-center h-96">
              <Loading text={t("chart.loading")} />
            </div>
          }>
          {displayedChartType === "load" ? (
            <LoadCharts
              node={node}
              hours={selectedHours}
              loadHistory={historyState.loadHistory}
              loading={historyLoading}
              error={historyError}
              hasDiskIo={historyState.hasDiskIo}
              liveData={stats}
              isOnline={isOnline}
            />
          ) : (
            <PingChart
              node={node}
              hours={selectedHours}
              pingHistory={historyState.pingHistory}
              loading={historyLoading}
              error={historyError}
            />
          )}
        </Suspense>
      </div>
    </div>
  );
};

export default InstancePage;
