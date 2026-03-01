import type { AgentResponse, ChatMessage, DimensionScores } from "@/lib/types";

export interface SearchIntent {
  location: string;
  maxPrice?: number;
  minBeds?: number;
  propertyType?: string;
  amenityTypes: string[];
  chips: Array<{ label: string; dimension: keyof DimensionScores }>;
  mode: "search" | "refine" | "compare" | "explain";
  comparisonIndexes: number[];
  explanationIndex?: number;
  rankingWeights: Partial<Record<keyof DimensionScores, number>>;
  requiresFreshSearch: boolean;
}

const NEIGHBORHOODS = [
  "woodbridge",
  "turtle rock",
  "university park",
  "northwood",
  "westpark",
  "oak creek",
  "portola",
  "great park",
  "uci",
  "irvine",
] as const;

export function clampScore(value: number): number {
  return Math.max(1, Math.min(10, Number(value.toFixed(1))));
}

function parsePropertyReferences(prompt: string): number[] {
  return Array.from(prompt.matchAll(/#(\d+)/g), (match) => Number(match[1])).filter(
    (value, index, values) => value > 0 && values.indexOf(value) === index,
  );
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
  const match = NEIGHBORHOODS.find((name) => prompt.includes(name));
  return match === "uci" ? "Irvine" : (match ?? "Irvine");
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
  if (/(walk|walkable|errands)/i.test(prompt)) {
    types.add("park");
    types.add("supermarket");
  }
  if (/(transit|bus|commute|uci|campus)/i.test(prompt)) {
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
  if (/(transit|bus|commute|uci|campus)/i.test(prompt)) {
    chips.push({ label: "Transit Access", dimension: "transit" });
  }
  if (/(investment|value|budget|under \$?[\d,]+)/i.test(prompt)) {
    chips.push({ label: "Value Fit", dimension: "financial_health" });
  }
  if (/(green|trees|nature|park)/i.test(prompt)) {
    chips.push({ label: "Greener Streets", dimension: "greenness" });
  }
  if (chips.length === 0) {
    chips.push({ label: "Balanced Fit", dimension: "walkability" });
    chips.push({ label: "Neighborhood Safety", dimension: "safety" });
  }

  return chips.slice(0, 4);
}

function inferMode(
  latestPrompt: string,
  previousResponse?: AgentResponse | null,
): SearchIntent["mode"] {
  if (!previousResponse || previousResponse.ranked_properties.length === 0) {
    return "search";
  }
  if (/\bcompare\b|\bcomparison\b|side by side/i.test(latestPrompt)) {
    return "compare";
  }
  if (/\bwhy\b|\bexplain\b|rated low|score low/i.test(latestPrompt)) {
    return "explain";
  }
  return "refine";
}

function getRankingWeights(
  prompt: string,
): Partial<Record<keyof DimensionScores, number>> {
  const weights: Partial<Record<keyof DimensionScores, number>> = {};

  if (/(quiet|quieter|calm|peaceful|less noisy)/i.test(prompt)) {
    weights.noise = 2.6;
  }
  if (/(safe|safety|crime)/i.test(prompt)) {
    weights.safety = 2.5;
  }
  if (/(school|schools|kids|family)/i.test(prompt)) {
    weights.schools = 2.4;
  }
  if (/(walk|walkable|errands)/i.test(prompt)) {
    weights.walkability = 2.2;
  }
  if (/(transit|bus|commute|uci|campus|closer to)/i.test(prompt)) {
    weights.transit = 2.2;
  }
  if (/(green|trees|nature|park)/i.test(prompt)) {
    weights.greenness = 2.1;
  }
  if (/(value|budget|afford|investment|price|under \$?[\d,]+)/i.test(prompt)) {
    weights.financial_health = 2.2;
  }
  if (/(flood|climate|risk)/i.test(prompt)) {
    weights.climate_risk = 2.3;
  }

  return weights;
}

function requiresFreshSearch(prompt: string): boolean {
  return (
    parsePrice(prompt) !== undefined ||
    parseBeds(prompt) !== undefined ||
    inferPropertyType(prompt.toLowerCase()) !== undefined ||
    /(woodbridge|turtle rock|university park|northwood|westpark|oak creek|portola|great park|irvine|uci)/i.test(
      prompt,
    ) ||
    /(closer to|near|around|within)/i.test(prompt)
  );
}

export function buildIntent(
  messages: Array<Pick<ChatMessage, "role" | "content">>,
  previousResponse?: AgentResponse | null,
): SearchIntent {
  const userMessages = messages
    .filter((message) => message.role === "user")
    .map((message) => message.content);
  const combinedPrompt = userMessages.join(" ");
  const latestPrompt = userMessages.at(-1) ?? combinedPrompt;
  const mode = inferMode(latestPrompt, previousResponse);
  const references = parsePropertyReferences(latestPrompt);

  return {
    location: inferLocation(combinedPrompt.toLowerCase()),
    maxPrice: parsePrice(combinedPrompt),
    minBeds: parseBeds(combinedPrompt),
    propertyType: inferPropertyType(combinedPrompt.toLowerCase()),
    amenityTypes: inferAmenityTypes(combinedPrompt),
    chips: inferPreferenceChips(combinedPrompt),
    mode,
    comparisonIndexes:
      mode === "compare" ? (references.length >= 2 ? references.slice(0, 2) : [1, 2]) : [],
    explanationIndex: mode === "explain" ? references[0] ?? 1 : undefined,
    rankingWeights: getRankingWeights(latestPrompt),
    requiresFreshSearch:
      mode === "search" || (mode === "refine" && requiresFreshSearch(latestPrompt)),
  };
}
