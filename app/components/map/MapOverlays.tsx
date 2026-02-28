"use client";

import mapboxgl from "mapbox-gl";
import type { AmenityResult, CrimeZone, FloodZoneFeature } from "@/lib/types";

export interface MapOverlaysProps {
  amenities?: AmenityResult[];
  crimeZones?: CrimeZone[];
  floodZone?: FloodZoneFeature | null;
  visibleLayers?: string[];
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

export function renderAmenityMarkers(
  map: mapboxgl.Map,
  amenities: AmenityResult[],
): mapboxgl.Marker[] {
  return amenities.map((amenity) => {
    const element = document.createElement("div");
    element.style.width = "10px";
    element.style.height = "10px";
    element.style.borderRadius = "999px";
    element.style.backgroundColor = "rgba(53, 43, 31, 0.62)";
    element.style.border = "1px solid rgba(255, 248, 235, 0.7)";
    element.style.boxShadow = "0 4px 10px rgba(58,45,29,0.18)";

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

export function MapOverlays({
  amenities,
  crimeZones,
  floodZone,
  visibleLayers,
}: MapOverlaysProps) {
  void amenities;
  void crimeZones;
  void floodZone;
  void visibleLayers;

  return <div data-component="MapOverlays" />;
}
