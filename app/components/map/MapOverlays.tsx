"use client";

import type { AmenityResult } from "@/lib/types";

export interface MapOverlaysProps {
  amenities?: AmenityResult[];
  visibleLayers?: string[];
}

export function MapOverlays({
  amenities,
  visibleLayers,
}: MapOverlaysProps) {
  void visibleLayers;
  void amenities;
  return null;
}
