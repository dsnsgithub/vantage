"use client";

import type { AmenityResult, ScoredProperty } from "@/lib/types";

export interface MapViewProps {
  properties?: ScoredProperty[];
  selectedPropertyId?: string | null;
  onSelectProperty?: (id: string) => void;
  defaultAmenityOverlays?: AmenityResult[];
}

export function MapView({
  properties,
  selectedPropertyId,
  onSelectProperty,
  defaultAmenityOverlays,
}: MapViewProps) {
  void properties;
  void selectedPropertyId;
  void onSelectProperty;
  void defaultAmenityOverlays;

  return <div data-component="MapView" className="h-full w-full" />;
}
