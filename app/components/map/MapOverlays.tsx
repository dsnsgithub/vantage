"use client";

import type { Feature, FeatureCollection, Polygon } from "geojson";
import mapboxgl from "mapbox-gl";
import crimeZonesData from "@/data/crime-stats.json";
import { DIMENSION_TO_AMENITY_TYPES } from "@/app/components/map/overlay-config";
import type { AmenityResult, CrimeZone } from "@/lib/types";

const crimeZones = crimeZonesData as CrimeZone[];
const CRIME_SOURCE_ID = "crime-zones";
const CRIME_FILL_LAYER_ID = "crime-zones-fill";
const CRIME_OUTLINE_LAYER_ID = "crime-zones-outline";
const FLOOD_SOURCE_ID = "flood-zone";
const FLOOD_FILL_LAYER_ID = "flood-zone-fill";
const FLOOD_OUTLINE_LAYER_ID = "flood-zone-outline";

function canAccessStyle(map: mapboxgl.Map): boolean {
  try {
    const style = map.getStyle();
    return Boolean(style);
  } catch {
    return false;
  }
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function animateOverlayMarker(_element: HTMLDivElement, _index: number): void {
  // no-op: markers render immediately to avoid opacity:0 stuck states
}

let hoveredRouteKey: string | null = null;

function amenityKey(amenity: AmenityResult): string {
  return `${amenity.lat.toFixed(5)}:${amenity.lng.toFixed(5)}`;
}

const AMENITY_COLORS: Record<string, string> = {
  school: "#4670A8",
  library: "#4670A8",
  kindergarten: "#4670A8",
  childcare: "#4670A8",
  park: "#3D8B3D",
  garden: "#3D8B3D",
  playground: "#3D8B3D",
  bus_stop: "#B8860B",
  bus_station: "#B8860B",
  train_station: "#B8860B",
  supermarket: "#8B5E3C",
  marketplace: "#8B5E3C",
  restaurant: "#C0392B",
  cafe: "#8B6914",
  fast_food: "#C0392B",
  hospital: "#E74C3C",
  clinic: "#E74C3C",
  pharmacy: "#E74C3C",
  fitness_centre: "#7D5BA6",
  sports_centre: "#7D5BA6",
  bicycle_rental: "#2E8B57",
  bicycle_shop: "#2E8B57",
};

function hexToRgba(hex: string, alpha: number): string {
  const r = Number.parseInt(hex.slice(1, 3), 16);
  const g = Number.parseInt(hex.slice(3, 5), 16);
  const b = Number.parseInt(hex.slice(5, 7), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

function createAmenityMarkerElement(
  amenity: AmenityResult,
  index: number,
  emphasized: boolean,
): HTMLDivElement {
  const color = AMENITY_COLORS[amenity.type] ?? "#5a4a38";

  const wrapper = document.createElement("div");
  wrapper.style.display = "flex";
  wrapper.style.flexDirection = "column";
  wrapper.style.alignItems = "center";
  wrapper.style.gap = "3px";
  wrapper.style.cursor = "pointer";
  wrapper.style.zIndex = emphasized ? "10" : "5";

  const dotWrapper = document.createElement("div");
  dotWrapper.style.position = "relative";
  dotWrapper.style.display = "flex";
  dotWrapper.style.alignItems = "center";
  dotWrapper.style.justifyContent = "center";
  const haloSize = emphasized ? 40 : 34;
  dotWrapper.style.width = `${haloSize}px`;
  dotWrapper.style.height = `${haloSize}px`;

  const halo = document.createElement("div");
  halo.style.position = "absolute";
  halo.style.width = `${haloSize}px`;
  halo.style.height = `${haloSize}px`;
  halo.style.borderRadius = "50%";
  halo.style.backgroundColor = hexToRgba(color, 0.28);

  const coreSize = emphasized ? 22 : 18;
  const core = document.createElement("div");
  core.style.position = "relative";
  core.style.width = `${coreSize}px`;
  core.style.height = `${coreSize}px`;
  core.style.borderRadius = "50%";
  core.style.backgroundColor = color;
  core.style.border = `2px solid rgba(255,248,235,0.85)`;
  core.style.boxShadow = `0 4px 14px ${hexToRgba(color, 0.4)}, 0 0 0 1px rgba(0,0,0,0.06)`;

  dotWrapper.appendChild(halo);
  dotWrapper.appendChild(core);
  wrapper.appendChild(dotWrapper);

  const displayName =
    amenity.name === "Unnamed"
      ? amenity.type.replaceAll("_", " ")
      : amenity.name;
  const label = document.createElement("div");
  label.textContent = displayName;
  label.style.padding = "2px 8px";
  label.style.borderRadius = "5px";
  label.style.backgroundColor = "rgba(255,255,255,0.95)";
  label.style.border = `1px solid ${hexToRgba(color, 0.3)}`;
  label.style.fontSize = "10px";
  label.style.fontWeight = "600";
  label.style.lineHeight = "1.3";
  label.style.color = "#312518";
  label.style.whiteSpace = "nowrap";
  label.style.textAlign = "center";
  label.style.boxShadow = "0 2px 6px rgba(0,0,0,0.15)";
  label.style.opacity = "0";
  label.style.transform = "translateY(2px)";
  label.style.transition = "opacity 0.18s ease, transform 0.18s ease";
  label.style.pointerEvents = "none";
  wrapper.appendChild(label);

  const key = amenityKey(amenity);
  wrapper.addEventListener("mouseenter", () => {
    label.style.opacity = "1";
    label.style.transform = "translateY(0)";
    halo.style.transform = "scale(1.25)";
    halo.style.transition = "transform 0.18s ease";
    hoveredRouteKey = key;
  });
  wrapper.addEventListener("mouseleave", () => {
    label.style.opacity = "0";
    label.style.transform = "translateY(2px)";
    halo.style.transform = "scale(1)";
    hoveredRouteKey = null;
  });

  animateOverlayMarker(wrapper, index);
  return wrapper;
}

/** RGBA variants of SCORE_COLORS for overlay fills (cream palette). */
const OVERLAY_CRIME_COLORS = {
  below: "rgba(116,150,113,0.18)",
  average: "rgba(208,172,108,0.18)",
  above: "rgba(202,124,104,0.22)",
  default: "rgba(119,100,71,0.1)",
} as const;

function getCrimeColor(zone: CrimeZone): string {
  switch (zone.comparison_to_city_avg) {
    case "below":
      return OVERLAY_CRIME_COLORS.below;
    case "average":
      return OVERLAY_CRIME_COLORS.average;
    case "above":
      return OVERLAY_CRIME_COLORS.above;
    default:
      return OVERLAY_CRIME_COLORS.default;
  }
}

export function renderAmenityMarkers(
  map: mapboxgl.Map,
  amenities: AmenityResult[],
  emphasized: boolean = false,
): mapboxgl.Marker[] {
  return amenities.map((amenity, index) => {
    const element = createAmenityMarkerElement(amenity, index, emphasized);

    return new mapboxgl.Marker({ element })
      .setLngLat([amenity.lng, amenity.lat])
      .setPopup(
        new mapboxgl.Popup({ offset: 10 }).setHTML(
          `<div style="color:#312518;font-size:12px;line-height:1.4">
            <strong>${escapeHtml(amenity.name)}</strong><br/>
            ${escapeHtml(amenity.type)}
          </div>`,
        ),
      )
      .addTo(map);
  });
}

export function renderFilteredAmenityMarkers(
  map: mapboxgl.Map,
  amenities: AmenityResult[],
  dimensionKey: string,
): mapboxgl.Marker[] {
  const allowedTypes = DIMENSION_TO_AMENITY_TYPES[dimensionKey];

  if (!allowedTypes) {
    return [];
  }

  return renderAmenityMarkers(
    map,
    amenities.filter((amenity) => allowedTypes.includes(amenity.type)),
    true,
  );
}

export function renderCrimeOverlay(map: mapboxgl.Map): void {
  if (!canAccessStyle(map)) {
    return;
  }

  if (map.getSource(CRIME_SOURCE_ID)) {
    return;
  }

  const features: Array<Feature<Polygon>> = crimeZones.map((zone) => ({
    type: "Feature",
    properties: {
      name: zone.zone_name,
      color: getCrimeColor(zone),
      violent: zone.violent_crime_rate_per_100k,
      property: zone.property_crime_rate_per_100k,
      comparison: zone.comparison_to_city_avg,
    },
    geometry: {
      type: "Polygon",
      coordinates: [zone.zone_polygon.map(([lat, lng]) => [lng, lat])],
    },
  }));

  const featureCollection: FeatureCollection<Polygon> = {
    type: "FeatureCollection",
    features,
  };

  map.addSource(CRIME_SOURCE_ID, {
    type: "geojson",
    data: featureCollection,
  });

  map.addLayer({
    id: CRIME_FILL_LAYER_ID,
    type: "fill",
    source: CRIME_SOURCE_ID,
    paint: {
      "fill-color": ["get", "color"],
      "fill-opacity": 0.6,
    },
  });

  map.addLayer({
    id: CRIME_OUTLINE_LAYER_ID,
    type: "line",
    source: CRIME_SOURCE_ID,
    paint: {
      "line-color": "rgba(119,100,71,0.25)",
      "line-width": 1,
    },
  });
}

export function removeCrimeOverlay(map: mapboxgl.Map): void {
  if (!canAccessStyle(map)) {
    return;
  }

  if (map.getLayer(CRIME_OUTLINE_LAYER_ID)) {
    map.removeLayer(CRIME_OUTLINE_LAYER_ID);
  }
  if (map.getLayer(CRIME_FILL_LAYER_ID)) {
    map.removeLayer(CRIME_FILL_LAYER_ID);
  }
  if (map.getSource(CRIME_SOURCE_ID)) {
    map.removeSource(CRIME_SOURCE_ID);
  }
}

/** Flood overlay colors aligned with SCORE_COLORS (cream palette). */
function getFloodColors(riskLevel: string): { fill: string; outline: string } {
  switch (riskLevel) {
    case "high":
      return {
        fill: "rgba(202,124,104,0.25)",
        outline: "rgba(202,124,104,0.52)",
      };
    case "moderate":
      return {
        fill: "rgba(208,172,108,0.2)",
        outline: "rgba(208,172,108,0.46)",
      };
    default:
      return {
        fill: "rgba(116,150,113,0.12)",
        outline: "rgba(116,150,113,0.36)",
      };
  }
}

export function renderFloodOverlay(
  map: mapboxgl.Map,
  lat: number,
  lng: number,
  riskLevel: string,
): void {
  if (!canAccessStyle(map)) {
    return;
  }

  removeFloodOverlay(map);

  const radiusKm =
    riskLevel === "high" ? 1.2 : riskLevel === "moderate" ? 0.8 : 0.5;
  const coords: [number, number][] = [];
  const points = 64;

  for (let index = 0; index < points; index += 1) {
    const angle = (index / points) * 2 * Math.PI;
    const deltaLat = (radiusKm / 111.32) * Math.cos(angle);
    const deltaLng =
      (radiusKm / (111.32 * Math.cos((lat * Math.PI) / 180))) *
      Math.sin(angle);
    coords.push([lng + deltaLng, lat + deltaLat]);
  }
  coords.push(coords[0]);

  const colors = getFloodColors(riskLevel);
  const floodFeature: Feature<Polygon> = {
    type: "Feature",
    properties: {},
    geometry: {
      type: "Polygon",
      coordinates: [coords],
    },
  };

  map.addSource(FLOOD_SOURCE_ID, {
    type: "geojson",
    data: floodFeature,
  });

  map.addLayer({
    id: FLOOD_FILL_LAYER_ID,
    type: "fill",
    source: FLOOD_SOURCE_ID,
    paint: {
      "fill-color": colors.fill,
      "fill-opacity": 0.75,
    },
  });

  map.addLayer({
    id: FLOOD_OUTLINE_LAYER_ID,
    type: "line",
    source: FLOOD_SOURCE_ID,
    paint: {
      "line-color": colors.outline,
      "line-width": 1.5,
      "line-dasharray": [4, 2],
    },
  });
}

export function removeFloodOverlay(map: mapboxgl.Map): void {
  if (!canAccessStyle(map)) {
    return;
  }

  if (map.getLayer(FLOOD_OUTLINE_LAYER_ID)) {
    map.removeLayer(FLOOD_OUTLINE_LAYER_ID);
  }
  if (map.getLayer(FLOOD_FILL_LAYER_ID)) {
    map.removeLayer(FLOOD_FILL_LAYER_ID);
  }
  if (map.getSource(FLOOD_SOURCE_ID)) {
    map.removeSource(FLOOD_SOURCE_ID);
  }
}

const ROUTE_PREFIX = "amenity-route";
const DIRECTIONS_BASE = "https://api.mapbox.com/directions/v5/mapbox/driving";

interface DirectionsRoute {
  geometry?: { type: "LineString"; coordinates: [number, number][] };
}

async function fetchDrivingRoute(
  fromLng: number,
  fromLat: number,
  toLng: number,
  toLat: number,
): Promise<[number, number][] | null> {
  const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
  if (!token) return null;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 4000);

  try {
    const url = `${DIRECTIONS_BASE}/${fromLng},${fromLat};${toLng},${toLat}?geometries=geojson&overview=full&access_token=${token}`;
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timeoutId);
    if (!res.ok) return null;
    const data = (await res.json()) as { routes?: DirectionsRoute[] };
    return data.routes?.[0]?.geometry?.coordinates ?? null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeoutId);
  }
}

function straightLine(
  fromLng: number,
  fromLat: number,
  toLng: number,
  toLat: number,
): [number, number][] {
  const steps = 30;
  const coords: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    coords.push([
      fromLng + (toLng - fromLng) * t,
      fromLat + (toLat - fromLat) * t,
    ]);
  }
  return coords;
}

export function renderAmenityRoutes(
  map: mapboxgl.Map,
  propertyLat: number,
  propertyLng: number,
  amenities: AmenityResult[],
): () => void {
  if (!canAccessStyle(map)) {
    return () => {};
  }

  let cancelled = false;
  const sourceIds: string[] = [];
  const layerIds: string[] = [];
  const routeKeys: string[] = [];
  let frameId: number | null = null;

  const closest = [...amenities]
    .sort((a, b) => a.distance_meters - b.distance_meters)
    .slice(0, 8);

  const addRoute = (
    index: number,
    coords: [number, number][],
    color: string,
  ) => {
    if (cancelled || !canAccessStyle(map)) return;

    const sourceId = `${ROUTE_PREFIX}-src-${index}`;
    const baseLayerId = `${ROUTE_PREFIX}-base-${index}`;
    const pulseLayerId = `${ROUTE_PREFIX}-pulse-${index}`;

    if (map.getSource(sourceId)) return;

    map.addSource(sourceId, {
      type: "geojson",
      data: {
        type: "Feature",
        properties: {},
        geometry: { type: "LineString", coordinates: coords },
      },
    });

    map.addLayer({
      id: baseLayerId,
      type: "line",
      source: sourceId,
      paint: {
        "line-color": color,
        "line-width": 3.5,
        "line-opacity": 0,
        "line-blur": 0,
      },
    });

    map.addLayer({
      id: pulseLayerId,
      type: "line",
      source: sourceId,
      paint: {
        "line-color": color,
        "line-width": 3.5,
        "line-opacity": 0.55,
        "line-dasharray": [2, 3],
      },
    });

    sourceIds.push(sourceId);
    layerIds.push(baseLayerId, pulseLayerId);
  };

  void Promise.all(
    closest.map(async (amenity, index) => {
      routeKeys[index] = amenityKey(amenity);
      const color = AMENITY_COLORS[amenity.type] ?? "#5a4a38";
      const coords = await fetchDrivingRoute(
        propertyLng,
        propertyLat,
        amenity.lng,
        amenity.lat,
      );
      addRoute(
        index,
        coords ?? straightLine(propertyLng, propertyLat, amenity.lng, amenity.lat),
        color,
      );
    }),
  ).then(() => {
    if (cancelled) return;

    let offset = 0;
    const animate = () => {
      offset = (offset + 0.08) % (Math.PI * 2);
      const hovered = hoveredRouteKey;
      const anyHovered = hovered !== null;

      for (let i = 0; i < closest.length; i++) {
        const baseId = `${ROUTE_PREFIX}-base-${i}`;
        const pulseId = `${ROUTE_PREFIX}-pulse-${i}`;
        const isThis = hovered !== null && routeKeys[i] === hovered;

        if (map.getLayer(baseId)) {
          map.setPaintProperty(baseId, "line-opacity", isThis ? 0.9 : 0);
          map.setPaintProperty(baseId, "line-width", isThis ? 5.5 : 3.5);
        }
        if (map.getLayer(pulseId)) {
          const dashOpacity = isThis ? 0 : anyHovered ? 0.15 : 0.55;
          map.setPaintProperty(pulseId, "line-opacity", dashOpacity + (isThis ? 0 : 0.06 * Math.sin(offset)));
          map.setPaintProperty(pulseId, "line-width", 3.5);
        }
      }
      frameId = requestAnimationFrame(animate);
    };
    frameId = requestAnimationFrame(animate);
  });

  return () => {
    cancelled = true;
    if (frameId !== null) {
      cancelAnimationFrame(frameId);
    }
    if (!canAccessStyle(map)) return;
    for (const id of layerIds) {
      if (map.getLayer(id)) map.removeLayer(id);
    }
    for (const id of sourceIds) {
      if (map.getSource(id)) map.removeSource(id);
    }
  };
}
