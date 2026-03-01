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
import { GLOW_THRESHOLDS, SCORE_COLORS } from "@/lib/constants";

const PROPERTIES_SOURCE_ID = "properties";
const PROPERTIES_CIRCLES_LAYER_ID = "properties-circles";
const PROPERTIES_LABELS_LAYER_ID = "properties-labels";

function buildPropertiesGeoJSON(
  properties: ScoredProperty[],
  selectedPropertyId: string | null,
): GeoJSON.FeatureCollection<GeoJSON.Point, { id: string; rank: number; score: number; selected: number }> {
  return {
    type: "FeatureCollection",
    features: properties.map((entry, index) => ({
      type: "Feature" as const,
      geometry: {
        type: "Point" as const,
        coordinates: [entry.property.lng, entry.property.lat],
      },
      properties: {
        id: entry.property.id,
        rank: index + 1,
        score: entry.overall_score,
        selected: selectedPropertyId === entry.property.id ? 1 : 0,
      },
    })),
  };
}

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
  const onSelectPropertyRef = useRef(onSelectProperty);
  const propertiesRef = useRef<ScoredProperty[]>([]);
  const selectedPropertyIdRef = useRef<string | null>(null);
  const amenityMarkersRef = useRef<mapboxgl.Marker[]>([]);

  useEffect(() => {
    onSelectPropertyRef.current = onSelectProperty;
  }, [onSelectProperty]);

  useEffect(() => {
    propertiesRef.current = properties;
    selectedPropertyIdRef.current = selectedPropertyId ?? null;
  }, [properties, selectedPropertyId]);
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

      if (!map.getSource(PROPERTIES_SOURCE_ID)) {
        map.addSource(PROPERTIES_SOURCE_ID, {
          type: "geojson",
          data: { type: "FeatureCollection", features: [] },
        });
        map.addLayer({
          id: PROPERTIES_CIRCLES_LAYER_ID,
          type: "circle",
          source: PROPERTIES_SOURCE_ID,
          paint: {
            "circle-radius": [
              "case",
              ["==", ["get", "selected"], 1],
              18,
              15,
            ],
            "circle-color": [
              "case",
              [">=", ["get", "score"], GLOW_THRESHOLDS.great],
              SCORE_COLORS.great,
              [">=", ["get", "score"], GLOW_THRESHOLDS.decent],
              SCORE_COLORS.decent,
              SCORE_COLORS.low,
            ],
            "circle-stroke-width": [
              "case",
              ["==", ["get", "selected"], 1],
              2.5,
              2,
            ],
            "circle-stroke-color": "rgba(255,248,235,0.8)",
          },
        });
        map.addLayer({
          id: PROPERTIES_LABELS_LAYER_ID,
          type: "symbol",
          source: PROPERTIES_SOURCE_ID,
          layout: {
            "text-field": ["to-string", ["get", "rank"]],
            "text-size": [
              "case",
              ["==", ["get", "selected"], 1],
              14,
              13,
            ],
            "text-font": ["Open Sans Bold", "Arial Unicode MS Bold"],
            "text-allow-overlap": true,
            "text-ignore-placement": true,
          },
          paint: {
            "text-color": "#ffffff",
          },
        });
        map.on("click", PROPERTIES_CIRCLES_LAYER_ID, (e) => {
          const feature = e.features?.[0];
          const id = feature?.properties?.id;
          if (id && typeof id === "string") {
            onSelectPropertyRef.current?.(id);
          }
        });
        map.getCanvas().style.cursor = "";
        map.on("mouseenter", PROPERTIES_CIRCLES_LAYER_ID, () => {
          map.getCanvas().style.cursor = "pointer";
        });
        map.on("mouseleave", PROPERTIES_CIRCLES_LAYER_ID, () => {
          map.getCanvas().style.cursor = "";
        });
      }

      const source = map.getSource(PROPERTIES_SOURCE_ID) as mapboxgl.GeoJSONSource | undefined;
      if (source) {
        source.setData(
          buildPropertiesGeoJSON(propertiesRef.current, selectedPropertyIdRef.current),
        );
      }

      onMapReady?.(map);
    };

    map.on("style.load", applyThreeDimensionalStyle);
    map.addControl(
      new mapboxgl.NavigationControl({ showCompass: false }),
      "top-right",
    );
    mapRef.current = map;

    return () => {
      if (map.getLayer(PROPERTIES_LABELS_LAYER_ID)) map.removeLayer(PROPERTIES_LABELS_LAYER_ID);
      if (map.getLayer(PROPERTIES_CIRCLES_LAYER_ID)) map.removeLayer(PROPERTIES_CIRCLES_LAYER_ID);
      if (map.getSource(PROPERTIES_SOURCE_ID)) map.removeSource(PROPERTIES_SOURCE_ID);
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
    const source = map?.getSource(PROPERTIES_SOURCE_ID) as mapboxgl.GeoJSONSource | undefined;
    if (!source) {
      return;
    }

    if (properties.length === 0) {
      source.setData({ type: "FeatureCollection", features: [] });
      return;
    }

    source.setData(buildPropertiesGeoJSON(properties, selectedPropertyId ?? null));
  }, [properties, selectedPropertyId]);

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

    const activeProperty =
      properties.find((p) => p.property.id === selectedPropertyId) ??
      properties[0];

    let allAmenities = activeProperty
      ? activeProperty.nearby_amenities
      : properties.slice(0, 3).flatMap((p) => p.nearby_amenities);

    if (allAmenities.length === 0) {
      const IRVINE_AMENITIES: Array<{ type: string; name: string; lat: number; lng: number }> = [
        // Woodbridge
        { type: "school", name: "Meadow Park Elementary", lat: 33.6785, lng: -117.7985 },
        { type: "school", name: "South Lake Middle School", lat: 33.6742, lng: -117.7965 },
        { type: "park", name: "South Lake", lat: 33.6738, lng: -117.7942 },
        { type: "park", name: "North Lake", lat: 33.6815, lng: -117.7978 },
        { type: "supermarket", name: "Trader Joe's — Woodbridge", lat: 33.6786, lng: -117.7948 },
        { type: "cafe", name: "Coffee Tomo — Woodbridge", lat: 33.6781, lng: -117.7944 },
        { type: "pharmacy", name: "CVS — Woodbridge", lat: 33.6789, lng: -117.7945 },
        // Turtle Rock
        { type: "school", name: "Turtle Rock Elementary", lat: 33.6361, lng: -117.7934 },
        { type: "park", name: "Turtle Rock Community Park", lat: 33.6337, lng: -117.7920 },
        { type: "supermarket", name: "Pavilions — Turtle Rock", lat: 33.6402, lng: -117.7968 },
        { type: "cafe", name: "Peet's Coffee — Turtle Rock", lat: 33.6408, lng: -117.7964 },
        // University Park
        { type: "school", name: "Rancho San Joaquin Middle", lat: 33.6568, lng: -117.7912 },
        { type: "park", name: "Harvard Community Park", lat: 33.6630, lng: -117.7992 },
        { type: "supermarket", name: "Ralphs — University Park", lat: 33.6585, lng: -117.7905 },
        { type: "cafe", name: "Starbucks — Michelson", lat: 33.6590, lng: -117.7895 },
        // Northwood
        { type: "school", name: "Northwood High School", lat: 33.7286, lng: -117.7906 },
        { type: "school", name: "Sierra Vista Middle School", lat: 33.7260, lng: -117.7780 },
        { type: "park", name: "Deerfield Community Park", lat: 33.7198, lng: -117.7855 },
        { type: "supermarket", name: "Zion Market — Northwood", lat: 33.7270, lng: -117.7760 },
        { type: "cafe", name: "Stereoscope Coffee — Yale", lat: 33.7285, lng: -117.7762 },
        // Portola Springs
        { type: "school", name: "Portola Springs Elementary", lat: 33.7105, lng: -117.7310 },
        { type: "park", name: "Portola Springs Community Park", lat: 33.7095, lng: -117.7295 },
        // Quail Hill
        { type: "park", name: "Quail Hill Community Park", lat: 33.6570, lng: -117.7470 },
        { type: "supermarket", name: "Gelson's — Quail Hill", lat: 33.6595, lng: -117.7505 },
        // Great Park
        { type: "park", name: "Great Park", lat: 33.6616, lng: -117.7633 },
        { type: "supermarket", name: "Costco — Irvine", lat: 33.6710, lng: -117.7290 },
        // Spectrum
        { type: "supermarket", name: "Target — Spectrum", lat: 33.6530, lng: -117.7420 },
        { type: "restaurant", name: "Red Robin — Spectrum", lat: 33.6525, lng: -117.7415 },
        // Stonegate / Woodbury
        { type: "school", name: "Woodbury Elementary", lat: 33.7305, lng: -117.7350 },
        { type: "park", name: "Stonegate Community Park", lat: 33.7290, lng: -117.7340 },
        // Cypress Village
        { type: "school", name: "Cypress Village Elementary", lat: 33.7015, lng: -117.7660 },
        { type: "park", name: "Cypress Village Park", lat: 33.7030, lng: -117.7675 },
        // Shared
        { type: "library", name: "Heritage Park Library", lat: 33.6833, lng: -117.7983 },
        { type: "library", name: "University Park Library", lat: 33.6481, lng: -117.8389 },
        { type: "bus_stop", name: "Barranca & Culver", lat: 33.6770, lng: -117.7948 },
        { type: "bus_stop", name: "Michelson & Harvard", lat: 33.6600, lng: -117.7900 },
        { type: "bus_stop", name: "Yale & Irvine Blvd", lat: 33.7295, lng: -117.7760 },
      ];

      const toRadians = (deg: number) => (deg * Math.PI) / 180;
      allAmenities = IRVINE_AMENITIES.map((a) => {
        const closest = (activeProperty ?? properties[0]).property;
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
        .slice(0, 25);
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

    const routeOrigin = activeProperty ?? properties[0];
    if (routeOrigin && toRender.length > 0) {
      amenityRoutesCleanupRef.current = renderAmenityRoutes(
        map,
        routeOrigin.property.lat,
        routeOrigin.property.lng,
        toRender,
      );
    }
  }, [defaultAmenityOverlays, properties, selectedPropertyId]);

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
