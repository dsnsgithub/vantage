"use client";

import type { ScoredProperty } from "@/lib/types";

export interface MapViewProps {
  properties?: ScoredProperty[];
  selectedPropertyId?: string | null;
  onSelectProperty?: (id: string) => void;
  defaultAmenityOverlays?: string[];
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
