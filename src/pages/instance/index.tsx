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
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import Instance from "./Instance";
const LoadCharts = lazy(() => import("./LoadCharts"));
const PingChart = lazy(() => import("./PingChart"));
import Loading from "@/components/loading";
import Flag from "@/components/sections/Flag";
import { Tag } from "@/components/ui/tag";
import { useAppConfig } from "@/config";
import { useIsMobile } from "@/hooks/useMobile";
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
  const isMobile = useIsMobile();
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
        <div className="flex items-center justify-center h-full">
          <Loading text={t("instancePage.loadingNodeInfo")} />
        </div>
      );
    }
    return (
      <div className="flex items-center justify-center h-full">
        {t("instancePage.nodeNotFound")}
      </div>
    );
  }

  const ipTags = [
    ...(node.ip_v4 === "1" ? ["IPv4"] : []),
    ...(node.ip_v6 === "1" ? ["IPv6"] : []),
  ];

  return (
    <div className="text-card-foreground space-y-4 my-4 fade-in @container">
      <Card className="flex items-center justify-between p-4 mb-4 text-primary">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <Button
            className="flex-shrink-0"
            variant="outline"
            size="icon"
            onClick={() => navigate(-1)}>
            <ArrowLeft />
          </Button>
          <div className="flex items-center gap-2 min-w-0">
            <Flag flag={node.region} apiIndex={resolvedApiIndex}></Flag>
            <span className="text-xl md:text-2xl font-bold truncate md:whitespace-normal md:break-words">
              {node.name}
            </span>
          </div>
          <span className="text-sm text-secondary-foreground flex-shrink-0">
            {isOnline ? t("node.online") : t("node.offline")}
          </span>
          {ipTags.length > 0 && <Tag tags={ipTags} className="text-xs" />}
        </div>
      </Card>

      {enableInstanceDetail && node && <Instance node={node} />}

      <div className="flex flex-col items-center w-full space-y-4">
        <div
          className={`flex w-full ${
            isMobile
              ? "flex-col items-center space-y-4"
              : "items-center justify-center gap-4"
          }`}>
          <Card className="flex-shrink-0 p-2">
            <div className="flex justify-center space-x-2">
              <Button
                variant={chartType === "load" ? "default" : "ghost"}
                size="sm"
                onClick={() => handleChartTypeChange("load")}>
                {t("instancePage.optionLoad")}
              </Button>
              {enablePingChart && (
                <Button
                  variant={chartType === "ping" ? "default" : "ghost"}
                  size="sm"
                  onClick={() => handleChartTypeChange("ping")}>
                  {t("instancePage.optionPing")}
                </Button>
              )}
            </div>
          </Card>
          <Card
            className={`min-w-0 max-w-full justify-center p-2 ${
              isMobile ? "w-full" : ""
            }`}>
            <div className="flex space-x-2 overflow-x-auto whitespace-nowrap">
              {availableTimeRanges.map((range) => (
                <Button
                  key={range.hours}
                  variant={selectedHours === range.hours ? "default" : "ghost"}
                  size="sm"
                  onClick={() => setSelectedHours(range.hours)}>
                  {range.label}
                </Button>
              ))}
            </div>
          </Card>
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
