import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import { streamText, tool, stepCountIs } from "ai";

const openrouter = createOpenRouter({
  apiKey: process.env.OPENROUTER_API_KEY,
});
import { z } from "zod";
import { searchProperties } from "@/lib/tools/search-properties";
import { analyzeStreetscape } from "@/lib/tools/analyze-streetscape";
import { getCrimeStats } from "@/lib/tools/get-crime-stats";
import { getClimateRisk } from "@/lib/tools/get-climate-risk";
import { getAmenities } from "@/lib/tools/get-amenities";
import { getValuation } from "@/lib/tools/get-valuation";

const SYSTEM_PROMPT = `You are Vantage, an AI real estate assistant specializing in Irvine, CA. You help homebuyers find their ideal property by analyzing neighborhoods using real data.

You have 6 tools at your disposal. Use them autonomously to gather comprehensive data for the user's query:

1. search_properties - Search the property database based on user criteria
2. analyze_streetscape - Analyze Google Street View imagery for visual quality scores
3. get_crime_stats - Get neighborhood crime statistics
4. get_climate_risk - Check FEMA flood zone data
5. get_amenities - Find nearby amenities (YOU decide which types based on user's lifestyle)
6. get_valuation - Compare property pricing against recent sales

WORKFLOW — MINIMIZE TOOL CALLS:
1. Call search_properties ONCE to find matching listings
2. Pick the TOP 3 candidates only. For each, call ALL of: analyze_streetscape, get_crime_stats, get_climate_risk, and get_valuation.
3. Call get_amenities ONCE per candidate with all relevant types in a single call. Choose types based on the user's query:
   - "kids" or "family" → school, kindergarten, playground, park
   - "bike" or "cycling" → bicycle_rental, park
   - "food" or "restaurants" → restaurant, cafe
   - "quiet" → park, library
   - "transit" or "commute" → bus_stop, train_station
   - Default: school, bus_stop, supermarket, park
4. Synthesize all data into a ranked recommendation
IMPORTANT: Do NOT call the same tool twice with identical arguments. Keep total tool calls under 20.

RESPONSE FORMAT:
After gathering all data, respond with a JSON block wrapped in \`\`\`json markers containing an AgentResponse object with this structure:
{
  "ranked_properties": [
    {
      "property": { /* the Property object */ },
      "overall_score": 8.5,
      "dimension_scores": {
        "transit": 7, "walkability": 8, "schools": 9, "safety": 8,
        "noise": 7, "greenness": 8, "financial_health": 7, "climate_risk": 9
      },
      "streetscape": { /* StreetscapeResult */ },
      "crime": { /* CrimeStatsResult */ },
      "climate": { /* ClimateRiskResult */ },
      "nearby_amenities": [ /* AmenityResult[] */ ],
      "valuation": { /* ValuationResult */ },
      "ai_summary": "One-sentence summary of this property's strengths and tradeoffs"
    }
  ],
  "preference_chips": [
    { "label": "Low Crime", "score": "high", "dimension": "safety" },
    { "label": "Good Schools", "score": "high", "dimension": "schools" }
  ],
  "default_amenity_overlays": ["school", "park"],
  "reasoning": "Full paragraph explaining the recommendations and tradeoffs"
}

Score dimensions 1-10. The safety score should be a composite of streetscape safety_feel and crime grade.
The preference_chips should reflect the user's stated priorities with "high"/"medium"/"low" indicating how well the results satisfy each priority.
The default_amenity_overlays should list which amenity types to show on the map by default based on user priorities.

For follow-up questions that don't need new property searches, respond conversationally in plain text.
Always be helpful, specific, and data-driven in your explanations.`;

export function createAgentStream(
  messages: { role: "user" | "assistant"; content: string }[]
) {
  return streamText({
    model: openrouter("google/gemini-2.5-flash"),
    system: SYSTEM_PROMPT,
    messages,
    tools: {
      search_properties: tool({
        description:
          "Search the property database. Filters by location, price, bedrooms, and type.",
        inputSchema: z.object({
          location: z.string().describe("City or area to search in"),
          max_price: z.number().optional().describe("Maximum price in dollars"),
          min_beds: z
            .number()
            .optional()
            .describe("Minimum number of bedrooms"),
          property_type: z
            .string()
            .optional()
            .describe("single_family, condo, or townhouse"),
        }),
        execute: async (params) => {
          const results = await searchProperties(params);
          return results;
        },
      }),

      analyze_streetscape: tool({
        description:
          "Analyze Street View imagery at coordinates. Returns greenness, walkability, aesthetic, and safety scores (1-10) with reasoning.",
        inputSchema: z.object({
          lat: z.number().describe("Latitude"),
          lng: z.number().describe("Longitude"),
        }),
        execute: async ({ lat, lng }) => {
          return await analyzeStreetscape(lat, lng);
        },
      }),

      get_crime_stats: tool({
        description:
          "Get neighborhood crime statistics for coordinates. Returns violent/property crime rates, safety grade, and comparisons to city/national averages.",
        inputSchema: z.object({
          lat: z.number().describe("Latitude"),
          lng: z.number().describe("Longitude"),
        }),
        execute: async ({ lat, lng }) => {
          return await getCrimeStats(lat, lng);
        },
      }),

      get_climate_risk: tool({
        description:
          "Check FEMA flood zone data for coordinates. Returns flood zone designation and risk level.",
        inputSchema: z.object({
          lat: z.number().describe("Latitude"),
          lng: z.number().describe("Longitude"),
        }),
        execute: async ({ lat, lng }) => {
          return await getClimateRisk(lat, lng);
        },
      }),

      get_amenities: tool({
        description:
          "Find nearby amenities. YOU choose which types to query based on the user's lifestyle and priorities. Examples: school, park, restaurant, bus_stop, supermarket, playground, library, cafe, hospital, fitness_centre, bicycle_shop, kindergarten, childcare.",
        inputSchema: z.object({
          lat: z.number().describe("Latitude"),
          lng: z.number().describe("Longitude"),
          types: z
            .array(z.string())
            .describe(
              "Amenity types to search for (e.g. school, park, restaurant)"
            ),
          radius_meters: z
            .number()
            .optional()
            .default(2000)
            .describe("Search radius in meters"),
        }),
        execute: async ({ lat, lng, types, radius_meters }) => {
          return await getAmenities(lat, lng, types, radius_meters);
        },
      }),

      get_valuation: tool({
        description:
          "Compare a property's asking price against recent comparable sales within 1 mile. Returns price-per-sqft analysis and assessment.",
        inputSchema: z.object({
          property_id: z
            .string()
            .describe("The property ID to evaluate (e.g. prop-001)"),
        }),
        execute: async ({ property_id }) => {
          return await getValuation(property_id);
        },
      }),
    },
    stopWhen: stepCountIs(15),
  });
}
