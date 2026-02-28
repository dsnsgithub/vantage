"use client";

import type { AmenityResult, CrimeZone, FloodZoneFeature } from "@/lib/types";

export interface MapOverlaysProps {
  amenities?: AmenityResult[];
  crimeZones?: CrimeZone[];
  floodZone?: FloodZoneFeature | null;
  visibleLayers?: string[];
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
