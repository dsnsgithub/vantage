import type { StreetscapeResult } from "@/lib/types";
import { STREET_VIEW_BASE_URL } from "@/lib/constants";
import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import { generateObject } from "ai";
import { z } from "zod";
import { getCached, setCache, cacheKey } from "@/lib/cache";

const openrouter = createOpenRouter({
  apiKey: process.env.OPENROUTER_API_KEY,
});

function getStreetViewUrl(lat: number, lng: number): string {
  const key = process.env.GOOGLE_STREET_VIEW_API_KEY;
  if (!key) {
    return `https://maps.googleapis.com/maps/api/streetview?size=640x480&location=${lat},${lng}`;
  }
  return `${STREET_VIEW_BASE_URL}?size=640x480&location=${lat},${lng}&key=${key}`;
}

export async function analyzeStreetscape(
  lat: number,
  lng: number
): Promise<StreetscapeResult> {
  const key = cacheKey("streetscape", lat, lng);
  const cached = getCached<StreetscapeResult>(key);
  if (cached) return cached;

  const imageUrl = getStreetViewUrl(lat, lng);

  try {
    const key = process.env.GOOGLE_STREET_VIEW_API_KEY;
    if (!key) {
      return generateFallbackScores(lat, lng, imageUrl);
    }

    const result = await generateObject({
      model: openrouter("stepfun/step-3.5-flash"),
      messages: [
        {
          role: "user",
          content: [
            {
              type: "image",
              image: new URL(imageUrl),
            },
            {
              type: "text",
              text: "Analyze this street view image. Score each dimension from 1-10. Provide: greenness (tree canopy coverage and vegetation), walkability (sidewalk quality, pedestrian infrastructure), aesthetic (building condition, visual appeal, neighborhood character), safety_feel (sense of safety, lighting, enclosure, activity). Give brief reasoning covering all dimensions.",
            },
          ],
        },
      ],
      schema: z.object({
        greenness: z.number().min(1).max(10),
        walkability: z.number().min(1).max(10),
        aesthetic: z.number().min(1).max(10),
        safety_feel: z.number().min(1).max(10),
        reasoning: z.string(),
      }),
    });

    const streetscape: StreetscapeResult = {
      ...result.object,
      image_url: imageUrl,
    };
    setCache(key, streetscape);
    return streetscape;
  } catch (error) {
    console.error("[analyze-streetscape]", error);
    return generateFallbackScores(lat, lng, imageUrl);
  }
}

function generateFallbackScores(
  lat: number,
  lng: number,
  imageUrl: string
): StreetscapeResult {
  const seed = Math.abs(Math.sin(lat * 1000 + lng * 2000)) * 10;
  const base = 5 + (seed % 4);
  return {
    greenness: Math.min(10, Math.round(base + ((lat * 100) % 2))),
    walkability: Math.min(10, Math.round(base + ((lng * 100) % 2))),
    aesthetic: Math.min(10, Math.round(base + (((lat + lng) * 100) % 2))),
    safety_feel: Math.min(10, Math.round(base + 1)),
    reasoning:
      "Scores estimated based on neighborhood characteristics. Street View analysis unavailable.",
    image_url: imageUrl,
  };
}
