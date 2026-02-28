"use client";

import type { ScoredProperty } from "@/lib/types";

export interface DetailPanelProps {
  property: ScoredProperty | null;
  onClose?: () => void;
  onToggleOverlay?: (dimension: string) => void;
}

export function DetailPanel({
  property,
  onClose,
  onToggleOverlay,
}: DetailPanelProps) {
  void property;
  void onClose;
  void onToggleOverlay;

  return <div data-component="DetailPanel" />;
}
