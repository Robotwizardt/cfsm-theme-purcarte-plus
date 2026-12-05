import { useMemo } from "react";
import { Rows3, CircleDot, Table2, Globe } from "lucide-react";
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
    enableLogo,
    logoUrl,
    logoShape,
    siteConfig,
  } = useAppConfig();
  const { t } = useLocale();
  const isMobile = useIsMobile();
  const resolvedTitle = titleText || siteConfig?.site_title || "Cloudflare Server Monitor";

  const groupedSections = useMemo(() => {
    const map = new Map<string, (NodeData & { stats?: any })[]>();
    for (const node of filteredNodes) {
      const rawGroup = String(node.group || "").trim();
      const groupName = rawGroup || "DEFAULT";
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
    return <Loading text={t("homePage.loadingData")} />;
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
        <div className="space-y-5">
          {groupedSections.map((group) => (
            <section key={group.name} className="space-y-2.5">
              <div className="inline-flex items-center gap-1.5 purcarte-blur theme-card-style px-2.5 py-1 text-xs font-semibold tracking-wider text-primary">
                <span className="text-secondary-foreground/75">#</span>
                <span>{group.name.toUpperCase()}</span>
                <span className="text-secondary-foreground/80 tabular-nums">
                  [{group.nodes.length}]
                </span>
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
    <div className="fade-in my-4 space-y-3">
      <Card className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            {enableLogo && logoUrl && (
              <img
                src={logoUrl}
                alt="logo"
                className={
                  logoShape === "original"
                    ? "h-6 w-auto object-contain shrink-0"
                    : "h-6 w-6 rounded-full object-cover shrink-0"
                }
              />
            )}
            <span className="font-mono text-base font-semibold text-secondary-foreground/75 shrink-0">
              $
            </span>
            {enableTitle && (
              <h1 className="text-base sm:text-lg font-bold tracking-tight truncate">
                {resolvedTitle}
              </h1>
            )}
          </div>

          {enableViewModeSwitcher && (
            <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-white/45 dark:border-white/12 bg-white/25 dark:bg-white/[0.06] shadow-[inset_0_1px_0_rgba(255,255,255,0.45)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] p-1">
              <button
                type="button"
                onClick={() => setViewMode("grid")}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-all cursor-pointer",
                  viewMode === "grid" || viewMode === "compact"
                    ? "bg-white/90 dark:bg-white/[0.16] text-primary shadow-xs"
                    : "text-secondary-foreground hover:text-primary"
                )}>
                <Rows3 className="size-3.5" />
                <span>{t("header.barChart", { defaultValue: "条形图" })}</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("ring")}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-all cursor-pointer",
                  viewMode === "ring"
                    ? "bg-white/90 dark:bg-white/[0.16] text-primary shadow-xs"
                    : "text-secondary-foreground hover:text-primary"
                )}>
                <CircleDot className="size-3.5" />
                <span>{t("header.ringChart", { defaultValue: "环形图" })}</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("table")}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-all cursor-pointer",
                  viewMode === "table"
                    ? "bg-white/90 dark:bg-white/[0.16] text-primary shadow-xs"
                    : "text-secondary-foreground hover:text-primary"
                )}>
                <Table2 className="size-3.5" />
                <span>{t("header.table")}</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("map")}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-all cursor-pointer",
                  viewMode === "map"
                    ? "bg-white/90 dark:bg-white/[0.16] text-primary shadow-xs"
                    : "text-secondary-foreground hover:text-primary"
                )}>
                <Globe className="size-3.5" />
                <span>{t("header.map", { defaultValue: "地图" })}</span>
              </button>
            </div>
          )}
        </div>

        {regionCounts.length > 0 && (
          <div className="pt-3 mt-3 border-t border-white/35 dark:border-white/10 flex flex-wrap items-center gap-2">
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
                    "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-all cursor-pointer",
                    active
                      ? "border-white/65 dark:border-white/25 bg-white/85 dark:bg-white/[0.18] text-primary shadow-xs font-semibold"
                      : "border-white/45 dark:border-white/12 bg-white/30 dark:bg-white/[0.06] text-primary hover:bg-white/45 dark:hover:bg-white/[0.12] shadow-[inset_0_1px_0_rgba(255,255,255,0.45)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
                  )}>
                  <Flag flag={region.sampleFlag} size="4" />
                  <span>{region.code}</span>
                  <span
                    className={cn(
                      "tabular-nums",
                      active ? "text-primary/80" : "text-secondary-foreground"
                    )}>
                    {region.count}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </Card>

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
