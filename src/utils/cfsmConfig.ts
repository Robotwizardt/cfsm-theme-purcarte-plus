const stripTrailingSlash = (s: string) => String(s || "").replace(/\/+$/, "");

let cachedApiBases: string[] | null = null;
let configuredMetaApiBase = false;

export function initCfsmConfig(): string[] {
  configuredMetaApiBase = false;
  const originBase =
    typeof window !== "undefined"
      ? stripTrailingSlash(window.location.origin)
      : "";

  let bases = originBase ? [originBase] : [];
  if (typeof document !== "undefined") {
    const metaApiBase = document
      .querySelector('meta[name="apiBase"]')
      ?.getAttribute("content");
    if (metaApiBase) {
      const parsed = metaApiBase
        .split(",")
        .map((s) => stripTrailingSlash(s.trim()))
        .filter(Boolean);
      if (parsed.length > 0) {
        configuredMetaApiBase = true;
        bases = parsed;
      }
    }
  }

  cachedApiBases = bases;
  return bases;
}

export function getApiBases(): string[] {
  if (!cachedApiBases || cachedApiBases.length === 0) {
    return initCfsmConfig();
  }
  return cachedApiBases;
}

export function getPrimaryApiBase(): string {
  return getApiBases()[0] || "";
}

export function hasConfiguredApiBase(): boolean {
  if (cachedApiBases === null) initCfsmConfig();
  return configuredMetaApiBase;
}

export function hasMultipleApiBases(): boolean {
  return getApiBases().length > 1;
}

export function getWsBaseByIndex(apiIndex = 0): string {
  const bases = getApiBases();
  const base = bases[apiIndex] || bases[0] || "";
  try {
    const u = new URL(base);
    const proto = u.protocol === "https:" ? "wss:" : "ws:";
    return `${proto}//${u.host}`;
  } catch {
    if (typeof window !== "undefined") {
      const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
      return `${proto}//${window.location.host}`;
    }
    return "";
  }
}

export function getAdminUrl(apiIndex = 0): string {
  const bases = getApiBases();
  const targetBase = bases[apiIndex] || bases[0] || "";
  if (
    typeof window !== "undefined" &&
    targetBase &&
    targetBase !== stripTrailingSlash(window.location.origin)
  ) {
    return `${targetBase}/admin#/admin`;
  }
  return "/admin#/admin";
}

export function getBackendAssetUrl(assetPath: string, apiIndex = 0): string {
  const cleanPath = String(assetPath || "").replace(/^\/+/, "");
  if (!cleanPath) return "";
  if (hasConfiguredApiBase()) {
    const bases = getApiBases();
    const base = bases[apiIndex] || bases[0] || "";
    if (base) return `${base}/${cleanPath}`;
  }
  return `/${cleanPath}`;
}

export function getThemeAssetUrl(assetPath: string): string {
  const cleanPath = String(assetPath || "").replace(/^\/+/, "");
  return cleanPath ? `./${cleanPath}` : "./";
}
