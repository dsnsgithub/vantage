import { FEMA_NFHL_URL } from "@/lib/constants";
import type { ClimateRiskResult } from "@/lib/types";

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
  description: "Flood data temporarily unavailable.",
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
    const response = await fetch(`${FEMA_NFHL_URL}?${searchParams.toString()}`, {
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      console.error(`[get-climate-risk] FEMA returned ${response.status}`);
      return fallbackClimateRisk;
    }

    const data = (await response.json()) as FemaResponse;
    const floodZone = data.features?.[0]?.attributes?.FLD_ZONE;

    if (!floodZone) {
      return {
        flood_zone: "X",
        risk_level: "minimal",
        description: "Minimal flood risk. FEMA returned no active flood zone.",
      };
    }

    return mapFloodZone(floodZone);
  } catch (error) {
    console.error("[get-climate-risk] Failed to fetch FEMA data:", error);
    return fallbackClimateRisk;
  } finally {
    clearTimeout(timeoutId);
  }
}
