import type { CrimeStatsResult } from "@/lib/types";

export async function getCrimeStats(
  lat: number,
  lng: number,
): Promise<CrimeStatsResult> {
  void lat;
  void lng;
  throw new Error("[get-crime-stats] Not implemented — Phase 2");
}
