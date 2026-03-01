import type {
  AgentResponse,
  ChatMessage,
  DimensionScores,
  PreferenceChip,
  ScoredProperty,
  StreamingStatus,
} from "@/lib/types";
import { buildIntent } from "@/lib/fallback/parse-intent";
import {
  buildAiSummary,
  buildReasoning,
  getDimensionScores,
  getOverallScore,
} from "@/lib/fallback/score-property";
import { analyzeStreetscape } from "@/lib/tools/analyze-streetscape";
import { getAmenities } from "@/lib/tools/get-amenities";
import { getClimateRisk } from "@/lib/tools/get-climate-risk";
import { getCrimeStats } from "@/lib/tools/get-crime-stats";
import { getValuation } from "@/lib/tools/get-valuation";
import { searchProperties } from "@/lib/tools/search-properties";

function getUserPrompt(messages: Array<Pick<ChatMessage, "role" | "content">>): string {
  return messages
    .filter((message) => message.role === "user")
    .map((message) => message.content)
    .join(" ");
}

function countAmenities(amenities: ScoredProperty["nearby_amenities"]): Record<string, number> {
  return amenities.reduce<Record<string, number>>((counts, amenity) => {
    counts[amenity.type] = (counts[amenity.type] ?? 0) + 1;
    return counts;
  }, {});
}

function formatDimension(dimension: keyof DimensionScores): string {
  return dimension.replaceAll("_", " ");
}

function getMostDistinctDimension(
  left: ScoredProperty,
  right: ScoredProperty,
): [keyof DimensionScores, number, number] {
  const differences = (
    Object.keys(left.dimension_scores) as Array<keyof DimensionScores>
  ).map((dimension) => ({
    dimension,
    leftValue: left.dimension_scores[dimension],
    rightValue: right.dimension_scores[dimension],
    difference: Math.abs(left.dimension_scores[dimension] - right.dimension_scores[dimension]),
  }));

  const best = differences.sort((a, b) => b.difference - a.difference)[0];
  return [best.dimension, best.leftValue, best.rightValue];
}

function describeComparison(
  previousResponse: AgentResponse,
  comparisonIndexes: number[],
): string {
  const [leftRank, rightRank] = comparisonIndexes;
  const left = previousResponse.ranked_properties[leftRank - 1];
  const right = previousResponse.ranked_properties[rightRank - 1];

  if (!left || !right) {
    return "I need two ranked properties from the previous results to make that comparison.";
  }

  const [contrastDimension, leftValue, rightValue] = getMostDistinctDimension(
    left,
    right,
  );
  const stronger = leftValue >= rightValue ? left : right;
  const weaker = leftValue >= rightValue ? right : left;
  const strongerValue = Math.max(leftValue, rightValue);
  const weakerValue = Math.min(leftValue, rightValue);

  return `${stronger.property.address} is stronger on ${formatDimension(contrastDimension)} (${strongerValue.toFixed(1)}/10 versus ${weakerValue.toFixed(1)}/10), while ${weaker.property.address} trades that back in other areas. ${left.ai_summary} ${right.ai_summary}`;
}

function explainProperty(
  previousResponse: AgentResponse,
  explanationIndex?: number,
): string {
  const property = previousResponse.ranked_properties[(explanationIndex ?? 1) - 1];

  if (!property) {
    return "I could not find that ranked property in the previous results.";
  }

  return `${property.property.address} landed at ${property.dimension_scores.safety.toFixed(1)}/10 for safety because the streetscape scored ${property.streetscape.safety_feel.toFixed(1)}/10 for perceived safety and the neighborhood carries a ${property.crime.safety_grade} crime grade. ${property.streetscape.reasoning} Crime trends are ${property.crime.vs_city_avg} versus the Irvine average and ${property.crime.vs_national_avg} versus the national baseline.`;
}

function buildPreferenceChips(
  rankedProperties: ScoredProperty[],
  chips: Array<{ label: string; dimension: keyof DimensionScores }>,
): PreferenceChip[] {
  return chips.map((chip) => {
    const average =
      rankedProperties.reduce(
        (sum, property) => sum + property.dimension_scores[chip.dimension],
        0,
      ) / Math.max(rankedProperties.length, 1);

    return {
      label: chip.label,
      dimension: chip.dimension,
      score: average >= 7.5 ? "high" : average >= 5.5 ? "medium" : "low",
    };
  });
}

export async function runFallbackAgent(
  messages: Array<Pick<ChatMessage, "role" | "content">>,
  onStatus: (status: StreamingStatus) => void,
  previousResponse?: AgentResponse | null,
): Promise<AgentResponse | string> {
  const intent = buildIntent(messages, previousResponse);
  const prompt = getUserPrompt(messages);

  if (intent.mode === "compare" && previousResponse) {
    return describeComparison(previousResponse, intent.comparisonIndexes);
  }

  if (intent.mode === "explain" && previousResponse) {
    return explainProperty(previousResponse, intent.explanationIndex);
  }

  const previousEntries = new Map(
    previousResponse?.ranked_properties.map((property) => [property.property.id, property]) ?? [],
  );

  onStatus("searching_properties");
  const candidateProperties =
    previousResponse && !intent.requiresFreshSearch
      ? previousResponse.ranked_properties.map((property) => property.property)
      : await searchProperties({
          location: intent.location,
          max_price: intent.maxPrice,
          min_beds: intent.minBeds,
          property_type: intent.propertyType,
        });
  const candidates = candidateProperties.slice(0, 5);

  const needsFreshData = intent.requiresFreshSearch || previousEntries.size === 0;

  if (needsFreshData) {
    onStatus("analyzing_streetscapes");
  }
  const streetscapes = await Promise.all(
    candidates.map((property) => {
      const previous = previousEntries.get(property.id);
      return !needsFreshData && previous
        ? Promise.resolve(previous.streetscape)
        : analyzeStreetscape(property.lat, property.lng);
    }),
  );

  if (needsFreshData) {
    onStatus("checking_crime");
  }
  const crimeStats = await Promise.all(
    candidates.map((property) => {
      const previous = previousEntries.get(property.id);
      return !needsFreshData && previous
        ? Promise.resolve(previous.crime)
        : getCrimeStats(property.lat, property.lng);
    }),
  );

  if (needsFreshData) {
    onStatus("checking_flood_zones");
  }
  const climateRisks = await Promise.all(
    candidates.map((property) => {
      const previous = previousEntries.get(property.id);
      return !needsFreshData && previous
        ? Promise.resolve(previous.climate)
        : getClimateRisk(property.lat, property.lng);
    }),
  );

  const shouldRefreshAmenities = candidates.some((property) => {
    const previous = previousEntries.get(property.id);
    return (
      needsFreshData ||
      !previous ||
      intent.amenityTypes.some(
        (type) => !previous.nearby_amenities.some((amenity) => amenity.type === type),
      )
    );
  });

  if (shouldRefreshAmenities) {
    onStatus("finding_amenities");
  }
  const amenitySets = await Promise.all(
    candidates.map((property) => {
      const previous = previousEntries.get(property.id);
      const reusePrevious =
        !needsFreshData &&
        previous &&
        intent.amenityTypes.every((type) =>
          previous.nearby_amenities.some((amenity) => amenity.type === type),
        );

      return reusePrevious
        ? Promise.resolve(previous.nearby_amenities)
        : getAmenities(property.lat, property.lng, intent.amenityTypes);
    }),
  );

  if (needsFreshData) {
    onStatus("comparing_valuations");
  }
  const valuations = await Promise.all(
    candidates.map((property) => {
      const previous = previousEntries.get(property.id);
      return !needsFreshData && previous
        ? Promise.resolve(previous.valuation)
        : getValuation(property.id);
    }),
  );

  onStatus("generating_response");
  const rankedProperties = candidates
    .map((property, index) => {
      const nearbyAmenities = amenitySets[index].slice(0, 10);
      const dimensionScores = getDimensionScores(
        streetscapes[index],
        crimeStats[index],
        climateRisks[index],
        countAmenities(nearbyAmenities),
        valuations[index],
      );

      return {
        property,
        overall_score: getOverallScore(dimensionScores, intent.rankingWeights),
        dimension_scores: dimensionScores,
        streetscape: streetscapes[index],
        crime: crimeStats[index],
        climate: climateRisks[index],
        nearby_amenities: nearbyAmenities,
        valuation: valuations[index],
        ai_summary: buildAiSummary(property, dimensionScores),
      } satisfies ScoredProperty;
    })
    .sort((left, right) => right.overall_score - left.overall_score);

  return {
    ranked_properties: rankedProperties,
    preference_chips: buildPreferenceChips(rankedProperties, intent.chips),
    default_amenity_overlays: intent.amenityTypes.slice(0, 3),
    reasoning: buildReasoning(
      prompt,
      rankedProperties,
      intent.amenityTypes,
      intent.mode === "search" ? {} : intent.rankingWeights,
    ),
  };
}
