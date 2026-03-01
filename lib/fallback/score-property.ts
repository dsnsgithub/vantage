import type {
  ClimateRiskResult,
  CrimeStatsResult,
  DimensionScores,
  Property,
  ScoredProperty,
  StreetscapeResult,
  ValuationResult,
} from "@/lib/types";
import { clampScore } from "@/lib/fallback/parse-intent";

function formatDimensionLabel(dimension: keyof DimensionScores): string {
  return dimension.replaceAll("_", " ");
}

function scoreSafety(
  streetscape: StreetscapeResult,
  crime: CrimeStatsResult,
): number {
  const gradeMap: Record<CrimeStatsResult["safety_grade"], number> = {
    A: 9.5,
    B: 8,
    C: 6,
    D: 4,
    F: 2,
  };

  return clampScore((streetscape.safety_feel + gradeMap[crime.safety_grade]) / 2);
}

function scoreClimate(climate: ClimateRiskResult): number {
  const riskMap: Record<ClimateRiskResult["risk_level"], number> = {
    minimal: 9,
    moderate: 6,
    high: 3,
  };
  return riskMap[climate.risk_level];
}

function scoreFinancialHealth(valuation: ValuationResult): number {
  let score = 7;
  if (valuation.assessment.includes("below area median")) {
    score += 1.5;
  } else if (valuation.assessment.includes("above area median")) {
    score -= 1.5;
  }

  score += (60 - Math.abs(valuation.percentile - 50)) / 30;
  return clampScore(score);
}

export function getDimensionScores(
  streetscape: StreetscapeResult,
  crime: CrimeStatsResult,
  climate: ClimateRiskResult,
  amenitiesCount: Record<string, number>,
  valuation: ValuationResult,
): DimensionScores {
  const count = (type: string) => amenitiesCount[type] ?? 0;

  return {
    transit: clampScore(4 + count("bus_stop") * 1.8 + streetscape.walkability * 0.2),
    walkability: clampScore(
      streetscape.walkability * 0.75 +
        Math.min(
          3,
          Object.values(amenitiesCount).reduce((sum, value) => sum + value, 0) * 0.2,
        ),
    ),
    schools: clampScore(
      4 + (count("school") + count("library") + count("playground")) * 1.3,
    ),
    safety: scoreSafety(streetscape, crime),
    noise: clampScore(
      7 +
        streetscape.greenness * 0.2 -
        (count("bus_stop") + count("restaurant") + count("cafe")) * 0.7,
    ),
    greenness: clampScore(
      streetscape.greenness * 0.75 + count("park") * 1.2 + count("playground") * 0.4,
    ),
    financial_health: scoreFinancialHealth(valuation),
    climate_risk: scoreClimate(climate),
  };
}

export function getOverallScore(
  scores: DimensionScores,
  weights: Partial<Record<keyof DimensionScores, number>> = {},
): number {
  let weightedTotal = 0;
  let totalWeight = 0;

  for (const [dimension, value] of Object.entries(scores) as Array<
    [keyof DimensionScores, number]
  >) {
    const weight = weights[dimension] ?? 1;
    weightedTotal += value * weight;
    totalWeight += weight;
  }

  return clampScore(weightedTotal / Math.max(totalWeight, 1));
}

export function buildAiSummary(property: Property, scores: DimensionScores): string {
  const sorted = Object.entries(scores).sort((left, right) => right[1] - left[1]);
  const strongest = sorted[0]?.[0] as keyof DimensionScores | undefined;
  const weakest = sorted.at(-1)?.[0] as keyof DimensionScores | undefined;

  return `${property.address} is strongest on ${formatDimensionLabel(strongest ?? "walkability")} but trades off some ${formatDimensionLabel(weakest ?? "transit")} relative to the other options.`;
}

export function buildReasoning(
  prompt: string,
  properties: ScoredProperty[],
  amenityTypes: string[],
  weights: Partial<Record<keyof DimensionScores, number>> = {},
): string {
  const top = properties[0];
  if (!top) {
    return "No properties matched strongly enough to summarize.";
  }

  const emphasizedDimensions = Object.entries(weights)
    .filter(([, weight]) => (weight ?? 0) > 1)
    .map(([dimension]) => formatDimensionLabel(dimension as keyof DimensionScores));
  const focus =
    emphasizedDimensions.length > 0
      ? `This follow-up leans harder on ${emphasizedDimensions.join(", ")}, `
      : `Based on "${prompt}", `;

  return `${focus}${top.property.address} now ranks first because it balances the requested tradeoffs while keeping ${amenityTypes.join(", ")} close at hand.`;
}
