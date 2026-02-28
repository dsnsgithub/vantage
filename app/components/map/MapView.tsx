"use client";

import { useEffect, useRef, useCallback } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import type { ScoredProperty, AmenityResult } from "@/lib/types";
import {
  IRVINE_CENTER,
  MAP_DEFAULT_ZOOM,
  MAP_STYLE,
  GLOW_THRESHOLDS,
} from "@/lib/constants";

export interface MapViewProps {
  properties?: ScoredProperty[];
  selectedPropertyId?: string | null;
  onSelectProperty?: (id: string) => void;
  defaultAmenityOverlays?: AmenityResult[];
  amenityTypes?: string[];
}

function getMarkerColor(score: number): string {
  if (score >= GLOW_THRESHOLDS.great) return "#4ade80";
  if (score >= GLOW_THRESHOLDS.decent) return "#fbbf24";
  return "#f87171";
}

function createMarkerEl(
  score: number,
  rank: number,
  isTopPick: boolean,
  isSelected: boolean
): HTMLDivElement {
  const wrapper = document.createElement("div");
  wrapper.style.cssText = "cursor: pointer;";

  const el = document.createElement("div");
  const color = getMarkerColor(score);
  el.className = "vantage-marker";
  el.style.cssText = `
    width: 32px; height: 32px; border-radius: 50%;
    background: ${color}; display: flex; align-items: center;
    justify-content: center; color: #2C2416;
    font-weight: 700; font-size: 12px;
    box-shadow: 0 0 20px ${color}88, 0 0 60px ${color}33;
    transition: scale 0.2s ease;
    scale: ${isSelected ? "1.3" : "1"};
    ${isTopPick ? "animation: pulse-glow 2s ease-in-out infinite;" : ""}
  `;
  el.textContent = String(rank);

  wrapper.appendChild(el);
  wrapper.addEventListener("mouseenter", () => {
    el.style.scale = "1.2";
  });
  wrapper.addEventListener("mouseleave", () => {
    el.style.scale = isSelected ? "1.3" : "1";
  });
  return wrapper;
}

function createAmenityMarkerEl(amenity: AmenityResult): HTMLDivElement {
  const el = document.createElement("div");
  el.style.cssText = `
    width: 8px; height: 8px; border-radius: 50%;
    background: rgba(156, 114, 72, 0.8); border: 1px solid rgba(44, 36, 22, 0.2);
    cursor: default;
  `;
  el.title = `${amenity.name} (${amenity.type}) — ${amenity.distance_meters}m`;
  return el;
}

export function MapView({
  properties = [],
  selectedPropertyId,
  onSelectProperty,
  defaultAmenityOverlays = [],
  amenityTypes = [],
}: MapViewProps) {
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<mapboxgl.Map | null>(null);
  const markers = useRef<mapboxgl.Marker[]>([]);
  const amenityMarkers = useRef<mapboxgl.Marker[]>([]);

  void amenityTypes;

  const clearMarkers = useCallback(() => {
    markers.current.forEach((m) => m.remove());
    markers.current = [];
    amenityMarkers.current.forEach((m) => m.remove());
    amenityMarkers.current = [];
  }, []);

  useEffect(() => {
    if (!mapContainer.current || map.current) return;

    const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
    if (!token) {
      console.warn("[MapView] NEXT_PUBLIC_MAPBOX_TOKEN not set");
      return;
    }

    mapboxgl.accessToken = token;
    map.current = new mapboxgl.Map({
      container: mapContainer.current,
      style: "mapbox://styles/mapbox/standard",
      center: [IRVINE_CENTER.lng, IRVINE_CENTER.lat],
      zoom: MAP_DEFAULT_ZOOM,
      pitch: 55,
      bearing: -15,
      antialias: true,
      attributionControl: false,
    });

    map.current.on("style.load", () => {
      map.current!.setConfigProperty("basemap", "lightPreset", "dusk");
      map.current!.setConfigProperty("basemap", "showPointOfInterestLabels", false);
      map.current!.setConfigProperty("basemap", "showTransitLabels", false);
    });

    map.current.addControl(
      new mapboxgl.NavigationControl({ showCompass: false }),
      "top-right"
    );

    return () => {
      map.current?.remove();
      map.current = null;
    };
  }, []);

  useEffect(() => {
    if (!map.current || properties.length === 0) return;
    clearMarkers();

    const bounds = new mapboxgl.LngLatBounds();

    properties.forEach((sp, i) => {
      const el = createMarkerEl(
        sp.overall_score,
        i + 1,
        i === 0,
        sp.property.id === selectedPropertyId
      );

      el.addEventListener("click", () => {
        onSelectProperty?.(sp.property.id);
      });

      const marker = new mapboxgl.Marker({ element: el })
        .setLngLat([sp.property.lng, sp.property.lat])
        .addTo(map.current!);

      markers.current.push(marker);
      bounds.extend([sp.property.lng, sp.property.lat]);
    });

    map.current.fitBounds(bounds, {
      padding: { top: 60, bottom: 60, left: 60, right: 60 },
      maxZoom: 14,
    });
  }, [properties, selectedPropertyId, onSelectProperty, clearMarkers]);

  useEffect(() => {
    if (!map.current) return;
    amenityMarkers.current.forEach((m) => m.remove());
    amenityMarkers.current = [];

    defaultAmenityOverlays.forEach((amenity) => {
      const el = createAmenityMarkerEl(amenity);
      const marker = new mapboxgl.Marker({ element: el })
        .setLngLat([amenity.lng, amenity.lat])
        .addTo(map.current!);
      amenityMarkers.current.push(marker);
    });
  }, [defaultAmenityOverlays]);

  useEffect(() => {
    if (!map.current || !selectedPropertyId) return;
    const sp = properties.find((p) => p.property.id === selectedPropertyId);
    if (sp) {
      map.current.flyTo({
        center: [sp.property.lng, sp.property.lat],
        zoom: 14,
        duration: 800,
      });
    }
  }, [selectedPropertyId, properties]);

  return (
    <div ref={mapContainer} className="w-full h-full rounded-none" />
  );
}
