import { useMemo } from "react";
import { Button } from "@/components/ui/button";
import { StatsBar } from "@/components/sections/StatsBar";
import { NodeGridContainer } from "@/components/sections/NodeGrid";
import { NodeCompactContainer } from "@/components/sections/NodeCompact";
import { NodeTable } from "@/components/sections/NodeTable";
import Flag from "@/components/sections/Flag";
import { WorldMapView } from "@/components/sections/WorldMapView";
import Loading from "@/components/loading";
import type { NodeData } from "@/types/node";
import { useNodeData } from "@/contexts/NodeDataContext";
import { useAppConfig } from "@/config";
import { useTheme } from "@/hooks/useTheme";
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useIsMobile } from "@/hooks/useMobile";
import { useLocale } from "@/config/hooks";
import { cn } from "@/utils";
import { getAdminUrl } from "@/utils/cfsmConfig";
import { ALL_GROUP, ALL_REGION, type RegionCountItem } from "@/hooks/useNodeCommons";

interface HomePageProps {
  filteredNodes: (NodeData & { stats?: any })[];
  regionCounts: RegionCountItem[];
  selectedGroup: string;
  setSelectedGroup: (group: string) => void;
  selectedRegion: string;
  setSelectedRegion: (region: string) => void;
  stats: any;
  groups: string[];
  handleSort: (key: any) => void;
}

const HomePage: React.FC<HomePageProps> = ({
  filteredNodes,
  regionCounts,
  selectedGroup,
  setSelectedGroup,
  selectedRegion,
  setSelectedRegion,
  stats,
  groups,
  handleSort,
}) => {
  const { viewMode, setViewMode, statusCardsVisibility, setStatusCardsVisibility } =
    useTheme();
  const { loading, error, refreshNodes } = useNodeData();
  const {
    enableGroupedBar,
    enableStatsBar,
    enableSwap,
    enableListItemProgressBar,
    selectTrafficProgressStyle,
    isShowStatsInHeader,
    mergeGroupsWithStats,
    enableViewModeSwitcher,
    enableTitle,
    titleText,
    siteConfig,
  } = useAppConfig();
  const { t } = useLocale();
  const isMobile = useIsMobile();
  const resolvedTitle = titleText || siteConfig?.site_title || "Cloudflare Server Monitor";

  const groupedSections = useMemo(() => {
    const map = new Map<string, (NodeData & { stats?: any })[]>();
    for (const node of filteredNodes) {
      const rawGroup = String(node.group || "").trim();
      const groupName =
        !rawGroup || rawGroup.toUpperCase() === "DEFAULT" ? "默认" : rawGroup;
      const list = map.get(groupName);
      if (list) {
        list.push(node);
      } else {
        map.set(groupName, [node]);
      }
    }
    return Array.from(map.entries()).map(([name, nodes]) => ({ name, nodes }));
  }, [filteredNodes]);

  if (loading) {
    return (
      <div className="purcarte-blur cfsm-nav-area p-10 text-center">
        <Loading text={t("homePage.loadingData")} />
      </div>
    );
  }

  const renderContent = () => {
    if (viewMode === "map") {
      return (
        <Card className="p-2 overflow-hidden">
          <WorldMapView nodes={filteredNodes} />
        </Card>
      );
    }
    if (viewMode === "grid" || viewMode === "ring") {
      const cardVariant = viewMode === "ring" ? "ring" : "bar";
      return (
        <div className="space-y-6">
          {groupedSections.map((group) => (
            <section key={group.name}>
              <div className="flex items-center gap-3 mb-3">
                <div className="inline-flex items-center gap-1.5 purcarte-blur theme-card-style px-3 py-1 text-[13px] font-semibold tracking-wide">
                  <span className="text-(--cfsm-text-muted)">#</span>
                  <span className="text-(--cfsm-green)">{group.name}</span>
                  <span className="text-(--cfsm-text-muted) font-normal tabular-nums">
                    [{group.nodes.length}]
                  </span>
                </div>
                <div className="flex-1 h-px bg-(--cfsm-divider)" />
              </div>
              <NodeGridContainer
                nodes={group.nodes}
                enableSwap={enableSwap}
                selectTrafficProgressStyle={selectTrafficProgressStyle}
                cardVariant={cardVariant}
              />
            </section>
          ))}
        </div>
      );
    }
    if (viewMode === "compact") {
      return <NodeCompactContainer nodes={filteredNodes} />;
    }
    if (viewMode === "table") {
      return (
        <NodeTable
          nodes={filteredNodes}
          enableSwap={enableSwap}
          enableListItemProgressBar={enableListItemProgressBar}
          selectTrafficProgressStyle={selectTrafficProgressStyle}
        />
      );
    }
    return null;
  };

  return (
    <div className="fade-in space-y-5">
      <div className="purcarte-blur cfsm-nav-area text-card-foreground p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            {enableTitle && (
              <h1 className="text-[16px] font-bold text-(--cfsm-green) tracking-tight truncate">
                $ {resolvedTitle}
              </h1>
            )}
          </div>

          {enableViewModeSwitcher && (
            <div className="inline-flex flex-wrap items-center gap-[2px] rounded-[4px] cfsm-sub-glass p-[3px]">
              <button
                type="button"
                onClick={() => setViewMode("grid")}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-[3px] px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer",
                  viewMode === "grid" || viewMode === "compact"
                    ? "bg-(--cfsm-green) text-(--cfsm-active-fg)"
                    : "text-secondary-foreground hover:text-primary"
                )}>
                <span>▤</span>
                <span>{t("header.barChart", { defaultValue: "条形图" })}</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("ring")}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-[3px] px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer",
                  viewMode === "ring"
                    ? "bg-(--cfsm-green) text-(--cfsm-active-fg)"
                    : "text-secondary-foreground hover:text-primary"
                )}>
                <span>◌</span>
                <span>{t("header.ringChart", { defaultValue: "环形图" })}</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("table")}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-[3px] px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer",
                  viewMode === "table"
                    ? "bg-(--cfsm-green) text-(--cfsm-active-fg)"
                    : "text-secondary-foreground hover:text-primary"
                )}>
                <span>≡</span>
                <span>{t("header.table")}</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("map")}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-[3px] px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer",
                  viewMode === "map"
                    ? "bg-(--cfsm-green) text-(--cfsm-active-fg)"
                    : "text-secondary-foreground hover:text-primary"
                )}>
                <span>◉</span>
                <span>{t("header.map", { defaultValue: "地图" })}</span>
              </button>
            </div>
          )}
        </div>

        {regionCounts.length > 0 && (
          <div className="pt-3.5 mt-3.5 flex flex-wrap items-center gap-1.5">
            {regionCounts.map((region) => {
              const active = selectedRegion === region.code;
              return (
                <button
                  key={region.code}
                  type="button"
                  onClick={() =>
                    setSelectedRegion(active ? ALL_REGION : region.code)
                  }
                  className={cn(
                    "inline-flex items-center gap-1 rounded-[4px] border px-2 py-1 min-h-[28px] text-[13px] font-medium leading-none transition-all cursor-pointer",
                    active
                      ? "border-(--cfsm-green) bg-(--cfsm-green) text-(--cfsm-active-fg) font-semibold"
                      : "cfsm-sub-glass text-secondary-foreground hover:text-primary"
                  )}>
                  <Flag flag={region.sampleFlag} size="3.5" />
                  <span>{region.code}</span>
                  <span
                    className={cn(
                      "tabular-nums",
                      active ? "opacity-90" : "opacity-75"
                    )}>
                    {region.count}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {enableStatsBar && (!isShowStatsInHeader || isMobile) && (
        <StatsBar
          displayOptions={statusCardsVisibility}
          setDisplayOptions={setStatusCardsVisibility}
          stats={stats}
          loading={loading}
          financeNodes={filteredNodes}
          isShowStatsInHeader={isShowStatsInHeader}
          enableGroupedBar={enableGroupedBar}
          groups={groups}
          selectedGroup={selectedGroup}
          onSelectGroup={setSelectedGroup}
          onSort={handleSort}
        />
      )}

      {enableGroupedBar && !mergeGroupsWithStats && groups.length > 2 && (
        <div className="flex purcarte-blur theme-card-style overflow-auto whitespace-nowrap overflow-x-auto items-center min-w-[300px] text-primary space-x-2 px-4 py-2">
          <span className="text-xs font-medium text-secondary-foreground mr-1">
            {t("group.name")}
          </span>
          {groups?.map((group: string) => (
            <Button
              key={group}
              variant={selectedGroup === group ? "secondary" : "ghost"}
              size="sm"
              onClick={() => setSelectedGroup?.(group)}>
              {group === ALL_GROUP ? t("group.all") : group}
            </Button>
          ))}
        </div>
      )}

      <div className={cn("space-y-4", viewMode === "table" && "-mx-2 -mb-2")}>
        {filteredNodes.length > 0 || viewMode === "map" ? (
          renderContent()
        ) : (
          <div className="flex flex-grow items-center justify-center">
            <Card className="w-full max-w-md">
              <CardHeader>
                <CardTitle className="text-2xl font-bold">
                  {error
                    ? t("homePage.errorFetchingNodes")
                    : t("homePage.noNodes")}
                </CardTitle>
                <CardDescription>
                  {error
                    ? typeof error === "string"
                      ? error
                      : t("homePage.retryFetchingNodes")
                    : t("homePage.addNodesInAdmin")}
                </CardDescription>
              </CardHeader>
              <CardFooter>
                {error ? (
                  <Button
                    onClick={() => void refreshNodes()}
                    className="w-full">
                    {t("search.retry")}
                  </Button>
                ) : (
                  <Button
                    onClick={() =>
                      window.open(
                        getAdminUrl(),
                        "_blank",
                        "noopener,noreferrer"
                      )
                    }
                    className="w-full">
                    {t("homePage.addNode")}
                  </Button>
                )}
              </CardFooter>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
};

export default HomePage;
