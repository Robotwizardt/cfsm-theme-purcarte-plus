import { StrictMode, useEffect, useRef, useState, lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import {
  HashRouter as Router,
  Routes,
  Route,
  useLocation,
} from "react-router-dom";
import "./index.css";
import "@radix-ui/themes/styles.css";
import "@/i18n/config";
import { Theme } from "@radix-ui/themes";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Header } from "@/components/sections/Header";
import { ConfigProvider, useAppConfig } from "@/config";
import { DynamicContent } from "@/components/DynamicContent";
import { useThemeManager, useTheme } from "@/hooks/useTheme";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { NodeDataProvider } from "@/contexts/NodeDataContext";
import { LiveDataProvider } from "@/contexts/LiveDataContext";
import Footer from "@/components/sections/Footer";
import Loading from "./components/loading";
import type { StatsBarProps } from "./components/sections/StatsBar";
import { useNodeListCommons } from "@/hooks/useNodeCommons";
import SettingsPanel from "./components/settings/SettingsPanel";
import { useIsMobile } from "./hooks/useMobile";
import type { SiteStatus } from "./config/default";
import { Toaster } from "@/components/ui/sonner";
import {
  EnhancedFeatures,
  EnhancedFeaturesPrivate,
} from "@/components/enhanced/EnhancedFeatures";
const HomePage = lazy(() => import("@/pages/Home"));
const InstancePage = lazy(() => import("@/pages/instance"));
const NotFoundPage = lazy(() => import("@/pages/NotFound"));
const PrivatePage = lazy(() => import("@/pages/Private"));

const homeScrollState = {
  position: 0,
};

const AppRoutes = ({
  isSettingsOpen,
  setIsSettingsOpen,
  headerRef,
  footerHeight,
}: {
  isSettingsOpen: boolean;
  setIsSettingsOpen: (isOpen: boolean) => void;
  headerRef: React.RefObject<HTMLElement | null>;
  footerHeight: number;
}) => {
  const location = useLocation();
  const {
    loading,
    groups,
    filteredNodes,
    regionCounts,
    stats,
    selectedGroup,
    setSelectedGroup,
    selectedRegion,
    setSelectedRegion,
    handleSort,
  } = useNodeListCommons();
  const { statusCardsVisibility, setStatusCardsVisibility } = useTheme();
  const { enableGroupedBar, selectedFooterStyle } =
    useAppConfig();

  const statsBarProps: StatsBarProps = {
    displayOptions: statusCardsVisibility,
    setDisplayOptions: setStatusCardsVisibility,
    stats,
    loading,
    financeNodes: filteredNodes,
    enableGroupedBar,
    groups,
    selectedGroup,
    onSelectGroup: setSelectedGroup,
    onSort: handleSort,
  };

  const homeViewportRef = useRef<HTMLDivElement | null>(null);
  const instanceViewportRef = useRef<HTMLDivElement | null>(null);

  const handleHomeScroll = () => {
    if (location.pathname === "/" && homeViewportRef.current) {
      homeScrollState.position = homeViewportRef.current.scrollTop;
    }
  };

  useEffect(() => {
    if (location.pathname === "/") {
      const timer = setTimeout(() => {
        if (homeViewportRef.current) {
          homeViewportRef.current.scrollTop = homeScrollState.position;
        }
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [location.pathname]);

  useEffect(() => {
    if (!location.pathname.startsWith("/server")) return;
    const frame = requestAnimationFrame(() => {
      instanceViewportRef.current?.scrollTo({ top: 0 });
    });
    return () => cancelAnimationFrame(frame);
  }, [location.pathname]);

  return (
    <>
      <div className="flex-1 min-h-0">
        <Suspense fallback={<Loading />}>
          <Routes>
            <Route
              path="/"
              element={
                <ScrollArea
                  className="h-full"
                  viewportRef={homeViewportRef}
                  viewportProps={{ onScroll: handleHomeScroll }}>
                  <div className="flex flex-col min-h-screen">
                    <main
                      className="w-(--main-width) max-w-[1600px] mx-auto px-2 sm:px-4 pt-4 pb-2 flex-grow"
                      style={{
                        paddingBottom:
                          selectedFooterStyle === "levitation"
                            ? footerHeight
                            : undefined,
                      }}>
                      <Header
                        ref={headerRef}
                        setIsSettingsOpen={setIsSettingsOpen}
                        isSettingsOpen={isSettingsOpen}
                        {...statsBarProps}
                      />
                      <HomePage
                        filteredNodes={filteredNodes}
                        regionCounts={regionCounts}
                        selectedGroup={selectedGroup}
                        setSelectedGroup={setSelectedGroup}
                        selectedRegion={selectedRegion}
                        setSelectedRegion={setSelectedRegion}
                        stats={stats}
                        groups={groups}
                        handleSort={handleSort}
                      />
                    </main>
                    {selectedFooterStyle === "followContent" && (
                      <div className="w-(--main-width) max-w-[1600px] mx-auto px-2 sm:px-4">
                        <Footer isSettingsOpen={isSettingsOpen} ref={null} />
                      </div>
                    )}
                  </div>
                </ScrollArea>
              }
            />
            <Route
              path="/server/:uuid"
              element={
                <ScrollArea
                  className="h-full"
                  viewportRef={instanceViewportRef}>
                  <div className="flex flex-col min-h-screen">
                    <main
                      className="w-(--main-width) max-w-[1600px] mx-auto px-2 sm:px-4 pt-4 pb-2 flex-1"
                      style={{
                        paddingBottom:
                          selectedFooterStyle === "levitation"
                            ? footerHeight
                            : undefined,
                      }}>
                      <Header
                        ref={headerRef}
                        setIsSettingsOpen={setIsSettingsOpen}
                        isSettingsOpen={isSettingsOpen}
                        {...statsBarProps}
                      />
                      <InstancePage />
                    </main>
                    {selectedFooterStyle === "followContent" && (
                      <div className="w-(--main-width) max-w-[1600px] mx-auto px-2 sm:px-4">
                        <Footer isSettingsOpen={isSettingsOpen} ref={null} />
                      </div>
                    )}
                  </div>
                </ScrollArea>
              }
            />
            <Route
              path="*"
              element={
                <div className="flex flex-col min-h-screen">
                  <main className="w-(--main-width) max-w-[1600px] mx-auto px-2 sm:px-4 pt-4 pb-2 flex-1">
                    <Header
                      standalone
                      ref={headerRef}
                      setIsSettingsOpen={setIsSettingsOpen}
                      isSettingsOpen={isSettingsOpen}
                      {...statsBarProps}
                    />
                    <NotFoundPage />
                  </main>
                  {selectedFooterStyle === "followContent" && (
                    <div className="w-(--main-width) max-w-[1600px] mx-auto px-2 sm:px-4">
                      <Footer isSettingsOpen={isSettingsOpen} ref={null} />
                    </div>
                  )}
                </div>
              }
            />
          </Routes>
        </Suspense>
      </div>
    </>
  );
};

export const AppContent = () => {
  const { siteStatus, mainWidth, selectedFooterStyle } = useAppConfig();
  const { appearance, color } = useTheme();
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const isMobile = useIsMobile();
  const footerRef = useRef<HTMLElement | null>(null);
  const [footerHeight, setFooterHeight] = useState(0);
  const headerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const footer = footerRef.current;
    if (!footer) return;

    const resizeObserver = new ResizeObserver(() => {
      const h = footer.offsetHeight;
      setFooterHeight(h);
      document.documentElement.style.setProperty("--footer-height", `${h}px`);
    });

    resizeObserver.observe(footer);

    return () => {
      resizeObserver.disconnect();
      document.documentElement.style.setProperty("--footer-height", "0px");
    };
  }, []);

  useEffect(() => {
    if (isSettingsOpen && !isMobile) {
      document.documentElement.style.setProperty(
        "--main-width",
        `calc(${mainWidth}vw - var(--setting-width))`
      );
    } else {
      document.documentElement.style.setProperty(
        "--main-width",
        `${mainWidth}vw`
      );
    }
  }, [isSettingsOpen, isMobile, mainWidth]);

  return (
    <Theme
      appearance={appearance}
      accentColor={color}
      scaling="110%"
      style={{ backgroundColor: "transparent" }}>
      <Toaster />
      <DynamicContent>
        <div
          className={`main-content-layer grid h-dvh transition-all duration-300 ${
            isSettingsOpen && !isMobile
              ? "grid-cols-[1fr_auto]"
              : "grid-cols-[1fr]"
          } overflow-hidden`}>
          <div className="flex flex-col text-sm flex-1 overflow-hidden">
            {siteStatus === "private-unauthenticated" ? (
              <>
                <div className="w-(--main-width) max-w-[1600px] mx-auto px-2 sm:px-4 pt-4">
                  <Header
                    standalone
                    isPrivate={true}
                    setIsSettingsOpen={setIsSettingsOpen}
                  />
                </div>
                <Suspense fallback={<Loading />}>
                  <div className="flex flex-col min-h-screen">
                    <main className="w-(--main-width) max-w-[1600px] px-2 sm:px-4 h-full mx-auto flex-1">
                      <PrivatePage />
                    </main>
                    {selectedFooterStyle === "followContent" && (
                      <div className="w-(--main-width) max-w-[1600px] mx-auto px-2 sm:px-4">
                        <Footer isSettingsOpen={isSettingsOpen} ref={null} />
                      </div>
                    )}
                  </div>
                </Suspense>
              </>
            ) : (
              <AppRoutes
                isSettingsOpen={isSettingsOpen}
                setIsSettingsOpen={setIsSettingsOpen}
                headerRef={headerRef}
                footerHeight={footerHeight}
              />
            )}
            {selectedFooterStyle !== "followContent" &&
              selectedFooterStyle !== "hidden" && (
                <Footer ref={footerRef} isSettingsOpen={isSettingsOpen} />
              )}
          </div>
          <SettingsPanel
            isOpen={isSettingsOpen}
            onClose={() => setIsSettingsOpen(false)}
          />
        </div>
        {siteStatus === "private-unauthenticated" ? (
          <EnhancedFeaturesPrivate />
        ) : (
          <EnhancedFeatures />
        )}
      </DynamicContent>
    </Theme>
  );
};

const AppProviders = ({
  siteStatus,
  children,
}: {
  siteStatus: SiteStatus;
  children: React.ReactNode;
}) => {
  if (siteStatus === "private-unauthenticated") {
    return <>{children}</>;
  }
  return (
    <NodeDataProvider>
      <LiveDataProvider>{children}</LiveDataProvider>
    </NodeDataProvider>
  );
};

const App = () => {
  const themeManager = useThemeManager();
  const { siteStatus } = useAppConfig();

  return (
    <ThemeProvider value={themeManager}>
      <AppProviders siteStatus={siteStatus}>
        <AppContent />
      </AppProviders>
    </ThemeProvider>
  );
};

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ConfigProvider>
      <Router>
        <App />
      </Router>
    </ConfigProvider>
  </StrictMode>
);
