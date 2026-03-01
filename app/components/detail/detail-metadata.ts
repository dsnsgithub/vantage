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
  if (value >= 7.5) {
    return "rgb(111,143,108)";
  }
  if (value >= 5) {
    return "rgb(192,145,79)";
  }
  return "rgb(185,114,91)";
}
