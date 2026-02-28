"use client";

import {
  Radar,
  RadarChart as RechartsRadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  ResponsiveContainer,
} from "recharts";
import type { DimensionScores } from "@/lib/types";

export interface RadarChartProps {
  scores: DimensionScores;
  onDimensionClick?: (dimension: string) => void;
}

const DIMENSION_LABELS: Record<keyof DimensionScores, string> = {
  transit: "Transit",
  walkability: "Walkability",
  schools: "Schools",
  safety: "Safety",
  noise: "Noise",
  greenness: "Greenness",
  financial_health: "Value",
  climate_risk: "Climate",
};

export function RadarChart({ scores, onDimensionClick }: RadarChartProps) {
  const data = Object.entries(scores).map(([key, value]) => ({
    dimension: DIMENSION_LABELS[key as keyof DimensionScores] ?? key,
    value,
    fullMark: 10,
    key,
  }));

  return (
    <div
      className="w-full"
      style={{ height: 240 }}
      onClick={(e) => {
        const target = e.target as HTMLElement;
        const text = target.textContent;
        if (text && onDimensionClick) {
          const entry = data.find((d) => d.dimension === text);
          if (entry) onDimensionClick(entry.key);
        }
      }}
    >
      <ResponsiveContainer width="100%" height="100%">
        <RechartsRadarChart cx="50%" cy="50%" outerRadius="70%" data={data}>
          <PolarGrid stroke="rgba(160, 140, 110, 0.2)" />
          <PolarAngleAxis
            dataKey="dimension"
            tick={{ fill: "#7A6E5D", fontSize: 10 }}
          />
          <PolarRadiusAxis
            angle={90}
            domain={[0, 10]}
            tick={false}
            axisLine={false}
          />
          <Radar
            name="Score"
            dataKey="value"
            stroke="rgba(156, 114, 72, 0.85)"
            fill="rgba(156, 114, 72, 0.25)"
            strokeWidth={2}
          />
        </RechartsRadarChart>
      </ResponsiveContainer>
    </div>
  );
}
