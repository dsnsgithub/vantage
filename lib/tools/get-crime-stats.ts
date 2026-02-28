import type { CrimeStatsResult, CrimeZone } from "@/lib/types";
import crimeData from "@/data/crime-stats.json";
import booleanPointInPolygon from "@turf/boolean-point-in-polygon";
import { point, polygon } from "@turf/helpers";
import { getCached, setCache, cacheKey as makeCacheKey } from "@/lib/cache";

const crimeZones = crimeData as CrimeZone[];

function toGeoJsonPolygon(zonePolygon: [number, number][]) {
  const coords = zonePolygon.map(([lat, lng]) => [lng, lat] as [number, number]);
  return polygon([coords]);
}

function computeSafetyGrade(
  violent: number,
  property: number
): "A" | "B" | "C" | "D" | "F" {
  const combined = violent + property / 10;
  if (combined < 70) return "A";
  if (combined < 120) return "B";
  if (combined < 200) return "C";
  if (combined < 300) return "D";
  return "F";
}

export async function getCrimeStats(
  lat: number,
  lng: number
): Promise<CrimeStatsResult> {
  const key = makeCacheKey("crime", lat, lng);
  const cached = getCached<CrimeStatsResult>(key);
  if (cached) return cached;

  const pt = point([lng, lat]);

  for (const zone of crimeZones) {
    try {
      const poly = toGeoJsonPolygon(zone.zone_polygon);
      if (booleanPointInPolygon(pt, poly)) {
        const result: CrimeStatsResult = {
          neighborhood: zone.zone_name,
          violent_crime_rate: zone.violent_crime_rate_per_100k,
          property_crime_rate: zone.property_crime_rate_per_100k,
          total_incidents: zone.total_incidents_2024,
          vs_city_avg: zone.comparison_to_city_avg,
          vs_national_avg: zone.comparison_to_national_avg,
          safety_grade: computeSafetyGrade(
            zone.violent_crime_rate_per_100k,
            zone.property_crime_rate_per_100k
          ),
        };
        setCache(key, result);
        return result;
      }
    } catch (error) {
      console.error(`[get-crime-stats] Error checking zone ${zone.zone_name}:`, error);
    }
  }

  let nearest = crimeZones[0];
  let minDist = Infinity;
  for (const zone of crimeZones) {
    const centerLat =
      zone.zone_polygon.reduce((s, p) => s + p[0], 0) / zone.zone_polygon.length;
    const centerLng =
      zone.zone_polygon.reduce((s, p) => s + p[1], 0) / zone.zone_polygon.length;
    const dist = Math.sqrt((lat - centerLat) ** 2 + (lng - centerLng) ** 2);
    if (dist < minDist) {
      minDist = dist;
      nearest = zone;
    }
  }

  const result: CrimeStatsResult = {
    neighborhood: nearest.zone_name,
    violent_crime_rate: nearest.violent_crime_rate_per_100k,
    property_crime_rate: nearest.property_crime_rate_per_100k,
    total_incidents: nearest.total_incidents_2024,
    vs_city_avg: nearest.comparison_to_city_avg,
    vs_national_avg: nearest.comparison_to_national_avg,
    safety_grade: computeSafetyGrade(
      nearest.violent_crime_rate_per_100k,
      nearest.property_crime_rate_per_100k
    ),
  };
  setCache(key, result);
  return result;
}
