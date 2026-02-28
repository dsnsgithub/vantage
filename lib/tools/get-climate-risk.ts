import type { ClimateRiskResult } from "@/lib/types";
import { FEMA_NFHL_URL } from "@/lib/constants";
import { getCached, setCache, cacheKey } from "@/lib/cache";

interface FemaFeature {
  attributes?: {
    FLD_ZONE?: string;
    ZONE_SUBTY?: string;
    SFHA_TF?: string;
  };
}

interface FemaResponse {
  features?: FemaFeature[];
}

function classifyRisk(
  zone: string
): Pick<ClimateRiskResult, "risk_level" | "description"> {
  const highRiskZones = ["A", "AE", "AH", "AO", "AR", "V", "VE"];
  const moderateRiskZones = ["B", "X500", "0.2 PCT ANNUAL CHANCE FLOOD HAZARD"];

  if (highRiskZones.includes(zone)) {
    return {
      risk_level: "high",
      description: `Flood Zone ${zone} — within the 100-year floodplain. Flood insurance is required for federally-backed mortgages.`,
    };
  }

  if (
    moderateRiskZones.includes(zone) ||
    zone.includes("0.2 PCT") ||
    zone === "SHADED X"
  ) {
    return {
      risk_level: "moderate",
      description: `Flood Zone ${zone} — moderate flood risk area (500-year floodplain). Flood insurance is recommended but not required.`,
    };
  }

  return {
    risk_level: "minimal",
    description: `Flood Zone ${zone} — minimal flood hazard area. Outside the 500-year floodplain.`,
  };
}

export async function getClimateRisk(
  lat: number,
  lng: number
): Promise<ClimateRiskResult> {
  const key = cacheKey("climate", lat, lng);
  const cached = getCached<ClimateRiskResult>(key);
  if (cached) return cached;

  try {
    const params = new URLSearchParams({
      geometry: `${lng},${lat}`,
      geometryType: "esriGeometryPoint",
      inSR: "4326",
      spatialRel: "esriSpatialRelIntersects",
      outFields: "FLD_ZONE,ZONE_SUBTY,SFHA_TF",
      returnGeometry: "false",
      f: "json",
    });

    const response = await fetch(`${FEMA_NFHL_URL}?${params}`, {
      signal: AbortSignal.timeout(5000),
    });

    if (!response.ok) {
      throw new Error(`FEMA API returned ${response.status}`);
    }

    const data: FemaResponse = await response.json();

    if (data.features && data.features.length > 0) {
      const zone = data.features[0].attributes?.FLD_ZONE ?? "X";
      const result: ClimateRiskResult = {
        flood_zone: zone,
        ...classifyRisk(zone),
      };
      setCache(key, result);
      return result;
    }

    const fallback: ClimateRiskResult = {
      flood_zone: "X",
      risk_level: "minimal",
      description:
        "Flood Zone X — minimal flood hazard. Outside the 100-year and 500-year floodplains.",
    };
    setCache(key, fallback);
    return fallback;
  } catch (error) {
    console.error("[get-climate-risk]", error);
    return {
      flood_zone: "X (lookup failed)",
      risk_level: "minimal",
      description:
        "Unable to query FEMA flood data. Irvine is generally low flood risk. Verify with local records.",
    };
  }
}
