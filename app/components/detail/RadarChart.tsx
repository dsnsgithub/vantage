"use client";

import type { DimensionScores } from "@/lib/types";

export interface RadarChartProps {
  scores: DimensionScores;
  onDimensionClick?: (dimension: string) => void;
}

export function RadarChart({ scores, onDimensionClick }: RadarChartProps) {
  void scores;
  void onDimensionClick;

  return <div data-component="RadarChart" />;
}
