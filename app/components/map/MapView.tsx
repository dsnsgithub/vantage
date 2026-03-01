"use client";

import { useEffect, useRef } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import {
  IRVINE_CENTER,
  MAP_BEARING,
  MAP_DEFAULT_ZOOM,
  MAP_LIGHT_PRESET,
  MAP_PITCH,
  MAP_STYLE,
} from "@/lib/constants";
import {
  AMENITY_OVERLAY_DIMENSIONS,
  DIMENSION_TO_AMENITY_TYPES,
} from "@/app/components/map/overlay-config";
import {
  removeCrimeOverlay,
  removeFloodOverlay,
  renderAmenityMarkers,
  renderCrimeOverlay,
  renderFilteredAmenityMarkers,
  renderFloodOverlay,
} from "@/app/components/map/MapOverlays";
import { removeWalkingPaths, renderWalkingPaths } from "@/app/components/map/WalkingPaths";
import type { AmenityResult, ScoredProperty } from "@/lib/types";
import { createGlowMarkerElement } from "@/app/components/map/GlowMarker";

export interface MapViewProps {
  properties?: ScoredProperty[];
  selectedPropertyId?: string | null;
  onSelectProperty?: (id: string) => void;
  defaultAmenityOverlays?: string[];
  visibleOverlays?: string[];
  selectedProperty?: ScoredProperty | null;
  onMapReady?: (map: mapboxgl.Map) => void;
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
  visibleOverlays = [],
  selectedProperty = null,
  onMapReady,
}: MapViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const markersRef = useRef<mapboxgl.Marker[]>([]);
  const amenityMarkersRef = useRef<mapboxgl.Marker[]>([]);
  const overlayAmenityMarkersRef = useRef<mapboxgl.Marker[]>([]);
  const walkingPathPrefixRef = useRef<string | null>(null);
  const walkingPathRunRef = useRef(0);

  const clearOverlayMarkers = () => {
    overlayAmenityMarkersRef.current.forEach((marker) => marker.remove());
    overlayAmenityMarkersRef.current = [];
  };

  const clearOverlayLayers = (map: mapboxgl.Map) => {
    removeCrimeOverlay(map);
    removeFloodOverlay(map);

    if (walkingPathPrefixRef.current) {
      removeWalkingPaths(map, walkingPathPrefixRef.current);
      walkingPathPrefixRef.current = null;
    }
  };

  const getOverlayAmenities = (
    amenities: AmenityResult[],
    dimensionKeys: string[],
  ): AmenityResult[] => {
    const seen = new Set<string>();
    const filtered: AmenityResult[] = [];

    for (const dimension of dimensionKeys) {
      const allowedTypes = DIMENSION_TO_AMENITY_TYPES[dimension] ?? [];
      const markers = amenities.filter((amenity) =>
        allowedTypes.includes(amenity.type),
      );

      for (const amenity of markers) {
        const key = `${amenity.type}:${amenity.lat}:${amenity.lng}`;
        if (seen.has(key)) {
          continue;
        }
        seen.add(key);
        filtered.push(amenity);
      }
    }

    return filtered;
  };

  useEffect(() => {
    if (!containerRef.current || mapRef.current || !mapToken) {
      return;
    }

    const map = new mapboxgl.Map({
      container: containerRef.current,
      style: MAP_STYLE,
      center: [IRVINE_CENTER.lng, IRVINE_CENTER.lat],
      zoom: MAP_DEFAULT_ZOOM,
      pitch: MAP_PITCH,
      bearing: MAP_BEARING,
    });

    const applyThreeDimensionalStyle = () => {
      map.setConfigProperty("basemap", "lightPreset", MAP_LIGHT_PRESET);

      if (!map.getSource("mapbox-dem")) {
        map.addSource("mapbox-dem", {
          type: "raster-dem",
          url: "mapbox://mapbox.mapbox-terrain-dem-v1",
          tileSize: 512,
          maxzoom: 14,
        });
      }

      map.setTerrain({ source: "mapbox-dem", exaggeration: 1.2 });
      onMapReady?.(map);
    };

    map.on("style.load", applyThreeDimensionalStyle);
    map.addControl(
      new mapboxgl.NavigationControl({ showCompass: false }),
      "top-right",
    );
    mapRef.current = map;

    return () => {
      markersRef.current.forEach((marker) => marker.remove());
      amenityMarkersRef.current.forEach((marker) => marker.remove());
      clearOverlayMarkers();
      clearOverlayLayers(map);
      map.off("style.load", applyThreeDimensionalStyle);
      map.remove();
      mapRef.current = null;
    };
  }, [onMapReady]);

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

      return new mapboxgl.Marker({ element, anchor: "bottom" })
        .setLngLat([entry.property.lng, entry.property.lat])
        .addTo(map);
    });
  }, [onSelectProperty, properties, selectedPropertyId]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || properties.length === 0) {
      return;
    }

    amenityMarkersRef.current.forEach((marker) => marker.remove());
    amenityMarkersRef.current = [];

    const emphSet = new Set(defaultAmenityOverlays);

    let allAmenities = properties
      .slice(0, 3)
      .flatMap((property) => property.nearby_amenities);

    if (allAmenities.length === 0) {
      const LOCAL_AMENITIES: Array<{ type: string; name: string; dLat: number; dLng: number }> = [
        { type: "school", name: "Meadow Park Elementary", dLat: 0.0018, dLng: 0.0015 },
        { type: "school", name: "Northwood High School", dLat: -0.0025, dLng: 0.0028 },
        { type: "park", name: "Heritage Park", dLat: -0.0012, dLng: -0.0016 },
        { type: "park", name: "Woodbridge Community Park", dLat: 0.0020, dLng: 0.0008 },
        { type: "supermarket", name: "Trader Joe's", dLat: 0.0010, dLng: -0.0018 },
        { type: "supermarket", name: "H Mart", dLat: -0.0015, dLng: 0.0014 },
        { type: "bus_stop", name: "OCTA Route 79 Stop", dLat: 0.0008, dLng: 0.0004 },
        { type: "bus_stop", name: "OCTA Route 66 Stop", dLat: -0.0010, dLng: -0.0007 },
        { type: "restaurant", name: "Eureka! Irvine", dLat: 0.0007, dLng: 0.0020 },
        { type: "cafe", name: "Philz Coffee", dLat: 0.0004, dLng: 0.0008 },
        { type: "library", name: "Heritage Park Library", dLat: -0.0014, dLng: -0.0020 },
        { type: "playground", name: "Turtle Rock Playground", dLat: 0.0016, dLng: -0.0010 },
      ];

      allAmenities = properties.slice(0, 3).flatMap((property) =>
        LOCAL_AMENITIES.map((a) => ({
          type: a.type,
          name: a.name,
          lat: property.property.lat + a.dLat,
          lng: property.property.lng + a.dLng,
          distance_meters: Math.round(
            Math.sqrt(a.dLat ** 2 + a.dLng ** 2) * 111_320,
          ),
        })),
      );
    }

    const seen = new Set<string>();
    const deduped: AmenityResult[] = [];

    for (const amenity of allAmenities) {
      const key = `${amenity.type}:${amenity.lat.toFixed(4)}:${amenity.lng.toFixed(4)}`;
      if (!seen.has(key)) {
        seen.add(key);
        deduped.push(amenity);
      }
    }

    const toRender = deduped
      .sort((a, b) => a.distance_meters - b.distance_meters)
      .slice(0, 30);

    const emphasized = toRender.filter(
      (a) => emphSet.size === 0 || emphSet.has(a.type),
    );
    const deemphasized = toRender.filter(
      (a) => emphSet.size > 0 && !emphSet.has(a.type),
    );

    amenityMarkersRef.current = [
      ...renderAmenityMarkers(map, deemphasized, false),
      ...renderAmenityMarkers(map, emphasized, true),
    ];
  }, [defaultAmenityOverlays, properties]);

  useEffect(() => {
    const map = mapRef.current;

    if (!map) {
      return;
    }

    let cancelled = false;
    const overlayDimensions = AMENITY_OVERLAY_DIMENSIONS.filter((dimension) =>
      visibleOverlays.includes(dimension),
    );

    const applyOverlays = async () => {
      clearOverlayMarkers();
      clearOverlayLayers(map);

      if (!selectedProperty) {
        return;
      }

      if (visibleOverlays.includes("safety")) {
        renderCrimeOverlay(map);
      }

      if (visibleOverlays.includes("climate_risk")) {
        renderFloodOverlay(
          map,
          selectedProperty.property.lat,
          selectedProperty.property.lng,
          selectedProperty.climate.risk_level,
        );
      }

      for (const dimension of overlayDimensions) {
        const markers = renderFilteredAmenityMarkers(
          map,
          selectedProperty.nearby_amenities,
          dimension,
        );
        overlayAmenityMarkersRef.current.push(...markers);
      }

      const overlayAmenities = getOverlayAmenities(
        selectedProperty.nearby_amenities,
        overlayDimensions,
      );

      if (overlayAmenities.length > 0) {
        const pathPrefix = `walking-path-${walkingPathRunRef.current + 1}`;
        walkingPathRunRef.current += 1;
        walkingPathPrefixRef.current = pathPrefix;

        await renderWalkingPaths(
          map,
          selectedProperty.property.lat,
          selectedProperty.property.lng,
          overlayAmenities,
          pathPrefix,
        );

        if (cancelled) {
          removeWalkingPaths(map, pathPrefix);
        }
      }
    };

    if (!map.isStyleLoaded()) {
      const handleLoad = () => {
        void applyOverlays();
      };
      map.once("load", handleLoad);

      return () => {
        cancelled = true;
        map.off("load", handleLoad);
        clearOverlayMarkers();
        clearOverlayLayers(map);
      };
    }

    void applyOverlays();

    return () => {
      cancelled = true;
      clearOverlayMarkers();
      clearOverlayLayers(map);
    };
  }, [selectedProperty, visibleOverlays]);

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
