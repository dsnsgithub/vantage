"use client";

import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart as RechartsRadarChart,
  ResponsiveContainer,
} from "recharts";
import type { DimensionScores } from "@/lib/types";
import { DIMENSION_LABELS } from "@/app/components/detail/detail-metadata";

export interface RadarChartProps {
  scores: DimensionScores;
  onDimensionClick?: (dimension: string) => void;
}

export function RadarChart({ scores, onDimensionClick }: RadarChartProps) {
  const data = Object.entries(scores).map(([dimension, score]) => ({
    dimension,
    label: DIMENSION_LABELS[dimension] ?? dimension,
    score,
  }));

  return (
    <ResponsiveContainer width="100%" height={260}>
      <RechartsRadarChart cx="50%" cy="50%" outerRadius="76%" data={data}>
        <PolarGrid stroke="rgba(119,100,71,0.15)" />
        <PolarAngleAxis
          dataKey="label"
          tick={{ fill: "var(--text-muted)", fontSize: 11 }}
          onClick={(_, index) => {
            const item = typeof index === "number" ? data[index] : undefined;
            if (item?.dimension) {
              onDimensionClick?.(item.dimension);
            }
          }}
          style={{ cursor: "pointer" }}
        />
        <PolarRadiusAxis
          angle={90}
          domain={[0, 10]}
          tick={{ fill: "var(--text-muted)", fontSize: 9 }}
          axisLine={false}
        />
        <Radar
          name="Score"
          dataKey="score"
          stroke="rgb(116,150,113)"
          fill="rgba(116,150,113,0.24)"
          strokeWidth={2}
        />
      </RechartsRadarChart>
    </ResponsiveContainer>
  );
}
