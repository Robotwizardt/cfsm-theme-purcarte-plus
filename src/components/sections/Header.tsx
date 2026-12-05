import { Button } from "@/components/ui/button";
import {
  Grid3X3,
  CircleDot,
  Table2,
  Rows3,
  Moon,
  Sun,
  Monitor,
  SunMoon,
  Settings,
  Menu,
  DollarSign,
  Globe,
} from "lucide-react";
import type { ViewModeType } from "@/config/default";
import { forwardRef, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { useAppConfig } from "@/config";
import { getAdminUrl } from "@/utils/cfsmConfig";
import { useTheme } from "@/hooks/useTheme";
import { useIsMobile } from "@/hooks/useMobile";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useLocale } from "@/config/hooks";

import { StatsBar } from "../sections/StatsBar";
import type { StatsBarProps } from "../sections/StatsBar";
import EditButton from "../settings/EditButton";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { Card } from "../ui/card";
import { cn } from "@/utils";

interface HeaderProps extends Partial<StatsBarProps> {
  isPrivate?: boolean;
  setIsSettingsOpen?: (isOpen: boolean) => void;
  isSettingsOpen?: boolean;
}

const ViewModeIcons = {
  grid: Grid3X3,
  ring: CircleDot,
  table: Table2,
  compact: Rows3,
  map: Globe,
};

const ThemeIcons = {
  light: Sun,
  dark: Moon,
  system: SunMoon,
};

const ViewMenuItems = ({
  setViewMode,
}: {
  setViewMode: (mode: ViewModeType) => void;
}) => {
  const { t } = useLocale();
  return (
    <>
      <DropdownMenuItem onClick={() => setViewMode("grid")}>
        <Grid3X3 className="size-4 mr-2 text-primary" />
        <span>{t("header.barChart", { defaultValue: "条形图" })}</span>
      </DropdownMenuItem>
      <DropdownMenuItem onClick={() => setViewMode("ring")}>
        <CircleDot className="size-4 mr-2 text-primary" />
        <span>{t("header.ringChart", { defaultValue: "环形图" })}</span>
      </DropdownMenuItem>
      <DropdownMenuItem onClick={() => setViewMode("table")}>
        <Table2 className="size-4 mr-2 text-primary" />
        <span>{t("header.table")}</span>
      </DropdownMenuItem>
      <DropdownMenuItem onClick={() => setViewMode("map")}>
        <Globe className="size-4 mr-2 text-primary" />
        <span>{t("header.map", { defaultValue: "地图" })}</span>
      </DropdownMenuItem>
    </>
  );
};

const ThemeMenuItems = ({
  setAppearance,
}: {
  setAppearance: (appearance: "light" | "dark" | "system") => void;
}) => {
  const { t } = useLocale();
  return (
    <>
      <DropdownMenuItem onClick={() => setAppearance("light")}>
        <Sun className="size-4 mr-2 text-primary" />
        <span>{t("header.lightMode")}</span>
      </DropdownMenuItem>
      <DropdownMenuItem onClick={() => setAppearance("dark")}>
        <Moon className="size-4 mr-2 text-primary" />
        <span>{t("header.darkMode")}</span>
      </DropdownMenuItem>
      <DropdownMenuItem onClick={() => setAppearance("system")}>
        <SunMoon className="size-4 mr-2 text-primary" />
        <span>{t("header.systemMode")}</span>
      </DropdownMenuItem>
    </>
  );
};

const ViewModeSwitcher = ({ isMobile }: { isMobile?: boolean }) => {
  const { viewMode, setViewMode } = useTheme();
  const { t } = useLocale();
  const { enableViewModeSwitcher } = useAppConfig();
  const Icon = ViewModeIcons[viewMode] || Grid3X3;

  if (!enableViewModeSwitcher) return null;

  if (isMobile) {
    return (
      <DropdownMenuSub>
        <DropdownMenuSubTrigger>
          <Icon className="size-4 mr-2 text-primary" />
          <span>{t("header.toggleView")}</span>
        </DropdownMenuSubTrigger>
        <DropdownMenuSubContent className="purcarte-blur border-(--gray-a5) rounded-xl">
          <ViewMenuItems setViewMode={setViewMode} />
        </DropdownMenuSubContent>
      </DropdownMenuSub>
    );
  }

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon">
          <Icon className="size-5 text-primary" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="purcarte-blur mt-[.5rem] border-(--gray-a5) rounded-xl">
        <ViewMenuItems setViewMode={setViewMode} />
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

const ThemeSwitcher = ({ isMobile }: { isMobile?: boolean }) => {
  const { rawAppearance, setAppearance } = useTheme();
  const { t } = useLocale();
  const { enableThemeColorSwitcher } = useAppConfig();
  const Icon = ThemeIcons[rawAppearance] || SunMoon;

  if (!enableThemeColorSwitcher) return null;

  if (isMobile) {
    return (
      <DropdownMenuSub>
        <DropdownMenuSubTrigger>
          <Icon className="size-4 mr-2 text-primary" />
          <span>{t("header.toggleTheme")}</span>
        </DropdownMenuSubTrigger>
        <DropdownMenuSubContent className="purcarte-blur border-(--gray-a5) rounded-xl">
          <ThemeMenuItems setAppearance={setAppearance} />
        </DropdownMenuSubContent>
      </DropdownMenuSub>
    );
  }

  return (
    <div className="inline-flex items-center rounded-lg border border-white/45 dark:border-white/12 bg-white/30 dark:bg-white/[0.06] shadow-[inset_0_1px_0_rgba(255,255,255,0.45)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] p-0.5 gap-0.5">
      <button
        type="button"
        onClick={() => setAppearance("system")}
        title={t("header.systemMode")}
        aria-label={t("header.systemMode")}
        className={cn(
          "h-6 w-7 inline-flex items-center justify-center rounded-md transition-all cursor-pointer",
          rawAppearance === "system"
            ? "bg-white/90 dark:bg-white/[0.16] text-primary shadow-xs"
            : "text-secondary-foreground hover:text-primary"
        )}>
        <Monitor className="size-3.5" />
      </button>
      <button
        type="button"
        onClick={() => setAppearance("dark")}
        title={t("header.darkMode")}
        aria-label={t("header.darkMode")}
        className={cn(
          "h-6 w-7 inline-flex items-center justify-center rounded-md transition-all cursor-pointer",
          rawAppearance === "dark"
            ? "bg-white/90 dark:bg-white/[0.16] text-primary shadow-xs"
            : "text-secondary-foreground hover:text-primary"
        )}>
        <Moon className="size-3.5" />
      </button>
      <button
        type="button"
        onClick={() => setAppearance("light")}
        title={t("header.lightMode")}
        aria-label={t("header.lightMode")}
        className={cn(
          "h-6 w-7 inline-flex items-center justify-center rounded-md transition-all cursor-pointer",
          rawAppearance === "light"
            ? "bg-white/90 dark:bg-white/[0.16] text-primary shadow-xs"
            : "text-secondary-foreground hover:text-primary"
        )}>
        <Sun className="size-3.5" />
      </button>
    </div>
  );
};

const AdminButton = ({ isMobile }: { isMobile?: boolean }) => {
  const { t } = useLocale();
  const { enableAdminButton } = useAppConfig();

  if (!enableAdminButton) return null;

  if (isMobile) {
    return (
      <DropdownMenuItem asChild>
        <a
          href={getAdminUrl()}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center">
          <Settings className="size-4 mr-2 text-primary" />
          <span>{t("header.admin")}</span>
        </a>
      </DropdownMenuItem>
    );
  }

  return (
    <a href={getAdminUrl()} target="_blank" rel="noopener noreferrer" title={t("header.admin")}>
      <Button
        variant="ghost"
        size="sm"
        className="h-7 w-7 p-0 rounded-lg border border-white/45 dark:border-white/12 bg-white/30 dark:bg-white/[0.06] hover:bg-white/45 dark:hover:bg-white/[0.12] shadow-[inset_0_1px_0_rgba(255,255,255,0.45)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
        <Settings className="size-3.5 text-primary" />
      </Button>
    </a>
  );
};

const FinanceWidgetButton = ({ isMobile }: { isMobile?: boolean }) => {
  const { t } = useLocale();
  const { enableFinanceWidget } = useAppConfig();

  if (!enableFinanceWidget) return null;

  const handleClick = () => {
    window.dispatchEvent(new CustomEvent("toggle-finance-widget"));
  };

  if (isMobile) {
    return (
      <DropdownMenuItem onClick={handleClick}>
        <DollarSign className="size-4 mr-2 text-primary" />
        <span>{t("header.financeWidget")}</span>
      </DropdownMenuItem>
    );
  }

  return (
    <Button variant="ghost" size="icon" onClick={handleClick}>
      <DollarSign className="size-5 text-primary" />
    </Button>
  );
};

const EarthGlobeButton = ({ isMobile }: { isMobile?: boolean }) => {
  const { t } = useLocale();
  const { enableEarthGlobe } = useAppConfig();

  if (!enableEarthGlobe) return null;

  const handleClick = () => {
    window.dispatchEvent(new CustomEvent("toggle-earth-globe"));
  };

  if (isMobile) {
    return (
      <DropdownMenuItem onClick={handleClick}>
        <Globe className="size-4 mr-2 text-primary" />
        <span>{t("header.earthGlobe")}</span>
      </DropdownMenuItem>
    );
  }

  return (
    <Button variant="ghost" size="icon" onClick={handleClick}>
      <Globe className="size-5 text-primary" />
    </Button>
  );
};

export const Header = forwardRef<HTMLElement, HeaderProps>((props, ref) => {
  const {
    isPrivate,
    setIsSettingsOpen,
    isSettingsOpen,
  } = props;
  const location = useLocation();
  const isInstancePage = location.pathname.startsWith("/server");
  const isSubPage = isInstancePage;
  const {
    selectedHeaderStyle,
    enableTitle,
    titleText,
    isShowStatsInHeader,
    siteStatus,
    siteConfig,
    isShowConfigEditButtonInLogined,
  } = useAppConfig();
  const isMobile = useIsMobile();
  const resolvedTitle = titleText || siteConfig?.site_title || "Cloudflare Server Monitor";

  useEffect(() => {
    if (resolvedTitle) {
      document.title = resolvedTitle;
    }
  }, [resolvedTitle]);

  return (
    <header
      ref={ref}
      className={cn(
        selectedHeaderStyle === "levitation" ? "fixed" : "sticky",
        "top-0 left-0 right-0 flex z-10"
      )}
      style={{
        right: isSettingsOpen && !isMobile ? "var(--setting-width)" : "0",
      }}>
      <Card className="rounded-none! border-x-0 border-t-0 w-full flex items-center justify-center">
        <div className="w-(--main-width) max-w-[1600px] py-2 flex items-center justify-between gap-3">
          <Link
            to="/"
            className="flex items-center gap-1.5 shrink-0 hover:opacity-80 transition-opacity"
            aria-label={resolvedTitle}>
            <span className="size-2.5 rounded-full bg-[#ff5f56]" />
            <span className="size-2.5 rounded-full bg-[#ffbd2e]" />
            <span className="size-2.5 rounded-full bg-[#27c93f]" />
          </Link>

          {!isSubPage &&
          isShowStatsInHeader &&
          !isMobile &&
          !isPrivate ? (
            <div className="min-w-0 flex-1 flex justify-center">
              <StatsBar {...(props as Required<StatsBarProps>)} />
            </div>
          ) : (
            <div className="min-w-0 flex-1 flex justify-center">
              {enableTitle && (
                <Link
                  to="/"
                  className="text-xs sm:text-sm font-medium text-primary/90 truncate hover:opacity-80 transition-opacity theme-text-shadow">
                  {resolvedTitle}
                </Link>
              )}
            </div>
          )}

          <div className="flex shrink-0 items-center gap-1.5">
            {isMobile ? (
              <>
                <DropdownMenu modal={false}>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="relative group h-7 w-7 p-0 rounded-lg border border-(--gray-a4)/70 bg-(--gray-a2)/55">
                      <Menu className="size-4 text-primary transition-transform duration-300 group-data-[state=open]:rotate-180" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent
                    align="end"
                    className="purcarte-blur mt-[.5rem] border-(--gray-a5) rounded-xl">
                    {!isSubPage && <ViewModeSwitcher isMobile />}
                    <FinanceWidgetButton isMobile />
                    <EarthGlobeButton isMobile />
                    <ThemeSwitcher isMobile />
                    <LanguageSwitcher isMobile />
                    <AdminButton isMobile />
                  </DropdownMenuContent>
                </DropdownMenu>
              </>
            ) : (
              <>
                <LanguageSwitcher />
                <ThemeSwitcher />
                <FinanceWidgetButton />
                <EarthGlobeButton />
                {isShowConfigEditButtonInLogined &&
                  (siteStatus === "authenticated" ||
                    siteStatus === "private-authenticated") && (
                    <EditButton
                      onClick={() => setIsSettingsOpen && setIsSettingsOpen(true)}
                    />
                  )}
                <AdminButton />
              </>
            )}

            {isMobile &&
              isShowConfigEditButtonInLogined &&
              (siteStatus === "authenticated" ||
                siteStatus === "private-authenticated") && (
                <EditButton
                  onClick={() => setIsSettingsOpen && setIsSettingsOpen(true)}
                />
              )}
          </div>
        </div>
      </Card>
    </header>
  );
});
