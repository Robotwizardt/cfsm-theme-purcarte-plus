import { createContext } from "react";
import type { ConfigOptions, SiteStatus } from "./default";
import { DEFAULT_CONFIG } from "./default";
import type { PublicInfo } from "@/types/node.d";
import type { CfsmSiteConfig } from "@/types/cfsm";
import { defaultTexts } from "./locales";

export interface ConfigContextType extends ConfigOptions {
  siteConfig: CfsmSiteConfig | null;
  publicSettings: PublicInfo | null;
  siteStatus: SiteStatus;
  texts: typeof defaultTexts;
  previewConfig: Partial<ConfigOptions> | null;
  updatePreviewConfig: (newConfig: Partial<ConfigOptions>) => void;
  updateSavedThemeOptions: (saved: Record<string, unknown>) => void;
  reloadConfig: () => Promise<void>;
}

export const ConfigContext = createContext<ConfigContextType>({
  ...DEFAULT_CONFIG,
  siteConfig: null,
  publicSettings: null,
  siteStatus: "public",
  texts: defaultTexts,
  previewConfig: null,
  updatePreviewConfig: () => {},
  updateSavedThemeOptions: () => {},
  reloadConfig: async () => {},
});
