import { GLOW_THRESHOLDS, SCORE_COLORS } from "@/lib/constants";

export const DIMENSION_LABELS: Record<string, string> = {
  transit: "Transit",
  walkability: "Walkability",
  schools: "Schools",
  safety: "Safety",
  noise: "Noise",
  greenness: "Greenness",
  financial_health: "Financial Health",
  climate_risk: "Climate Risk",
};

export function getScoreColor(value: number): string {
  if (value >= GLOW_THRESHOLDS.great) return SCORE_COLORS.great;
  if (value >= GLOW_THRESHOLDS.decent) return SCORE_COLORS.decent;
  return SCORE_COLORS.low;
}
