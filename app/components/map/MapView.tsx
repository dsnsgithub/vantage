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
  renderAmenityRoutes,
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
  const amenityRoutesCleanupRef = useRef<(() => void) | null>(null);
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
      if (amenityRoutesCleanupRef.current) {
        amenityRoutesCleanupRef.current();
      }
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
    if (amenityRoutesCleanupRef.current) {
      amenityRoutesCleanupRef.current();
      amenityRoutesCleanupRef.current = null;
    }

    const emphSet = new Set(defaultAmenityOverlays);

    let allAmenities = properties
      .slice(0, 3)
      .flatMap((property) => property.nearby_amenities);

    if (allAmenities.length === 0) {
      const IRVINE_AMENITIES: Array<{ type: string; name: string; lat: number; lng: number }> = [
        { type: "school", name: "Northwood Elementary", lat: 33.7319, lng: -117.7956 },
        { type: "school", name: "University High School", lat: 33.6555, lng: -117.8226 },
        { type: "school", name: "Woodbridge High School", lat: 33.6803, lng: -117.8117 },
        { type: "school", name: "Irvine High School", lat: 33.6680, lng: -117.7897 },
        { type: "library", name: "Heritage Park Library", lat: 33.6833, lng: -117.7983 },
        { type: "library", name: "University Park Library", lat: 33.6481, lng: -117.8389 },
        { type: "park", name: "Heritage Community Park", lat: 33.6841, lng: -117.7987 },
        { type: "park", name: "Woodbridge Community Park", lat: 33.6796, lng: -117.8095 },
        { type: "park", name: "Bill Barber Memorial Park", lat: 33.6974, lng: -117.8193 },
        { type: "park", name: "Harvard Community Park", lat: 33.6630, lng: -117.7992 },
        { type: "park", name: "Great Park", lat: 33.6616, lng: -117.7633 },
        { type: "supermarket", name: "Trader Joe's", lat: 33.6884, lng: -117.7948 },
        { type: "supermarket", name: "H Mart", lat: 33.6864, lng: -117.8260 },
        { type: "supermarket", name: "Whole Foods Market", lat: 33.6648, lng: -117.8268 },
        { type: "bus_stop", name: "Culver & Irvine Blvd", lat: 33.6976, lng: -117.7940 },
        { type: "bus_stop", name: "Alton & Jeffrey", lat: 33.6720, lng: -117.7930 },
        { type: "restaurant", name: "Eureka!", lat: 33.6589, lng: -117.8258 },
        { type: "restaurant", name: "Gen Korean BBQ", lat: 33.6838, lng: -117.8259 },
        { type: "cafe", name: "Philz Coffee", lat: 33.6590, lng: -117.8282 },
        { type: "cafe", name: "Stereoscope Coffee", lat: 33.6856, lng: -117.8255 },
        { type: "fast_food", name: "In-N-Out Burger", lat: 33.6873, lng: -117.8348 },
        { type: "pharmacy", name: "CVS Pharmacy", lat: 33.6889, lng: -117.7945 },
      ];

      const toRadians = (deg: number) => (deg * Math.PI) / 180;
      allAmenities = IRVINE_AMENITIES.map((a) => {
        const closest = properties[0].property;
        const dLat = toRadians(a.lat - closest.lat);
        const dLng = toRadians(a.lng - closest.lng);
        const h =
          Math.sin(dLat / 2) ** 2 +
          Math.cos(toRadians(closest.lat)) *
            Math.cos(toRadians(a.lat)) *
            Math.sin(dLng / 2) ** 2;
        const dist = 2 * 6_371_000 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
        return { type: a.type, name: a.name, lat: a.lat, lng: a.lng, distance_meters: Math.round(dist) };
      })
        .filter((a) => a.distance_meters <= 5000)
        .sort((a, b) => a.distance_meters - b.distance_meters)
        .slice(0, 20);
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

    const topProperty = properties[0];
    if (topProperty && toRender.length > 0) {
      amenityRoutesCleanupRef.current = renderAmenityRoutes(
        map,
        topProperty.property.lat,
        topProperty.property.lng,
        toRender,
      );
    }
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
