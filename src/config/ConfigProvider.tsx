import { type ReactNode, useEffect, useState, useMemo, useCallback, useRef } from "react";
import type { PublicInfo } from "@/types/node.d";
import type { CfsmSiteConfig } from "@/types/cfsm";
import { ConfigContext } from "./ConfigContext";
import { DEFAULT_CONFIG, type AppearanceType, type ConfigOptions, type SiteStatus } from "./default";
import { fetchSiteConfigOnce, updateCachedThemeOptions } from "@/services/api";
import { initCfsmConfig, getAdminUrl } from "@/utils/cfsmConfig";
import {
  clearJwtToken,
  onTurnstileInvalidated,
  onUnauthorized,
} from "@/services/cfsmHttp";
import { TurnstileGate } from "@/components/auth/TurnstileGate";
import Loading from "@/components/loading";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { defaultTexts, otherTexts } from "./locales";
import { mergeTexts, deepMerge } from "@/utils/localeUtils";
import i18next from "i18next";

interface ConfigProviderProps {
  children: ReactNode;
}

function mapPreferredTheme(val?: string): AppearanceType | undefined {
  if (val === "dark" || val === "light") return val;
  if (val === "auto") return "system";
  return undefined;
}

function applyBackendDefaultLanguage(defaultLang?: string): void {
  if (!defaultLang || defaultLang === "auto") return;
  try {
    if (localStorage.getItem("language")) return;
  } catch {
    // ignore
  }
  const normalized = defaultLang.toLowerCase();
  if (normalized.startsWith("zh-tw") || normalized.startsWith("zh-hk") || normalized.startsWith("zh-mo")) {
    i18next.changeLanguage("zh-TW").catch(() => {});
  } else if (normalized.startsWith("zh")) {
    i18next.changeLanguage("zh-CN").catch(() => {});
  } else if (normalized.startsWith("en")) {
    i18next.changeLanguage("en-US").catch(() => {});
  }
}

function sanitizeThemeOptions(raw: Record<string, unknown> | undefined | null): Partial<ConfigOptions> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  return Object.fromEntries(
    Object.entries(raw).filter(
      ([k, v]) =>
        v !== undefined &&
        v !== null &&
        (v !== "" || typeof DEFAULT_CONFIG[k as keyof ConfigOptions] === "string")
    )
  ) as Partial<ConfigOptions>;
}

function buildPublicInfoCompat(cfsm: CfsmSiteConfig): PublicInfo {
  return {
    version: cfsm.version,
    last_workers_version: cfsm.last_workers_version,
    last_agent_version: cfsm.last_agent_version,
    custom_body: "",
    custom_head: "",
    description: "",
    disable_password_login: false,
    oauth_enable: false,
    oauth_provider: null,
    ping_record_preserve_time: 24,
    private_site: !cfsm.is_public,
    record_enabled: true,
    record_preserve_time: cfsm.authorization ? 168 : 24,
    sitename: cfsm.site_title || "CF Server Monitor",
    theme: "purcarte-plus",
    theme_settings: cfsm.theme_options || {},
  };
}

export function ConfigProvider({ children }: ConfigProviderProps) {
  const [siteConfig, setSiteConfig] = useState<CfsmSiteConfig | null>(null);
  const [publicSettings, setPublicSettings] = useState<PublicInfo | null>(null);
  const [config, setConfig] = useState<ConfigOptions | null>(null);
  const [siteStatus, setSiteStatus] = useState<SiteStatus>("public");
  const [previewConfig, setPreviewConfig] = useState<Partial<ConfigOptions> | null>(null);
  const [loading, setLoading] = useState(true);
  const [isLoaded, setIsLoaded] = useState(false);
  const [turnstileRequired, setTurnstileRequired] = useState(false);
  const [turnstileSiteKey, setTurnstileSiteKey] = useState("");
  const [initError, setInitError] = useState<string | null>(null);
  const redirectedRef = useRef(false);

  const applyConfigData = useCallback((cfsm: CfsmSiteConfig) => {
    setSiteConfig(cfsm);
    setPublicSettings(buildPublicInfoCompat(cfsm));

    const status: SiteStatus = cfsm.is_public
      ? cfsm.authorization
        ? "authenticated"
        : "public"
      : cfsm.authorization
        ? "private-authenticated"
        : "private-unauthenticated";
    setSiteStatus(status);

    const themeOpts = sanitizeThemeOptions(cfsm.theme_options);
    const preferredAppearance = mapPreferredTheme(cfsm.preferred_theme);

    const merged: ConfigOptions = {
      ...DEFAULT_CONFIG,
      ...(preferredAppearance ? { selectedDefaultAppearance: preferredAppearance } : {}),
      ...themeOpts,
      titleText:
        (typeof themeOpts.titleText === "string" && themeOpts.titleText.trim()) ||
        cfsm.site_title ||
        "CF Server Monitor",
      welcomeBubbleSiteName:
        (typeof themeOpts.welcomeBubbleSiteName === "string" &&
          themeOpts.welcomeBubbleSiteName.trim()) ||
        cfsm.site_title ||
        "CF Server Monitor",
    };

    setConfig(merged);
    applyBackendDefaultLanguage(cfsm.default_language);
  }, []);

  const loadConfig = useCallback(
    async (forceTurnstileRefresh = false) => {
      setLoading(true);
      setInitError(null);
      try {
        initCfsmConfig();
        const result = await fetchSiteConfigOnce(forceTurnstileRefresh);

        if (result.requiresTurnstile && result.turnstileSiteKey) {
          setTurnstileSiteKey(result.turnstileSiteKey);
          setTurnstileRequired(true);
          if (result.primaryConfig) {
            applyConfigData(result.primaryConfig);
          } else {
            setConfig(DEFAULT_CONFIG);
          }
          return;
        }

        setTurnstileRequired(false);

        if (result.primaryConfig) {
          applyConfigData(result.primaryConfig);
        } else if (result.requiresLogin) {
          clearJwtToken();
          setConfig(DEFAULT_CONFIG);
          setSiteStatus("private-unauthenticated");
        } else {
          setInitError(result.error || "Failed to load /api/config");
          setConfig(DEFAULT_CONFIG);
        }

        if (result.requiresLogin && !redirectedRef.current) {
          redirectedRef.current = true;
          const adminUrl = getAdminUrl();
          if (
            typeof window !== "undefined" &&
            !window.location.pathname.startsWith("/admin")
          ) {
            window.location.assign(adminUrl);
          }
        }
      } catch (err) {
        setInitError((err as Error)?.message || "Failed to initialize site config");
        setConfig(DEFAULT_CONFIG);
      } finally {
        setLoading(false);
        setIsLoaded(true);
      }
    },
    [applyConfigData]
  );

  useEffect(() => {
    loadConfig(false);

    const unsubTs = onTurnstileInvalidated(() => {
      setTurnstileRequired(true);
    });
    const unsubUnauth = onUnauthorized(() => {
      setSiteStatus("private-unauthenticated");
    });

    return () => {
      unsubTs();
      unsubUnauth();
    };
  }, [loadConfig]);

  const activeCustomTexts = previewConfig?.customTexts ?? config?.customTexts;
  const texts = useMemo(() => {
    const baseTexts = activeCustomTexts
      ? mergeTexts(defaultTexts, activeCustomTexts)
      : defaultTexts;
    return deepMerge(baseTexts, otherTexts);
  }, [activeCustomTexts]);

  const updatePreviewConfig = useCallback((newConfig: Partial<ConfigOptions>) => {
    setPreviewConfig(newConfig);
  }, []);

  const updateSavedThemeOptions = useCallback(
    (saved: Record<string, unknown>) => {
      updateCachedThemeOptions(saved);
      if (siteConfig) {
        const nextSite: CfsmSiteConfig = { ...siteConfig, theme_options: saved };
        applyConfigData(nextSite);
      }
      setPreviewConfig(null);
    },
    [applyConfigData, siteConfig]
  );

  const reloadConfig = useCallback(async () => {
    if (siteConfig) {
      applyConfigData(siteConfig);
    }
    setPreviewConfig(null);
  }, [applyConfigData, siteConfig]);

  const activeConfig = useMemo(
    () =>
      previewConfig
        ? { ...(config || DEFAULT_CONFIG), ...previewConfig }
        : config || DEFAULT_CONFIG,
    [config, previewConfig]
  );

  if (!isLoaded || !config) {
    return (
      <Loading
        text={i18next.t("homePage.loadingConfig")}
        className={!loading ? "fade-out" : ""}
      />
    );
  }

  if (initError) {
    return (
      <div className="fixed inset-0 flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle>加载配置失败</CardTitle>
            <CardDescription>{initError}</CardDescription>
          </CardHeader>
          <CardContent className="flex gap-2">
            <Button onClick={() => loadConfig(true)}>重试</Button>
            <a href={getAdminUrl()}>
              <Button variant="outline">前往后台</Button>
            </a>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (turnstileRequired && turnstileSiteKey) {
    return (
      <TurnstileGate
        siteKey={turnstileSiteKey}
        title={siteConfig?.site_title || "CF Server Monitor"}
        onVerified={async () => {
          await loadConfig(true);
        }}
      />
    );
  }

  return (
    <ConfigContext.Provider
      value={{
        ...activeConfig,
        siteConfig,
        publicSettings,
        siteStatus,
        texts,
        previewConfig,
        updatePreviewConfig,
        updateSavedThemeOptions,
        reloadConfig,
      }}>
      {children}
    </ConfigContext.Provider>
  );
}
