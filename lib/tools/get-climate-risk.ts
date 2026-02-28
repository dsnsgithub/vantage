import type { ClimateRiskResult } from "@/lib/types";

export async function getClimateRisk(
  lat: number,
  lng: number,
): Promise<ClimateRiskResult> {
  void lat;
  void lng;
  throw new Error("[get-climate-risk] Not implemented — Phase 2");
}
