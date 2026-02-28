import type {
  AgentResponse,
  ChatMessage,
  ClimateRiskResult,
  CrimeStatsResult,
  DimensionScores,
  PreferenceChip,
  Property,
  ScoredProperty,
  StreamingStatus,
  StreetscapeResult,
  ValuationResult,
} from "@/lib/types";
import { analyzeStreetscape } from "@/lib/tools/analyze-streetscape";
import { getAmenities } from "@/lib/tools/get-amenities";
import { getClimateRisk } from "@/lib/tools/get-climate-risk";
import { getCrimeStats } from "@/lib/tools/get-crime-stats";
import { getValuation } from "@/lib/tools/get-valuation";
import { searchProperties } from "@/lib/tools/search-properties";

interface SearchIntent {
  location: string;
  maxPrice?: number;
  minBeds?: number;
  propertyType?: string;
  amenityTypes: string[];
  chips: Array<{ label: string; dimension: keyof DimensionScores }>;
}

function clampScore(value: number): number {
  return Math.max(1, Math.min(10, Number(value.toFixed(1))));
}

function parsePrice(prompt: string): number | undefined {
  const match = prompt.match(
    /(?:under|max(?:imum)?|budget(?: of)?|below)\s*\$?\s*(\d+(?:\.\d+)?)\s*([km])?/i,
  );

  if (!match) {
    return undefined;
  }

  const value = Number(match[1]);
  const suffix = match[2]?.toLowerCase();
  if (suffix === "m") {
    return Math.round(value * 1_000_000);
  }
  if (suffix === "k") {
    return Math.round(value * 1_000);
  }
  return Math.round(value);
}

function parseBeds(prompt: string): number | undefined {
  const match = prompt.match(/(\d+)\s*\+?\s*(?:bed|beds|br)\b/i);
  return match ? Number(match[1]) : undefined;
}

function inferLocation(prompt: string): string {
  const neighborhoods = [
    "woodbridge",
    "turtle rock",
    "university park",
    "northwood",
    "westpark",
    "oak creek",
    "portola",
    "great park",
    "irvine",
  ];

  const match = neighborhoods.find((name) => prompt.includes(name));
  return match ?? "Irvine";
}

function inferAmenityTypes(prompt: string): string[] {
  const types = new Set<string>();

  if (/(school|schools|family|families|kids|kid|children)/i.test(prompt)) {
    types.add("school");
    types.add("library");
    types.add("playground");
  }
  if (/(bike|cycling|cyclist)/i.test(prompt)) {
    types.add("bicycle_rental");
    types.add("bicycle_shop");
  }
  if (/(walk|walkable)/i.test(prompt)) {
    types.add("park");
    types.add("supermarket");
  }
  if (/(transit|bus|commute)/i.test(prompt)) {
    types.add("bus_stop");
  }
  if (/(food|restaurant|cafe|coffee|foodie)/i.test(prompt)) {
    types.add("restaurant");
    types.add("cafe");
  }
  if (/(quiet|green|trees|park|nature)/i.test(prompt)) {
    types.add("park");
  }
  if (types.size === 0) {
    types.add("school");
    types.add("bus_stop");
    types.add("supermarket");
    types.add("park");
  }

  return Array.from(types).slice(0, 4);
}

function inferPropertyType(prompt: string): string | undefined {
  if (prompt.includes("condo")) {
    return "condo";
  }
  if (prompt.includes("townhouse")) {
    return "townhouse";
  }
  if (prompt.includes("single family") || prompt.includes("single-family")) {
    return "single_family";
  }
  return undefined;
}

function inferPreferenceChips(prompt: string): SearchIntent["chips"] {
  const chips: SearchIntent["chips"] = [];

  if (/(safe|crime|low crime)/i.test(prompt)) {
    chips.push({ label: "Low Crime", dimension: "safety" });
  }
  if (/(school|family|kids)/i.test(prompt)) {
    chips.push({ label: "Good Schools", dimension: "schools" });
  }
  if (/(quiet|calm|peaceful)/i.test(prompt)) {
    chips.push({ label: "Quiet Streets", dimension: "noise" });
  }
  if (/(walk|walkable)/i.test(prompt)) {
    chips.push({ label: "Walkability", dimension: "walkability" });
  }
  if (/(transit|bus|commute)/i.test(prompt)) {
    chips.push({ label: "Transit Access", dimension: "transit" });
  }
  if (/(investment|value|budget|under \$?[\d,]+)/i.test(prompt)) {
    chips.push({ label: "Value Fit", dimension: "financial_health" });
  }
  if (chips.length === 0) {
    chips.push({ label: "Balanced Fit", dimension: "walkability" });
    chips.push({ label: "Neighborhood Safety", dimension: "safety" });
  }

  return chips.slice(0, 4);
}

function buildIntent(messages: Array<Pick<ChatMessage, "role" | "content">>): SearchIntent {
  const combinedPrompt = messages
    .filter((message) => message.role === "user")
    .map((message) => message.content)
    .join(" ");

  return {
    location: inferLocation(combinedPrompt.toLowerCase()),
    maxPrice: parsePrice(combinedPrompt),
    minBeds: parseBeds(combinedPrompt),
    propertyType: inferPropertyType(combinedPrompt.toLowerCase()),
    amenityTypes: inferAmenityTypes(combinedPrompt),
    chips: inferPreferenceChips(combinedPrompt),
  };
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
  const map: Record<ClimateRiskResult["risk_level"], number> = {
    minimal: 9,
    moderate: 6,
    high: 3,
  };
  return map[climate.risk_level];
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

function getDimensionScores(
  streetscape: StreetscapeResult,
  crime: CrimeStatsResult,
  climate: ClimateRiskResult,
  amenitiesCount: Record<string, number>,
  valuation: ValuationResult,
): DimensionScores {
  const count = (type: string) => amenitiesCount[type] ?? 0;
  const transit = clampScore(4 + count("bus_stop") * 1.8 + streetscape.walkability * 0.2);
  const schools = clampScore(
    4 +
      (count("school") + count("library") + count("playground")) * 1.3,
  );
  const walkability = clampScore(
    streetscape.walkability * 0.75 +
      Math.min(
        3,
        Object.values(amenitiesCount).reduce((sum, value) => sum + value, 0) * 0.2,
      ),
  );
  const safety = scoreSafety(streetscape, crime);
  const noise = clampScore(
    7 +
      streetscape.greenness * 0.2 -
      (count("bus_stop") + count("restaurant") + count("cafe")) * 0.7,
  );
  const greenness = clampScore(
    streetscape.greenness * 0.75 +
      count("park") * 1.2 +
      count("playground") * 0.4,
  );
  const financialHealth = scoreFinancialHealth(valuation);
  const climateRisk = scoreClimate(climate);

  return {
    transit,
    walkability,
    schools,
    safety,
    noise,
    greenness,
    financial_health: financialHealth,
    climate_risk: climateRisk,
  };
}

function getOverallScore(scores: DimensionScores): number {
  const values = Object.values(scores);
  const average = values.reduce((sum, value) => sum + value, 0) / values.length;
  return clampScore(average);
}

function buildAiSummary(property: Property, scores: DimensionScores): string {
  const strongestDimension = Object.entries(scores).sort(
    (left, right) => right[1] - left[1],
  )[0];

  const label = strongestDimension?.[0]?.replaceAll("_", " ") ?? "balanced fit";
  return `${property.address} stands out for ${label} and a ${property.beds}-bed/${property.baths}-bath layout at $${property.price.toLocaleString()}.`;
}

function buildReasoning(
  prompt: string,
  properties: ScoredProperty[],
  amenityTypes: string[],
): string {
  const top = properties[0];
  if (!top) {
    return "No properties matched strongly enough to summarize.";
  }

  return `Based on "${prompt}", the strongest current match is ${top.property.address}. It balances safety, valuation, and lifestyle fit while prioritizing ${amenityTypes.join(", ")} around the home.`;
}

export async function runFallbackAgent(
  messages: Array<Pick<ChatMessage, "role" | "content">>,
  onStatus: (status: StreamingStatus) => void,
): Promise<AgentResponse> {
  const intent = buildIntent(messages);
  const prompt = messages
    .filter((message) => message.role === "user")
    .map((message) => message.content)
    .join(" ");

  onStatus("searching_properties");
  const properties = await searchProperties({
    location: intent.location,
    max_price: intent.maxPrice,
    min_beds: intent.minBeds,
    property_type: intent.propertyType,
  });
  const candidates = properties.slice(0, 5);

  onStatus("analyzing_streetscapes");
  const streetscapes = await Promise.all(
    candidates.map((property) => analyzeStreetscape(property.lat, property.lng)),
  );

  onStatus("checking_crime");
  const crimeStats = await Promise.all(
    candidates.map((property) => getCrimeStats(property.lat, property.lng)),
  );

  onStatus("checking_flood_zones");
  const climateRisks = await Promise.all(
    candidates.map((property) => getClimateRisk(property.lat, property.lng)),
  );

  onStatus("finding_amenities");
  const amenitySets = await Promise.all(
    candidates.map((property) =>
      getAmenities(property.lat, property.lng, intent.amenityTypes),
    ),
  );

  onStatus("comparing_valuations");
  const valuations = await Promise.all(
    candidates.map((property) => getValuation(property.id)),
  );

  onStatus("generating_response");
  const rankedProperties = candidates
    .map((property, index) => {
      const nearbyAmenities = amenitySets[index].slice(0, 10);
      const amenityCounts = nearbyAmenities.reduce<Record<string, number>>(
        (counts, amenity) => ({
          ...counts,
          [amenity.type]: (counts[amenity.type] ?? 0) + 1,
        }),
        {},
      );

      const dimensionScores = getDimensionScores(
        streetscapes[index],
        crimeStats[index],
        climateRisks[index],
        amenityCounts,
        valuations[index],
      );

      return {
        property,
        overall_score: getOverallScore(dimensionScores),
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

  const preferenceChips = intent.chips.map((chip) => {
    const average =
      rankedProperties.reduce(
        (sum, property) => sum + property.dimension_scores[chip.dimension],
        0,
      ) / Math.max(rankedProperties.length, 1);

    const score: PreferenceChip["score"] =
      average >= 7.5 ? "high" : average >= 5.5 ? "medium" : "low";

    return {
      label: chip.label,
      dimension: chip.dimension,
      score,
    };
  });

  return {
    ranked_properties: rankedProperties,
    preference_chips: preferenceChips,
    default_amenity_overlays: intent.amenityTypes.slice(0, 3),
    reasoning: buildReasoning(prompt, rankedProperties, intent.amenityTypes),
  };
}
