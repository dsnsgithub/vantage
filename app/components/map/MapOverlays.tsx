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

function animateOverlayMarker(element: HTMLDivElement, index: number): void {
  requestAnimationFrame(() => {
    element.animate(
      [
        { opacity: 0, transform: "scale(0.6) translateY(8px)" },
        { opacity: 1, transform: "scale(1) translateY(0)" },
      ],
      {
        duration: 350,
        delay: index * 60,
        easing: "cubic-bezier(0.16, 1, 0.3, 1)",
        fill: "both",
      },
    );
  });
}

function createAmenityMarkerElement(
  amenity: AmenityResult,
  index: number,
  emphasized: boolean,
): HTMLDivElement {
  const element = document.createElement("div");
  element.style.display = "flex";
  element.style.flexDirection = "column";
  element.style.alignItems = "center";
  element.style.gap = emphasized ? "6px" : "0";

  const pin = document.createElement("div");
  pin.style.width = emphasized ? "16px" : "10px";
  pin.style.height = emphasized ? "16px" : "10px";
  pin.style.borderRadius = "999px";
  pin.style.backgroundColor = emphasized
    ? "rgba(97, 76, 51, 0.82)"
    : "rgba(53, 43, 31, 0.62)";
  pin.style.border = emphasized
    ? "2px solid rgba(255,248,235,0.92)"
    : "1px solid rgba(255,248,235,0.7)";
  pin.style.boxShadow = emphasized
    ? "0 8px 18px rgba(58,45,29,0.24)"
    : "0 4px 10px rgba(58,45,29,0.18)";

  element.appendChild(pin);

  if (emphasized) {
    const label = document.createElement("div");
    label.textContent = amenity.name || amenity.type.replaceAll("_", " ");
    label.style.maxWidth = "118px";
    label.style.borderRadius = "999px";
    label.style.border = "1px solid rgba(120,102,76,0.18)";
    label.style.backgroundColor = "rgba(255,248,235,0.96)";
    label.style.padding = "3px 8px";
    label.style.fontSize = "10px";
    label.style.fontWeight = "600";
    label.style.lineHeight = "1.35";
    label.style.color = "rgb(63, 48, 31)";
    label.style.whiteSpace = "nowrap";
    label.style.overflow = "hidden";
    label.style.textOverflow = "ellipsis";
    label.style.boxShadow = "0 10px 18px rgba(80,60,30,0.08)";
    element.appendChild(label);
  }

  animateOverlayMarker(element, index);
  return element;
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

    return new mapboxgl.Marker({ element, anchor: "bottom" })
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
