import { cacheGet, cacheKey, cacheSet, roundCoordinate } from "@/lib/cache";
import type { ClimateRiskResult } from "@/lib/types";

const CLIMATE_CACHE_TTL_MS = 60 * 60 * 1000;

const FEMA_NFHL_QUERY_URL =
  "https://hazards.fema.gov/arcgis/rest/services/public/NFHL/MapServer/28/query";

interface FemaFeature {
  attributes?: {
    FLD_ZONE?: string;
    ZONE_SUBTY?: string;
  };
}

interface FemaResponse {
  features?: FemaFeature[];
}

const fallbackClimateRisk: ClimateRiskResult = {
  flood_zone: "Unknown",
  risk_level: "minimal",
  description:
    "Flood data temporarily unavailable. Irvine generally has minimal flood risk.",
};

function mapFloodZone(zone: string): ClimateRiskResult {
  const normalized = zone.toUpperCase();

  if (["X", "B", "C"].includes(normalized)) {
    return {
      flood_zone: normalized,
      risk_level: "minimal",
      description: "Minimal flood risk. Outside the 100-year floodplain.",
    };
  }

  if (["A", "AE", "AH", "AO", "AR"].includes(normalized)) {
    return {
      flood_zone: normalized,
      risk_level: normalized === "AH" || normalized === "AO" ? "moderate" : "high",
      description: "Within the 100-year floodplain.",
    };
  }

  if (["V", "VE"].includes(normalized)) {
    return {
      flood_zone: normalized,
      risk_level: "high",
      description: "Coastal high-hazard area.",
    };
  }

  return {
    flood_zone: normalized,
    risk_level: "minimal",
    description: "Flood zone information is available, but the risk is likely limited.",
  };
}

export async function getClimateRisk(
  lat: number,
  lng: number,
): Promise<ClimateRiskResult> {
  const key = cacheKey("climate", roundCoordinate(lat), roundCoordinate(lng));
  const cached = cacheGet<ClimateRiskResult>(key);
  if (cached) {
    console.log(`[get-climate-risk] cache hit ${key}`);
    return cached;
  }

  const searchParams = new URLSearchParams({
    geometry: `${lng},${lat}`,
    geometryType: "esriGeometryPoint",
    inSR: "4326",
    spatialRel: "esriSpatialRelIntersects",
    outFields: "FLD_ZONE,ZONE_SUBTY",
    returnGeometry: "false",
    f: "json",
  });

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 5000);

  try {
    const response = await fetch(
      `${FEMA_NFHL_QUERY_URL}?${searchParams.toString()}`,
      {
        signal: controller.signal,
      },
    );

    clearTimeout(timeoutId);

    if (!response.ok) {
      console.error(`[get-climate-risk] FEMA returned ${response.status}`);
      return fallbackClimateRisk;
    }

    const data = (await response.json()) as FemaResponse;
    const floodZone = data.features?.[0]?.attributes?.FLD_ZONE;

    if (!floodZone) {
      const result: ClimateRiskResult = {
        flood_zone: "X",
        risk_level: "minimal",
        description: "Minimal flood risk. FEMA returned no active flood zone.",
      };
      cacheSet(key, result, CLIMATE_CACHE_TTL_MS);
      return result;
    }

    const result = mapFloodZone(floodZone);
    cacheSet(key, result, CLIMATE_CACHE_TTL_MS);
    return result;
  } catch (error) {
    console.error(
      `[get-climate-risk] Error for ${lat},${lng}:`,
      error instanceof Error ? error.message : error,
    );
    return fallbackClimateRisk;
  } finally {
    clearTimeout(timeoutId);
  }
}
