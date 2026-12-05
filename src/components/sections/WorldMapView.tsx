import { memo, useEffect, useMemo, useRef, useState } from "react";
import { useNodeData } from "@/contexts/NodeDataContext";
import { useTheme } from "@/hooks/useTheme";
import { useLocale } from "@/config/hooks";
import { getBackendAssetUrl } from "@/utils/cfsmConfig";
import { COORD_MAP, resolveCountryCode } from "@/components/enhanced/emojiMap";
import type { NodeData } from "@/types/node";

interface LeafletMap {
  remove: () => void;
  setView: (center: [number, number], zoom: number) => LeafletMap;
  invalidateSize: () => void;
}

interface LeafletLayer {
  addTo: (target: LeafletMap | LeafletLayerGroup) => this;
  removeLayer?: (layer: LeafletLayer) => void;
  bindTooltip?: (html: string, opts?: Record<string, unknown>) => this;
}

interface LeafletLayerGroup extends LeafletLayer {
  clearLayers: () => void;
}

interface LeafletGlobal {
  map: (el: HTMLElement, opts: Record<string, unknown>) => LeafletMap;
  control: {
    zoom: (opts: Record<string, unknown>) => { addTo: (map: LeafletMap) => void };
  };
  geoJSON: (
    data: unknown,
    opts: Record<string, unknown>
  ) => LeafletLayer;
  layerGroup: () => LeafletLayerGroup;
  divIcon: (opts: Record<string, unknown>) => unknown;
  marker: (coords: [number, number], opts: Record<string, unknown>) => LeafletLayer;
}

declare global {
  interface Window {
    L?: LeafletGlobal;
  }
}

let cachedLeafletPromise: Promise<LeafletGlobal> | null = null;
let cachedWorldGeoJson: Promise<unknown> | null = null;

function ensureLeafletLoaded(): Promise<LeafletGlobal> {
  if (window.L) return Promise.resolve(window.L);
  if (cachedLeafletPromise) return cachedLeafletPromise;

  cachedLeafletPromise = new Promise((resolve, reject) => {
    const cssId = "cfsm-leaflet-css";
    if (!document.getElementById(cssId)) {
      const link = document.createElement("link");
      link.id = cssId;
      link.rel = "stylesheet";
      link.href = getBackendAssetUrl("files/leaflet.css");
      document.head.appendChild(link);
    }

    const scriptId = "cfsm-leaflet-js";
    const existing = document.getElementById(scriptId) as HTMLScriptElement | null;
    if (existing) {
      existing.addEventListener("load", () => {
        if (window.L) resolve(window.L);
      });
      return;
    }

    const script = document.createElement("script");
    script.id = scriptId;
    script.src = getBackendAssetUrl("files/leaflet.js");
    script.onload = () => {
      if (window.L) resolve(window.L);
      else reject(new Error("Leaflet loaded without window.L"));
    };
    script.onerror = () => reject(new Error("Failed to load Leaflet script"));
    document.head.appendChild(script);
  });

  return cachedLeafletPromise;
}

function loadWorldGeoJson(): Promise<unknown> {
  if (cachedWorldGeoJson) return cachedWorldGeoJson;
  cachedWorldGeoJson = fetch(getBackendAssetUrl("files/world.zh.json")).then((res) => {
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  });
  return cachedWorldGeoJson;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export const WorldMapView = memo(({ nodes }: { nodes?: NodeData[] }) => {
  const { nodes: allNodes } = useNodeData();
  const { appearance, color } = useTheme();
  const { t } = useLocale();
  const targetNodes = nodes ?? allNodes;

  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const geoLayerRef = useRef<LeafletLayer | null>(null);
  const markersLayerRef = useRef<LeafletLayerGroup | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const isDark = useMemo(() => {
    if (appearance === "dark") return true;
    if (appearance === "light") return false;
    return window.matchMedia("(prefers-color-scheme: dark)").matches;
  }, [appearance]);

  const regionGroups = useMemo(() => {
    const map = new Map<string, { code: string; servers: NodeData[]; coords: [number, number] }>();
    for (const node of targetNodes) {
      const code = resolveCountryCode(node.region);
      if (!code) continue;
      const coords = COORD_MAP[code];
      if (!coords) continue;
      const existing = map.get(code);
      if (existing) {
        existing.servers.push(node);
      } else {
        map.set(code, { code, servers: [node], coords });
      }
    }
    return Array.from(map.values());
  }, [targetNodes]);

  useEffect(() => {
    let cancelled = false;
    let mapInstance: LeafletMap | null = null;

    const init = async () => {
      try {
        const [L, worldData] = await Promise.all([
          ensureLeafletLoaded(),
          loadWorldGeoJson(),
        ]);
        if (cancelled || !containerRef.current) return;

        const isMobile = window.innerWidth < 768;
        mapInstance = L.map(containerRef.current, {
          zoomControl: false,
          attributionControl: false,
          minZoom: 1,
          maxZoom: 6,
          worldCopyJump: true,
        }).setView(isMobile ? [35, 105] : [30, 15], isMobile ? 1 : 2);

        L.control.zoom({ position: "bottomright" }).addTo(mapInstance);
        mapRef.current = mapInstance;

        const accentColor =
          getComputedStyle(document.documentElement)
            .getPropertyValue("--accent-9")
            .trim() || "#6e56cf";

        const activeIso2 = new Set<string>();
        for (const group of regionGroups) {
          const upper = group.code.toUpperCase();
          activeIso2.add(upper);
          if (upper === "HK" || upper === "TW" || upper === "MO") {
            activeIso2.add("CN");
          }
        }

        geoLayerRef.current = L.geoJSON(worldData, {
          style: (feature: { properties?: { iso_a2?: string } }) => {
            const iso = String(feature?.properties?.iso_a2 || "").toUpperCase();
            const isActive = activeIso2.has(iso);
            return {
              fillColor: isActive
                ? accentColor
                : isDark
                  ? "#334155"
                  : "#cbd5e1",
              weight: 0.8,
              opacity: isDark ? 0.45 : 0.6,
              color: isDark ? "#1e293b" : "#94a3b8",
              fillOpacity: isActive ? 0.55 : isDark ? 0.35 : 0.45,
            };
          },
        }).addTo(mapInstance);

        const markersLayer = L.layerGroup().addTo(mapInstance);
        markersLayerRef.current = markersLayer;

        for (const group of regionGroups) {
          const safeCode = escapeHtml(group.code);
          const listHtml = group.servers
            .map((s) => `<div style="padding:1px 0;">• ${escapeHtml(s.name)}</div>`)
            .join("");

          const icon = L.divIcon({
            className: "cfsm-map-marker",
            html: `<div style="background:${accentColor};color:#fff;border-radius:9999px;min-width:24px;height:24px;padding:0 5px;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;border:2px solid rgba(255,255,255,0.9);box-shadow:0 2px 10px rgba(0,0,0,0.3);font-variant-numeric:tabular-nums;">${group.servers.length}</div>`,
            iconSize: [24, 24],
            iconAnchor: [12, 12],
          });

          const marker = L.marker(group.coords, { icon }).addTo(markersLayer);
          marker.bindTooltip?.(
            `<div style="font-size:12px;line-height:1.4;"><div style="font-weight:700;margin-bottom:4px;">${safeCode} (${group.servers.length})</div>${listHtml}</div>`,
            { direction: "top", offset: [0, -10] }
          );
        }

        setMapReady(true);
        setLoadError(null);
      } catch (err) {
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : "Failed to load map");
        }
      }
    };

    void init();

    return () => {
      cancelled = true;
      if (mapInstance) {
        mapInstance.remove();
      }
      mapRef.current = null;
      geoLayerRef.current = null;
      markersLayerRef.current = null;
    };
  }, [regionGroups, isDark, color]);

  return (
    <div className="relative w-full h-[460px] sm:h-[540px] rounded-xl overflow-hidden">
      <div className="absolute left-3 top-3 z-[400] rounded-lg border border-(--gray-a4)/70 bg-(--gray-a2)/80 purcarte-blur px-3 py-1.5 text-xs font-medium text-primary flex items-center gap-2 pointer-events-none">
        <span>{t("enhanced.earth.totalServers", { defaultValue: "节点分布" })}</span>
        <span className="font-bold text-(--accent-10) tabular-nums">
          {targetNodes.length}
        </span>
      </div>
      <div
        ref={containerRef}
        className="w-full h-full"
        style={{ background: "transparent" }}
      />
      {!mapReady && !loadError && (
        <div className="absolute inset-0 flex items-center justify-center text-xs text-secondary-foreground">
          {t("enhanced.earth.loading", { defaultValue: "地图加载中..." })}
        </div>
      )}
      {loadError && (
        <div className="absolute inset-0 flex items-center justify-center text-xs text-rose-500">
          {loadError}
        </div>
      )}
    </div>
  );
});
WorldMapView.displayName = "WorldMapView";
