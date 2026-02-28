import type { AmenityResult } from "@/lib/types";

export async function getAmenities(
  lat: number,
  lng: number,
  types: string[],
  radiusMeters: number,
): Promise<AmenityResult[]> {
  void lat;
  void lng;
  void types;
  void radiusMeters;
  throw new Error("[get-amenities] Not implemented — Phase 2");
}
