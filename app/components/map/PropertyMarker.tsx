"use client";

import type { ScoredProperty } from "@/lib/types";

export interface PropertyMarkerProps {
  property: ScoredProperty;
  rank: number;
  isSelected?: boolean;
  onClick?: () => void;
}

export function PropertyMarker({
  property,
  rank,
  isSelected,
  onClick,
}: PropertyMarkerProps) {
  void property;
  void rank;
  void isSelected;
  void onClick;

  return <div data-component="PropertyMarker" />;
}
