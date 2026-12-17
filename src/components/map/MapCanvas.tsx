"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import maplibregl from "maplibre-gl";
import {
  buildJourneyArcs,
  getJourneyDurationSeconds,
  sampleJourneyAtProgress,
  type BuiltTransferArc,
} from "@/lib/geo/arcBuilder";
import { useStudioStore } from "@/store/useStudioStore";
import type { ClubNode, MapStyleId } from "@/types/studio";

export interface MapCanvasHandle {
  getWebGLCanvas: () => HTMLCanvasElement | null;
  getMapInstance: () => maplibregl.Map | null;
  fitJourneyBounds: () => void;
  forceSyncProgress: (progress: number) => void;
}

interface MapCanvasProps {
  canvasHandleRef: React.MutableRefObject<MapCanvasHandle | null>;
}

const MAP_STYLE_URLS: Record<MapStyleId, string> = {
  "globe-3d": "https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json",
  "stadium-dark": "https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json",
  "tactical-minimal": "https://basemaps.cartocdn.com/gl/dark-matter-nolabels-gl-style/style.json",
};

function createKickingPlayerImage(): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const svg = `
      <svg xmlns="http://www.w3.org/2000/svg" width="72" height="72" viewBox="0 0 72 72">
        <defs>
          <filter id="glow" x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="2.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        <g filter="url(#glow)">
          <!-- Dark stadium badge backing -->
          <circle cx="36" cy="36" r="28" fill="#070B14" fill-opacity="0.88" stroke="#C8FF00" stroke-width="2.2" />
          <!-- Motion trail behind ball -->
          <path d="M40 46 L52 44 M43 50 L54 49" stroke="#00E5FF" stroke-width="2" stroke-linecap="round" opacity="0.85" />
          <!-- Footballer head -->
          <circle cx="29" cy="19" r="4.5" fill="#F8FAFC" />
          <!-- Torso & arms -->
          <path d="M28 24 L24 37 L16 32 M27 26 L36 29" stroke="#F8FAFC" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round" fill="none" />
          <!-- Planting leg -->
          <path d="M24 37 L19 52" stroke="#F8FAFC" stroke-width="3.6" stroke-linecap="round" fill="none" />
          <!-- Kicking leg (high follow-through) -->
          <path d="M25 37 L38 42 L45 46" stroke="#C8FF00" stroke-width="3.8" stroke-linecap="round" stroke-linejoin="round" fill="none" />
          <!-- Soccer ball -->
          <circle cx="51" cy="46" r="5.8" fill="#F8FAFC" stroke="#070B14" stroke-width="1.4" />
          <polygon points="51,42.5 53.5,44.4 52.5,47.4 49.5,47.4 48.5,44.4" fill="#070B14" />
        </g>
      </svg>
    `;
    const img = new Image(72, 72);
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  });
}

function createClubBadgeElement(club: ClubNode, isActive: boolean): HTMLDivElement {
  const wrapper = document.createElement("div");
  wrapper.className = "flex flex-col items-center pointer-events-auto select-none cursor-pointer group";

  const ring = document.createElement("div");
  ring.style.width = isActive ? "46px" : "36px";
  ring.style.height = isActive ? "46px" : "36px";
  ring.style.borderRadius = "9999px";
  ring.style.background = club.logoUrl
    ? "rgba(7, 11, 20, 0.92)"
    : `radial-gradient(circle at 30% 30%, ${club.primaryColor}, #0B1220 95%)`;
  ring.style.border = isActive ? "2.5px solid #C8FF00" : "2px solid rgba(248, 250, 252, 0.65)";
  ring.style.boxShadow = isActive
    ? "0 0 24px rgba(200, 255, 0, 0.6), 0 4px 14px rgba(0,0,0,0.65)"
    : "0 0 12px rgba(0, 229, 255, 0.25), 0 3px 10px rgba(0,0,0,0.5)";
  ring.style.display = "flex";
  ring.style.alignItems = "center";
  ring.style.justifyContent = "center";
  ring.style.padding = club.logoUrl ? "5px" : "0";
  ring.style.transition = "all 220ms ease";

  const appendCodeFallback = () => {
    ring.innerHTML = "";
    ring.style.padding = "0";
    ring.style.background = `radial-gradient(circle at 30% 30%, ${club.primaryColor}, #0B1220 95%)`;
    const code = document.createElement("span");
    code.textContent = club.shortCode;
    code.style.fontFamily = "var(--font-space-grotesk), sans-serif";
    code.style.fontWeight = "700";
    code.style.fontSize = isActive ? "11px" : "10px";
    code.style.letterSpacing = "0.04em";
    code.style.color = "#F8FAFC";
    code.style.textShadow = "0 1px 3px rgba(0,0,0,0.85)";
    ring.appendChild(code);
  };

  if (club.logoUrl) {
    const img = document.createElement("img");
    img.src = club.logoUrl;
    img.alt = club.name;
    img.loading = "lazy";
    img.decoding = "async";
    img.style.width = "100%";
    img.style.height = "100%";
    img.style.objectFit = "contain";
    img.onerror = appendCodeFallback;
    ring.appendChild(img);
  } else {
    appendCodeFallback();
  }

  const labelBox = document.createElement("div");
  labelBox.style.marginTop = "4px";
  labelBox.style.textAlign = "center";
  labelBox.style.background = "rgba(7, 11, 20, 0.78)";
  labelBox.style.backdropFilter = "blur(6px)";
  labelBox.style.padding = "2px 7px";
  labelBox.style.borderRadius = "6px";
  labelBox.style.border = isActive
    ? "1px solid rgba(200, 255, 0, 0.5)"
    : "1px solid rgba(255, 255, 255, 0.09)";

  const cityEl = document.createElement("div");
  cityEl.textContent = club.city;
  cityEl.style.fontFamily = "var(--font-space-grotesk), sans-serif";
  cityEl.style.fontSize = "11px";
  cityEl.style.fontWeight = "600";
  cityEl.style.lineHeight = "1.2";
  cityEl.style.color = "#F8FAFC";
  labelBox.appendChild(cityEl);

  if (club.stadium) {
    const stadiumEl = document.createElement("div");
    stadiumEl.textContent = club.stadium;
    stadiumEl.style.fontSize = "9px";
    stadiumEl.style.color = "#94A3B8";
    stadiumEl.style.lineHeight = "1.15";
    labelBox.appendChild(stadiumEl);
  }

  wrapper.appendChild(ring);
  wrapper.appendChild(labelBox);
  return wrapper;
}

export function MapCanvas({ canvasHandleRef }: MapCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const rafRef = useRef<number | null>(null);
  const lastFrameRef = useRef<number>(0);
  const lastCameraEaseRef = useRef<number>(0);
  const [mapReady, setMapReady] = useState(false);

  const journey = useStudioStore((s) => s.journey);
  const activeClubHub = useStudioStore((s) => s.activeClubHub);
  const isPlaying = useStudioStore((s) => s.isPlaying);
  const progress = useStudioStore((s) => s.progress);
  const speed = useStudioStore((s) => s.speed);
  const followCamera = useStudioStore((s) => s.followCamera);
  const cameraPitch = useStudioStore((s) => s.cameraPitch);
  const mapStyle = useStudioStore((s) => s.mapStyle);
  const isExporting = useStudioStore((s) => s.isExporting);

  const arcs: BuiltTransferArc[] = useMemo(
    () => buildJourneyArcs(journey.transfers),
    [journey.transfers]
  );

  const uniqueClubs = useMemo(() => {
    const map = new Map<string, ClubNode>();
    if (activeClubHub?.club) {
      map.set(activeClubHub.club.id, activeClubHub.club);
    }
    for (const t of journey.transfers) {
      if (!map.has(t.fromClub.id)) map.set(t.fromClub.id, t.fromClub);
      if (!map.has(t.toClub.id)) map.set(t.toClub.id, t.toClub);
    }
    return Array.from(map.values());
  }, [journey.transfers, activeClubHub]);

  const applyProjection = React.useCallback((map: maplibregl.Map, styleId: MapStyleId) => {
    try {
      if (styleId === "globe-3d") {
        map.setProjection({ type: "globe" });
      } else {
        map.setProjection({ type: "mercator" });
      }
    } catch {
      // fallback safely if style not ready
    }
  }, []);

  const updateMapLayers = React.useCallback(
    (map: maplibregl.Map, targetProgress: number, allowCameraMove: boolean) => {
      if (!map.isStyleLoaded()) return;

      const sample = sampleJourneyAtProgress(arcs, targetProgress);
      if (!sample) {
        const emptyFC: GeoJSON.FeatureCollection = { type: "FeatureCollection", features: [] };
        (map.getSource("pitcharc-completed") as maplibregl.GeoJSONSource | undefined)?.setData(emptyFC);
        (map.getSource("pitcharc-active") as maplibregl.GeoJSONSource | undefined)?.setData(emptyFC);
        (map.getSource("pitcharc-plane") as maplibregl.GeoJSONSource | undefined)?.setData(emptyFC);
        return;
      }

      const completedFeatures = sample.completedLegIndices.map((idx) => ({
        type: "Feature" as const,
        properties: { transferType: arcs[idx].leg.transferType },
        geometry: {
          type: "LineString" as const,
          coordinates: arcs[idx].coordinates,
        },
      }));

      const activeIsHighFee = (sample.activeLeg.feeEur ?? 0) >= 50_000_000;

      const activeFeature = {
        type: "FeatureCollection" as const,
        features: [
          {
            type: "Feature" as const,
            properties: {
              highFee: activeIsHighFee ? 1 : 0,
              transferType: sample.activeLeg.transferType,
            },
            geometry: {
              type: "LineString" as const,
              coordinates: sample.activeArcCoords,
            },
          },
        ],
      };

      const planeFeature = {
        type: "FeatureCollection" as const,
        features: [
          {
            type: "Feature" as const,
            properties: { bearing: sample.planeBearing },
            geometry: {
              type: "Point" as const,
              coordinates: sample.planePosition,
            },
          },
        ],
      };

      const completedSrc = map.getSource("pitcharc-completed") as maplibregl.GeoJSONSource | undefined;
      completedSrc?.setData({ type: "FeatureCollection", features: completedFeatures });

      const activeSrc = map.getSource("pitcharc-active") as maplibregl.GeoJSONSource | undefined;
      activeSrc?.setData(activeFeature);

      const planeSrc = map.getSource("pitcharc-plane") as maplibregl.GeoJSONSource | undefined;
      planeSrc?.setData(planeFeature);

      if (allowCameraMove && useStudioStore.getState().followCamera) {
        const now = performance.now();
        if (now - lastCameraEaseRef.current > 90) {
          lastCameraEaseRef.current = now;
          const dist = arcs[sample.activeLegIndex]?.distanceKm ?? 800;
          const isGlobe = useStudioStore.getState().mapStyle === "globe-3d";
          const dynamicZoom = isGlobe
            ? dist > 4500
              ? 2.6
              : dist > 1500
                ? 3.8
                : 4.7
            : dist > 4500
              ? 3.2
              : dist > 1500
                ? 4.4
                : 5.2;

          map.easeTo({
            center: sample.planePosition,
            zoom: dynamicZoom,
            pitch: useStudioStore.getState().cameraPitch,
            duration: 130,
            easing: (t) => t,
          });
        }
      }
    },
    [arcs]
  );

  const setupSourcesAndLayers = React.useCallback(
    async (map: maplibregl.Map, styleId: MapStyleId) => {
      applyProjection(map, styleId);

      if (!map.hasImage("pitcharc-plane-icon")) {
        try {
          const img = await createKickingPlayerImage();
          if (!map.hasImage("pitcharc-plane-icon")) {
            map.addImage("pitcharc-plane-icon", img);
          }
        } catch {
          // ignore if unmounted
        }
      }

      const emptyFC: GeoJSON.FeatureCollection = { type: "FeatureCollection", features: [] };

      if (!map.getSource("pitcharc-completed")) {
        map.addSource("pitcharc-completed", { type: "geojson", data: emptyFC });
      }
      if (!map.getSource("pitcharc-active")) {
        map.addSource("pitcharc-active", { type: "geojson", data: emptyFC });
      }
      if (!map.getSource("pitcharc-plane")) {
        map.addSource("pitcharc-plane", { type: "geojson", data: emptyFC });
      }

      if (!map.getLayer("pitcharc-completed-glow")) {
        map.addLayer({
          id: "pitcharc-completed-glow",
          type: "line",
          source: "pitcharc-completed",
          layout: { "line-cap": "round", "line-join": "round" },
          paint: {
            "line-color": "#00E5FF",
            "line-width": 8,
            "line-opacity": 0.24,
            "line-blur": 4,
          },
        });
      }

      if (!map.getLayer("pitcharc-completed-line")) {
        map.addLayer({
          id: "pitcharc-completed-line",
          type: "line",
          source: "pitcharc-completed",
          layout: { "line-cap": "round", "line-join": "round" },
          paint: {
            "line-color": "#00E5FF",
            "line-width": 2.8,
            "line-opacity": 0.92,
          },
        });
      }

      if (!map.getLayer("pitcharc-active-glow")) {
        map.addLayer({
          id: "pitcharc-active-glow",
          type: "line",
          source: "pitcharc-active",
          layout: { "line-cap": "round", "line-join": "round" },
          paint: {
            "line-color": [
              "case",
              ["==", ["get", "highFee"], 1],
              "#FFB020",
              "#C8FF00",
            ],
            "line-width": 12,
            "line-opacity": 0.36,
            "line-blur": 6,
          },
        });
      }

      if (!map.getLayer("pitcharc-active-line")) {
        map.addLayer({
          id: "pitcharc-active-line",
          type: "line",
          source: "pitcharc-active",
          layout: { "line-cap": "round", "line-join": "round" },
          paint: {
            "line-color": [
              "case",
              ["==", ["get", "highFee"], 1],
              "#FFB020",
              "#C8FF00",
            ],
            "line-width": 3.8,
            "line-opacity": 1,
          },
        });
      }

      if (!map.getLayer("pitcharc-plane-symbol")) {
        map.addLayer({
          id: "pitcharc-plane-symbol",
          type: "symbol",
          source: "pitcharc-plane",
          layout: {
            "icon-image": "pitcharc-plane-icon",
            "icon-size": 0.68,
            "icon-rotate": 0,
            "icon-rotation-alignment": "viewport",
            "icon-allow-overlap": true,
            "icon-ignore-placement": true,
          },
        });
      }

      updateMapLayers(map, useStudioStore.getState().progress, false);
    },
    [applyProjection, updateMapLayers]
  );

  useEffect(() => {
    if (!containerRef.current) return;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: MAP_STYLE_URLS[mapStyle],
      center: [8.5, 48.5],
      zoom: 3.6,
      pitch: cameraPitch,
      bearing: 0,
      canvasContextAttributes: {
        preserveDrawingBuffer: true,
        antialias: true,
      },
      attributionControl: { compact: true },
    });

    mapRef.current = map;

    map.on("load", () => {
      void setupSourcesAndLayers(map, useStudioStore.getState().mapStyle).then(() => {
        setMapReady(true);
      });
    });

    return () => {
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      map.remove();
      mapRef.current = null;
      setMapReady(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Switch map style / projection cleanly
  const prevStyleUrlRef = useRef<string>(MAP_STYLE_URLS[mapStyle]);
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    const targetUrl = MAP_STYLE_URLS[mapStyle];
    if (targetUrl !== prevStyleUrlRef.current) {
      prevStyleUrlRef.current = targetUrl;
      map.setStyle(targetUrl);
      map.once("style.load", () => {
        void setupSourcesAndLayers(map, mapStyle);
      });
    } else {
      applyProjection(map, mapStyle);
    }
  }, [mapStyle, mapReady, setupSourcesAndLayers, applyProjection]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    map.easeTo({ pitch: cameraPitch, duration: 250 });
  }, [cameraPitch, mapReady]);

  const fitJourneyBounds = React.useCallback(() => {
    const map = mapRef.current;
    if (!map || uniqueClubs.length === 0) return;

    // If a single newly searched club is active (0 transfers yet), fly directly onto its stadium!
    if (uniqueClubs.length === 1) {
      const c = uniqueClubs[0];
      map.flyTo({
        center: [c.longitude, c.latitude],
        zoom: 6.2,
        pitch: useStudioStore.getState().cameraPitch,
        duration: 1200,
      });
      return;
    }

    const bounds = new maplibregl.LngLatBounds();
    uniqueClubs.forEach((c) => bounds.extend([c.longitude, c.latitude]));

    map.fitBounds(bounds, {
      padding: { top: 130, bottom: 150, left: 320, right: 160 },
      maxZoom: 5.5,
      pitch: useStudioStore.getState().cameraPitch,
      duration: 950,
    });
  }, [uniqueClubs]);

  useEffect(() => {
    if (!mapReady) return;
    fitJourneyBounds();
  }, [journey.id, activeClubHub?.club.id, mapReady, fitJourneyBounds]);

  useEffect(() => {
    canvasHandleRef.current = {
      getWebGLCanvas: () => mapRef.current?.getCanvas() ?? null,
      getMapInstance: () => mapRef.current,
      fitJourneyBounds,
      forceSyncProgress: (p: number) => {
        const map = mapRef.current;
        if (map) {
          updateMapLayers(map, p, true);
        }
      },
    };
  }, [canvasHandleRef, fitJourneyBounds, updateMapLayers]);

  const activeSample = useMemo(
    () => sampleJourneyAtProgress(arcs, progress),
    [arcs, progress]
  );

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    const activeClubId = activeSample?.activeLeg.toClub.id ?? activeClubHub?.club.id;
    uniqueClubs.forEach((club) => {
      const el = createClubBadgeElement(club, club.id === activeClubId);
      el.addEventListener("click", () => {
        const idx = journey.transfers.findIndex((t) => t.toClub.id === club.id);
        if (idx >= 0) {
          useStudioStore.getState().jumpToLeg(idx);
        }
      });

      const marker = new maplibregl.Marker({ element: el, anchor: "center" })
        .setLngLat([club.longitude, club.latitude])
        .addTo(map);
      markersRef.current.push(marker);
    });
  }, [uniqueClubs, activeSample?.activeLeg.toClub.id, activeClubHub?.club.id, mapReady, journey.transfers]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    updateMapLayers(map, progress, !isExporting && followCamera && isPlaying);
  }, [progress, mapReady, updateMapLayers, isExporting, followCamera, isPlaying]);

  useEffect(() => {
    if (!isPlaying || isExporting || !mapReady) {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      return;
    }

    lastFrameRef.current = performance.now();
    const totalSeconds = getJourneyDurationSeconds(arcs.length);

    const tick = (now: number) => {
      const dtSeconds = Math.min(0.05, (now - lastFrameRef.current) / 1000);
      lastFrameRef.current = now;

      const state = useStudioStore.getState();
      if (!state.isPlaying || state.isExporting) return;

      const nextProgress = state.progress + (dtSeconds * state.speed) / totalSeconds;
      if (nextProgress >= 1) {
        state.setProgress(1);
        state.setIsPlaying(false);
        return;
      }

      state.setProgress(nextProgress);
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);

    return () => {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [isPlaying, isExporting, mapReady, arcs.length, speed]);

  return (
    <div
      className="relative w-full h-full"
      style={{
        background:
          mapStyle === "globe-3d"
            ? "radial-gradient(circle at 50% 45%, #0D1B2A 0%, #050914 55%, #02040A 100%)"
            : "#070B14",
      }}
    >
      <div ref={containerRef} className="w-full h-full" />
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(circle at 50% 45%, transparent 50%, rgba(4, 8, 18, 0.52) 100%)",
        }}
      />
    </div>
  );
}
