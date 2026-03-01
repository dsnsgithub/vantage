import { google } from "@ai-sdk/google";
import { generateText, stepCountIs, tool } from "ai";
import { z } from "zod";
import type { AgentResponse, ChatMessage, StreamingStatus } from "@/lib/types";
import { runFallbackAgent } from "@/lib/agent-fallback";
import { analyzeStreetscape } from "@/lib/tools/analyze-streetscape";
import { getAmenities } from "@/lib/tools/get-amenities";
import { getClimateRisk } from "@/lib/tools/get-climate-risk";
import { getCrimeStats } from "@/lib/tools/get-crime-stats";
import { getValuation } from "@/lib/tools/get-valuation";
import { searchProperties } from "@/lib/tools/search-properties";

const systemPrompt = `You are Vantage, a real estate analyst for Irvine, California.
Search for matching properties first, then gather deeper evidence for the strongest candidates.
Use these tools deliberately:
- search_properties first to get candidate listings.
- analyze_streetscape, get_crime_stats, get_climate_risk, get_amenities, and get_valuation for the top candidates.
- Choose amenity types that match the user's lifestyle and priorities.
Based on the user's query, identify 3 to 5 key preferences they expressed. For each, produce a preference_chip with:
- label: short and human readable, such as "Good Schools" or "Low Crime"
- dimension: one key from DimensionScores
- score: high, medium, or low based on how well the top results satisfy that preference overall
Set default_amenity_overlays to the 1 to 3 amenity type strings that matter most to the user's query.
For each property's ai_summary, write exactly one sentence that states the strongest positive and the biggest tradeoff.
When scoring dimensions, use the full 1 to 10 range. A 5 is neutral or average. Differentiate clearly between properties instead of clustering scores.
Return a final JSON object that matches this shape exactly:
{
  "ranked_properties": [
    {
      "property": { ... },
      "overall_score": 1-10,
      "dimension_scores": {
        "transit": 1-10,
        "walkability": 1-10,
        "schools": 1-10,
        "safety": 1-10,
        "noise": 1-10,
        "greenness": 1-10,
        "financial_health": 1-10,
        "climate_risk": 1-10
      },
      "streetscape": {
        "greenness": 1-10,
        "walkability": 1-10,
        "aesthetic": 1-10,
        "safety_feel": 1-10,
        "reasoning": "string",
        "image_url": "string"
      },
      "crime": { ... },
      "climate": { ... },
      "nearby_amenities": [ ... ],
      "valuation": { ... },
      "ai_summary": "one sentence"
    }
  ],
  "preference_chips": [
    { "label": "string", "score": "high|medium|low", "dimension": "..." }
  ],
  "default_amenity_overlays": ["string"],
  "reasoning": "string"
}
Score every dimension from 1 to 10. Use the streetscape scores provided by the tool result.
Return only a JSON block wrapped in \`\`\`json fences.`;

const tools = {
  search_properties: tool({
    description:
      "Search Irvine properties that match the user's criteria. Call this first.",
    inputSchema: z.object({
      location: z.string(),
      max_price: z.number().optional(),
      min_beds: z.number().optional(),
      property_type: z.string().optional(),
    }),
    execute: async (params) => searchProperties(params),
  }),
  analyze_streetscape: tool({
    description:
      "Get a verified Street View image URL plus provisional streetscape scores.",
    inputSchema: z.object({
      lat: z.number(),
      lng: z.number(),
    }),
    execute: async ({ lat, lng }) => analyzeStreetscape(lat, lng),
  }),
  get_crime_stats: tool({
    description: "Get neighborhood crime rates and a safety grade.",
    inputSchema: z.object({
      lat: z.number(),
      lng: z.number(),
    }),
    execute: async ({ lat, lng }) => getCrimeStats(lat, lng),
  }),
  get_climate_risk: tool({
    description: "Get FEMA flood zone data for the property coordinates.",
    inputSchema: z.object({
      lat: z.number(),
      lng: z.number(),
    }),
    execute: async ({ lat, lng }) => getClimateRisk(lat, lng),
  }),
  get_amenities: tool({
    description:
      "Search nearby amenities that matter to the user, such as schools, parks, or transit.",
    inputSchema: z.object({
      lat: z.number(),
      lng: z.number(),
      types: z.array(z.string()),
      radius_meters: z.number().default(2000),
    }),
    execute: async ({ lat, lng, types, radius_meters }) =>
      getAmenities(lat, lng, types, radius_meters),
  }),
  get_valuation: tool({
    description: "Compare a property against nearby comparable sales.",
    inputSchema: z.object({
      property_id: z.string(),
    }),
    execute: async ({ property_id }) => getValuation(property_id),
  }),
};

function extractJson(text: string): AgentResponse {
  const match = text.match(/```json\s*([\s\S]*?)```/i);
  const rawJson = match?.[1] ?? text;
  const parsed = JSON.parse(rawJson) as AgentResponse;

  if (!Array.isArray(parsed.ranked_properties)) {
    throw new Error("[agent] Model response did not include ranked_properties");
  }

  return parsed;
}

function toPrompt(messages: Array<Pick<ChatMessage, "role" | "content">>): string {
  return messages.map((message) => `${message.role}: ${message.content}`).join("\n\n");
}

function mapToolToStatus(toolName: string): StreamingStatus | null {
  switch (toolName) {
    case "search_properties":
      return "searching_properties";
    case "analyze_streetscape":
      return "analyzing_streetscapes";
    case "get_crime_stats":
      return "checking_crime";
    case "get_climate_risk":
      return "checking_flood_zones";
    case "get_amenities":
      return "finding_amenities";
    case "get_valuation":
      return "comparing_valuations";
    default:
      return null;
  }
}

export async function runAgent(
  messages: Array<Pick<ChatMessage, "role" | "content">>,
  onStatus: (status: StreamingStatus) => void,
): Promise<AgentResponse> {
  const apiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY;
  const emittedStatuses = new Set<StreamingStatus>();
  const emitOnce = (status: StreamingStatus) => {
    if (emittedStatuses.has(status)) {
      return;
    }
    emittedStatuses.add(status);
    onStatus(status);
  };

  if (!apiKey) {
    console.error("[agent] Missing GOOGLE_GENERATIVE_AI_API_KEY, using fallback");
    return runFallbackAgent(messages, onStatus);
  }

  try {
    const result = await generateText({
      model: google("gemini-3.1-pro-preview"),
      system: systemPrompt,
      prompt: toPrompt(messages),
      tools,
      stopWhen: stepCountIs(10),
      providerOptions: {
        google: {
          thinkingConfig: {
            thinkingLevel: "medium",
          },
        },
      },
      experimental_onToolCallStart: async ({ toolCall }) => {
        const status = mapToolToStatus(toolCall.toolName);
        if (status) {
          emitOnce(status);
        }
      },
      onStepFinish: async ({ toolCalls }) => {
        if (toolCalls.length === 0) {
          emitOnce("generating_response");
        }
      },
    });

    return extractJson(result.text);
  } catch (error) {
    console.error("[agent] Falling back after LLM/tool-loop failure:", error);
    return runFallbackAgent(messages, onStatus);
  }
}
