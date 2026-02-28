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
          <PolarGrid stroke="rgba(255,255,255,0.1)" />
          <PolarAngleAxis
            dataKey="dimension"
            tick={{ fill: "#8a8a9a", fontSize: 10 }}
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
            stroke="rgba(139, 92, 246, 0.8)"
            fill="rgba(139, 92, 246, 0.3)"
            strokeWidth={2}
          />
        </RechartsRadarChart>
      </ResponsiveContainer>
    </div>
  );
}
