import { useEffect, useMemo, useState } from "react";
import { cn, formatBytes } from "@/utils";
import { useAppConfig } from "@/config";
import { useIsMobile } from "@/hooks/useMobile";
import { CurrentTimeChip, StatChip } from "./StatChips";
import { GroupSelector } from "./GroupSelector";
import { SortToggleMenu } from "./SortToggleMenu";
import { StatsToggleMenu } from "./StatsToggleMenu";
import { useLocale } from "@/config/hooks";
import type { StatsBarProps, SortKey } from "./types";
import { Card } from "@/components/ui/card";
import { useNodeData } from "@/contexts/NodeDataContext";
import {
  CURRENCY_SYMBOLS,
  useExchangeRates,
} from "@/components/enhanced/useExchangeRates";
import { calculateFinanceNodeValues } from "@/components/enhanced/financeUtils";
import { hasDelimitedTag, normalizeFreeTag } from "@/utils/tagHelper";
export type { StatsBarProps };

interface StatEntry {
  key: string;
  label: string;
  lines: string[];
  isLabelVertical?: boolean;
  textLeft?: boolean;
  helpText?: string;
}

export const StatsBar = (props: StatsBarProps) => {
  const {
    displayOptions,
    setDisplayOptions,
    stats,
    loading,
    financeNodes,
    groups,
    selectedGroup,
    onSelectGroup,
    onSort: onSortProp,
    sortKey: sortKeyProp,
    sortDirection: sortDirectionProp,
  } = props;

  const [sortState, setSortState] = useState<{
    key: SortKey;
    direction: "asc" | "desc";
  }>({
    key: sortKeyProp ?? null,
    direction: sortDirectionProp ?? "desc",
  });

  useEffect(() => {
    setSortState({
      key: sortKeyProp ?? null,
      direction: sortDirectionProp ?? "desc",
    });
  }, [sortKeyProp, sortDirectionProp]);

  const { key: sortKey, direction: sortDirection } = sortState;

  const handleSort = (key: SortKey) => {
    let newDirection: "asc" | "desc" = "desc";
    if (key !== null && key === sortKey) {
      newDirection = sortDirection === "desc" ? "asc" : "desc";
    }
    setSortState({ key, direction: newDirection });
    if (onSortProp) {
      onSortProp(key, newDirection);
    }
  };

  const {
    isShowStatsInHeader,
    mergeGroupsWithStats,
    enableGroupedBar,
    enableSortControl,
    enableFinanceWidget,
    freeTag,
  } = useAppConfig();
  const isMobile = useIsMobile();
  const { t } = useLocale();
  const { nodes, cfsmSysConfig } = useNodeData();
  const nodesForFinance = financeNodes ?? nodes;
  const showRemainingValue = cfsmSysConfig?.show_price !== false;
  const [financeCurrency, setFinanceCurrency] = useState(
    () => localStorage.getItem("fin_currency") || "CNY"
  );
  const [excludeFree, setExcludeFree] = useState(() => {
    const stored = localStorage.getItem("fin_exclude_free");
    return stored === null ? true : stored === "true";
  });
  const showFinanceStats =
    showRemainingValue ||
    (enableFinanceWidget &&
      (displayOptions.assetValue || displayOptions.monthlyExpense));
  const { rates } = useExchangeRates(financeCurrency, showFinanceStats);
  const financeSymbol = CURRENCY_SYMBOLS[financeCurrency] || financeCurrency;
  const configuredFreeTag = normalizeFreeTag(freeTag);

  useEffect(() => {
    const handleCurrencyChange = (event: Event) => {
      const next =
        (event as CustomEvent<string>).detail ||
        localStorage.getItem("fin_currency") ||
        "CNY";
      setFinanceCurrency(next);
    };
    const handleExcludeFreeChange = (event: Event) => {
      const next = (event as CustomEvent<boolean>).detail;
      setExcludeFree(
        typeof next === "boolean"
          ? next
          : localStorage.getItem("fin_exclude_free") !== "false"
      );
    };
    const handleStorage = (event: StorageEvent) => {
      if (event.key === "fin_currency") {
        setFinanceCurrency(event.newValue || "CNY");
      }
      if (event.key === "fin_exclude_free") {
        setExcludeFree(event.newValue !== "false");
      }
    };

    window.addEventListener("finance-currency-change", handleCurrencyChange);
    window.addEventListener(
      "finance-exclude-free-change",
      handleExcludeFreeChange
    );
    window.addEventListener("storage", handleStorage);
    return () => {
      window.removeEventListener(
        "finance-currency-change",
        handleCurrencyChange
      );
      window.removeEventListener(
        "finance-exclude-free-change",
        handleExcludeFreeChange
      );
      window.removeEventListener("storage", handleStorage);
    };
  }, []);

  const financeSummary = useMemo(() => {
    let totalPrice = 0;
    let monthlyExpense = 0;
    let totalRemainingValue = 0;
    const specialCases: string[] = [];
    const now = new Date();

    if (!showFinanceStats) {
      return { totalPrice, monthlyExpense, totalRemainingValue, specialCases };
    }

    for (const node of nodesForFinance) {
      const isFreeTag = hasDelimitedTag(node.tags, configuredFreeTag);
      const values = calculateFinanceNodeValues(node, rates, now);

      if (values.isSpecialFree) {
        specialCases.push(
          `${node.name} (${t("enhanced.finance.freeChicken")})`
        );
      } else if (values.isLongTerm) {
        specialCases.push(
          `${node.name} (${t("enhanced.finance.longTermChicken")})`
        );
      } else if (isFreeTag && excludeFree) {
        specialCases.push(`${node.name} (${configuredFreeTag})`);
      }

      if (values.isSpecialFree || (excludeFree && isFreeTag)) continue;

      totalPrice += values.priceBase;
      monthlyExpense += values.monthlyExpense;
      totalRemainingValue += values.remainingValue;
    }

    return { totalPrice, monthlyExpense, totalRemainingValue, specialCases };
  }, [
    configuredFreeTag,
    excludeFree,
    nodesForFinance,
    rates,
    showFinanceStats,
    t,
  ]);

  const resolvedStats = useMemo<StatEntry[]>(() => {
    const getLabel = (compactLabel: string, fullLabel: string) =>
      isShowStatsInHeader ? (isMobile ? fullLabel : compactLabel) : fullLabel;

    const entries: StatEntry[] = [];
    if (displayOptions.currentOnline) {
      entries.push({
        key: "currentOnline",
        label: getLabel(
          t("statsBar.currentOnline"),
          t("statsBar.currentOnline")
        ),
        lines: [loading ? "..." : `${stats.onlineCount} / ${stats.totalCount}`],
      });
    }
    if (displayOptions.regionOverview) {
      entries.push({
        key: "regionOverview",
        label: getLabel(t("statsBar.region"), t("statsBar.region")),
        lines: [loading ? "..." : String(stats.uniqueRegions)],
      });
    }
    const useCompactFinanceText = isShowStatsInHeader && !isMobile;
    const specialCasesText = financeSummary.specialCases.join("\n");
    const formatMoney = (value: number) =>
      `${financeSymbol} ${value.toFixed(2)}`;

    if (enableFinanceWidget && displayOptions.assetValue) {
      entries.push({
        key: "assetValue",
        label: getLabel(
          t("statsBar.assetValueShort"),
          t("statsBar.assetValue")
        ),
        lines: loading
          ? ["...", "..."]
          : [
              `${t("statsBar.totalValueShort")} ${formatMoney(
                financeSummary.totalPrice
              )}`,
              `${t("statsBar.remainingValueShort")} ${formatMoney(
                financeSummary.totalRemainingValue
              )}`,
            ],
        isLabelVertical: useCompactFinanceText,
        textLeft: true,
        helpText: specialCasesText || undefined,
      });
    }
    if (enableFinanceWidget && displayOptions.monthlyExpense) {
      entries.push({
        key: "monthlyExpense",
        label: getLabel(
          t("statsBar.monthlyExpenseShort"),
          t("enhanced.finance.monthlyExpense")
        ),
        lines: [
          loading ? "..." : formatMoney(financeSummary.monthlyExpense),
        ],
        isLabelVertical: useCompactFinanceText,
        helpText: specialCasesText || undefined,
      });
    }
    if (displayOptions.trafficOverview) {
      entries.push({
        key: "trafficOverview",
        label: getLabel(t("statsBar.trafficShort"), t("statsBar.traffic")),
        lines: loading
          ? ["..."]
          : [
              `${t("node.uploadPrefix")} ${formatBytes(stats.totalTrafficUp)}`,
              `${t("node.downloadPrefix")} ${formatBytes(
                stats.totalTrafficDown
              )}`,
            ],
        isLabelVertical: !isMobile && isShowStatsInHeader,
        textLeft: true,
      });
    }
    if (displayOptions.networkSpeed) {
      entries.push({
        key: "networkSpeed",
        label: getLabel(
          t("statsBar.networkSpeedShort"),
          t("statsBar.networkSpeed")
        ),
        lines: loading
          ? ["..."]
          : [
              `${t("node.uploadPrefix")} ${formatBytes(
                stats.currentSpeedUp
              )}/s`,
              `${t("node.downloadPrefix")} ${formatBytes(
                stats.currentSpeedDown
              )}/s`,
            ],
        isLabelVertical: !isMobile && isShowStatsInHeader,
        textLeft: true,
      });
    }
    return entries;
  }, [
    displayOptions,
    enableFinanceWidget,
    financeSummary,
    financeSymbol,
    loading,
    stats,
    isMobile,
    isShowStatsInHeader,
    t,
  ]);

  const offlineCount = Math.max(0, stats.totalCount - stats.onlineCount);

  if (isShowStatsInHeader && !isMobile) {
    return (
      <div className="flex min-w-0 flex-wrap items-center justify-center gap-2">
        {enableGroupedBar && mergeGroupsWithStats && (
          <GroupSelector
            groups={groups}
            selectedGroup={selectedGroup}
            onSelectGroup={onSelectGroup}
          />
        )}
        <div className="flex flex-wrap items-center justify-center gap-1.5">
          {displayOptions.currentTime && (
            <CurrentTimeChip isInHeader={true} isMobile={isMobile} />
          )}
          {resolvedStats.map(({ key, ...rest }) => (
            <StatChip
              key={key}
              {...rest}
              isInHeader={true}
              isMobile={isMobile}
            />
          ))}
          <StatsToggleMenu
            displayOptions={displayOptions}
            setDisplayOptions={setDisplayOptions}
          />
          {enableSortControl && (
            <SortToggleMenu
              onSort={handleSort}
              sortKey={sortKey}
              sortDirection={sortDirection}
            />
          )}
        </div>
      </div>
    );
  }

  return (
    <Card className="p-0 overflow-hidden my-3">
      <div
        className={cn(
          "grid divide-y lg:divide-y-0 lg:divide-x divide-black/[0.06] dark:divide-white/[0.08] text-center",
          showRemainingValue ? "grid-cols-2 lg:grid-cols-4" : "grid-cols-1 sm:grid-cols-3"
        )}>
        <div className="px-4 py-3 flex flex-col items-center justify-center gap-1">
          <span className="text-[11px] font-medium text-secondary-foreground">
            {t("statsBar.servers", { defaultValue: "服务器" })}
          </span>
          <div className="text-sm font-semibold tabular-nums">
            {loading ? (
              "..."
            ) : (
              <div className="inline-flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-primary">
                  <span className="size-1.5 rounded-full bg-emerald-500/85" />
                  <span>
                    {t("node.online")} {stats.onlineCount}
                  </span>
                </span>
                <span className="text-secondary-foreground/40 font-normal">/</span>
                <span
                  className={
                    offlineCount > 0
                      ? "text-rose-600/90 dark:text-rose-400/90"
                      : "text-secondary-foreground"
                  }>
                  {t("node.offline")} {offlineCount}
                </span>
              </div>
            )}
          </div>
        </div>

        <div className="px-4 py-3 flex flex-col items-center justify-center gap-1">
          <span className="text-[11px] font-medium text-secondary-foreground">
            {t("statsBar.traffic")}
          </span>
          <div className="text-sm font-semibold tabular-nums text-primary">
            {loading ? (
              "..."
            ) : (
              <div className="inline-flex items-center gap-2">
                <span className="inline-flex items-center gap-1">
                  <span className="text-emerald-600/80 dark:text-emerald-400/80">↓</span>
                  <span>{formatBytes(stats.totalTrafficDown)}</span>
                </span>
                <span className="text-secondary-foreground/40 font-normal">/</span>
                <span className="inline-flex items-center gap-1">
                  <span className="text-sky-600/80 dark:text-sky-400/80">↑</span>
                  <span>{formatBytes(stats.totalTrafficUp)}</span>
                </span>
              </div>
            )}
          </div>
        </div>

        <div className="px-4 py-3 flex flex-col items-center justify-center gap-1">
          <span className="text-[11px] font-medium text-secondary-foreground">
            {t("statsBar.networkSpeed")}
          </span>
          <div className="text-sm font-semibold tabular-nums text-primary">
            {loading ? (
              "..."
            ) : (
              <div className="inline-flex items-center gap-2">
                <span className="inline-flex items-center gap-1">
                  <span className="text-emerald-600/80 dark:text-emerald-400/80">↓</span>
                  <span>{formatBytes(stats.currentSpeedDown, true)}</span>
                </span>
                <span className="text-secondary-foreground/40 font-normal">/</span>
                <span className="inline-flex items-center gap-1">
                  <span className="text-sky-600/80 dark:text-sky-400/80">↑</span>
                  <span>{formatBytes(stats.currentSpeedUp, true)}</span>
                </span>
              </div>
            )}
          </div>
        </div>

        {showRemainingValue && (
          <button
            type="button"
            onClick={() => window.dispatchEvent(new CustomEvent("toggle-finance-widget"))}
            className="px-4 py-3 flex flex-col items-center justify-center gap-1 hover:bg-black/[0.025] dark:hover:bg-white/[0.04] transition-colors cursor-pointer">
            <span className="text-[11px] font-medium text-secondary-foreground">
              {t("statsBar.remainingValue", { defaultValue: "剩余价值" })}
            </span>
            <div className="text-sm font-semibold tabular-nums text-primary">
              {loading ? (
                "..."
              ) : (
                <>
                  <span>
                    {financeSymbol}
                    {financeSummary.totalRemainingValue.toFixed(2)}
                  </span>
                  <span className="text-[11px] font-medium text-secondary-foreground ml-1">
                    {financeCurrency}
                  </span>
                </>
              )}
            </div>
          </button>
        )}
      </div>
    </Card>
  );
};
