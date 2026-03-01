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
  label.style.maxWidth = "130px";
  label.style.padding = "2px 7px";
  label.style.borderRadius = "5px";
  label.style.backgroundColor = "rgba(255,255,255,0.95)";
  label.style.border = `1px solid ${hexToRgba(color, 0.3)}`;
  label.style.fontSize = "10px";
  label.style.fontWeight = "600";
  label.style.lineHeight = "1.3";
  label.style.color = "#312518";
  label.style.whiteSpace = "nowrap";
  label.style.overflow = "hidden";
  label.style.textOverflow = "ellipsis";
  label.style.textAlign = "center";
  label.style.boxShadow = "0 2px 6px rgba(0,0,0,0.15)";
  label.style.opacity = "0";
  label.style.transform = "translateY(2px)";
  label.style.transition = "opacity 0.18s ease, transform 0.18s ease";
  label.style.pointerEvents = "none";
  wrapper.appendChild(label);

  wrapper.addEventListener("mouseenter", () => {
    label.style.opacity = "1";
    label.style.transform = "translateY(0)";
    halo.style.transform = "scale(1.25)";
    halo.style.transition = "transform 0.18s ease";
  });
  wrapper.addEventListener("mouseleave", () => {
    label.style.opacity = "0";
    label.style.transform = "translateY(2px)";
    halo.style.transform = "scale(1)";
  });

  animateOverlayMarker(wrapper, index);
  return wrapper;
}

function getCrimeColor(zone: CrimeZone): string {
  switch (zone.comparison_to_city_avg) {
    case "below":
      return "rgba(111,143,108,0.18)";
    case "average":
      return "rgba(192,145,79,0.18)";
    case "above":
      return "rgba(185,114,91,0.22)";
    default:
      return "rgba(119,100,71,0.1)";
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

function getFloodColors(riskLevel: string): { fill: string; outline: string } {
  switch (riskLevel) {
    case "high":
      return {
        fill: "rgba(185,114,91,0.25)",
        outline: "rgba(185,114,91,0.52)",
      };
    case "moderate":
      return {
        fill: "rgba(192,145,79,0.2)",
        outline: "rgba(192,145,79,0.46)",
      };
    default:
      return {
        fill: "rgba(111,143,108,0.12)",
        outline: "rgba(111,143,108,0.36)",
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

function buildArc(
  fromLng: number,
  fromLat: number,
  toLng: number,
  toLat: number,
  steps: number = 40,
): [number, number][] {
  const coords: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const lng = fromLng + (toLng - fromLng) * t;
    const lat = fromLat + (toLat - fromLat) * t;
    coords.push([lng, lat]);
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

  const closest = [...amenities]
    .sort((a, b) => a.distance_meters - b.distance_meters)
    .slice(0, 8);

  const sourceIds: string[] = [];
  const layerIds: string[] = [];

  for (const [index, amenity] of closest.entries()) {
    const color = AMENITY_COLORS[amenity.type] ?? "#5a4a38";
    const arc = buildArc(propertyLng, propertyLat, amenity.lng, amenity.lat);
    const sourceId = `${ROUTE_PREFIX}-src-${index}`;
    const baseLayerId = `${ROUTE_PREFIX}-base-${index}`;
    const pulseLayerId = `${ROUTE_PREFIX}-pulse-${index}`;

    if (map.getSource(sourceId)) {
      continue;
    }

    map.addSource(sourceId, {
      type: "geojson",
      data: {
        type: "Feature",
        properties: {},
        geometry: { type: "LineString", coordinates: arc },
      },
    });

    map.addLayer({
      id: baseLayerId,
      type: "line",
      source: sourceId,
      paint: {
        "line-color": color,
        "line-width": 2,
        "line-opacity": 0.18,
        "line-blur": 1,
      },
    });

    map.addLayer({
      id: pulseLayerId,
      type: "line",
      source: sourceId,
      paint: {
        "line-color": color,
        "line-width": 2.5,
        "line-opacity": 0.55,
        "line-dasharray": [2, 4],
      },
    });

    sourceIds.push(sourceId);
    layerIds.push(baseLayerId, pulseLayerId);
  }

  let offset = 0;
  let frameId: number | null = null;
  const pulseIds = layerIds.filter((id) => id.includes("-pulse-"));

  const animate = () => {
    offset = (offset + 0.15) % 6;
    for (const id of pulseIds) {
      if (map.getLayer(id)) {
        map.setPaintProperty(id, "line-dasharray", [2, 4]);
        map.setPaintProperty(id, "line-translate", [
          Math.sin(offset) * 0.3,
          Math.cos(offset) * 0.3,
        ]);
        map.setPaintProperty(
          id,
          "line-opacity",
          0.35 + 0.2 * Math.sin(offset * 1.2),
        );
      }
    }
    frameId = requestAnimationFrame(animate);
  };

  frameId = requestAnimationFrame(animate);

  return () => {
    if (frameId !== null) {
      cancelAnimationFrame(frameId);
    }
    if (!canAccessStyle(map)) {
      return;
    }
    for (const id of layerIds) {
      if (map.getLayer(id)) {
        map.removeLayer(id);
      }
    }
    for (const id of sourceIds) {
      if (map.getSource(id)) {
        map.removeSource(id);
      }
    }
  };
}
