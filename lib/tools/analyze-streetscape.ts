import { STREET_VIEW_BASE_URL } from "@/lib/constants";
import type { StreetscapeResult } from "@/lib/types";

const fallbackResult: StreetscapeResult = {
  greenness: 6,
  walkability: 6,
  aesthetic: 6,
  safety_feel: 6,
  reasoning:
    "Street View imagery was unavailable, so this uses a neutral placeholder estimate for Phase 2.",
  image_url: "",
};

function scoreFromCoordinate(value: number, offset: number): number {
  const normalized = Math.abs(Math.sin((value + offset) * 12.345));
  return Math.max(4, Math.min(9, Math.round(4 + normalized * 5)));
}

export async function analyzeStreetscape(
  lat: number,
  lng: number,
): Promise<StreetscapeResult> {
  const apiKey = process.env.GOOGLE_STREET_VIEW_API_KEY;

  if (!apiKey) {
    console.error("[analyze-streetscape] Missing GOOGLE_STREET_VIEW_API_KEY");
    return fallbackResult;
  }

  const imageUrl =
    `${STREET_VIEW_BASE_URL}?size=640x480&location=${lat},${lng}` +
    `&key=${apiKey}`;

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 4000);

    const response = await fetch(imageUrl, {
      method: "HEAD",
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      console.error(
        `[analyze-streetscape] Street View returned ${response.status}`,
      );
      return fallbackResult;
    }

    return {
      greenness: scoreFromCoordinate(lat, 0.14),
      walkability: scoreFromCoordinate(lng, 0.31),
      aesthetic: scoreFromCoordinate(lat + lng, 0.22),
      safety_feel: scoreFromCoordinate(lat - lng, 0.18),
      reasoning:
        "Phase 2 placeholder streetscape estimate paired with a verified Street View image URL for downstream review.",
      image_url: imageUrl,
    };
  } catch (error) {
    console.error("[analyze-streetscape] Failed to fetch Street View:", error);
    return fallbackResult;
  }
}
