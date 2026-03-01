"use client";

import { useEffect, useRef } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import {
  IRVINE_CENTER,
  MAP_DEFAULT_ZOOM,
  MAP_STYLE,
} from "@/lib/constants";
import type { ScoredProperty } from "@/lib/types";
import { renderAmenityMarkers } from "@/app/components/map/MapOverlays";
import { createGlowMarkerElement } from "@/app/components/map/GlowMarker";

export interface MapViewProps {
  properties?: ScoredProperty[];
  selectedPropertyId?: string | null;
  onSelectProperty?: (id: string) => void;
  defaultAmenityOverlays?: string[];
}

const mapToken = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;

if (mapToken) {
  mapboxgl.accessToken = mapToken;
}

export function MapView({
  properties = [],
  selectedPropertyId,
  onSelectProperty,
  defaultAmenityOverlays = [],
}: MapViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const markersRef = useRef<mapboxgl.Marker[]>([]);
  const amenityMarkersRef = useRef<mapboxgl.Marker[]>([]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current || !mapToken) {
      return;
    }

    const map = new mapboxgl.Map({
      container: containerRef.current,
      style: MAP_STYLE,
      center: [IRVINE_CENTER.lng, IRVINE_CENTER.lat],
      zoom: MAP_DEFAULT_ZOOM,
    });

    map.addControl(new mapboxgl.NavigationControl(), "top-right");
    mapRef.current = map;

    return () => {
      markersRef.current.forEach((marker) => marker.remove());
      amenityMarkersRef.current.forEach((marker) => marker.remove());
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) {
      return;
    }

    markersRef.current.forEach((marker) => marker.remove());
    markersRef.current = [];

    if (properties.length === 0) {
      return;
    }

    const bounds = new mapboxgl.LngLatBounds();

    markersRef.current = properties.map((entry, index) => {
      const propertyId = entry.property.id;
      const element = createGlowMarkerElement(
        entry.overall_score,
        index + 1,
        index === 0,
        selectedPropertyId === propertyId,
      );

      element.addEventListener("click", () => {
        onSelectProperty?.(propertyId);
      });

      bounds.extend([entry.property.lng, entry.property.lat]);

      return new mapboxgl.Marker({ element })
        .setLngLat([entry.property.lng, entry.property.lat])
        .addTo(map);
    });

    if (properties.length === 1) {
      map.flyTo({
        center: [properties[0].property.lng, properties[0].property.lat],
        zoom: 13.5,
        essential: true,
      });
      return;
    }

    map.fitBounds(bounds, {
      padding: 60,
      maxZoom: 13.5,
      duration: 900,
    });
  }, [onSelectProperty, properties, selectedPropertyId]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) {
      return;
    }

    amenityMarkersRef.current.forEach((marker) => marker.remove());
    amenityMarkersRef.current = [];

    const amenities = (
      defaultAmenityOverlays.length > 0
        ? properties
            .slice(0, 3)
            .flatMap((property) =>
              property.nearby_amenities.filter((amenity) =>
                defaultAmenityOverlays.includes(amenity.type),
              ),
            )
        : properties[0]?.nearby_amenities.slice(0, 8) ?? []
    ).slice(0, 12);

    amenityMarkersRef.current = renderAmenityMarkers(map, amenities);
  }, [defaultAmenityOverlays, properties]);

  if (!mapToken) {
    return (
      <div className="flex h-full w-full items-center justify-center rounded-[28px] bg-[rgba(255,248,235,0.58)] text-center text-sm text-[var(--text-secondary)] shadow-[inset_0_0_0_1px_rgba(119,100,71,0.12)]">
        <div className="max-w-xs space-y-2 px-6">
          <p className="text-base font-semibold text-[var(--text-primary)]">
            Mapbox token missing
          </p>
          <p>
            Add <code>NEXT_PUBLIC_MAPBOX_TOKEN</code> to render the live Irvine
            map in Phase 2.
          </p>
        </div>
      </div>
    );
  }

  return <div ref={containerRef} className="h-full w-full rounded-[28px]" />;
}
