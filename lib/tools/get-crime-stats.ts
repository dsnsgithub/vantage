import booleanPointInPolygon from "@turf/boolean-point-in-polygon";
import { point, polygon } from "@turf/helpers";
import crimeZones from "@/data/crime-stats.json";
import type { CrimeStatsResult, CrimeZone } from "@/lib/types";

const allCrimeZones = crimeZones as CrimeZone[];

function getSafetyGrade(totalCrimeRate: number): CrimeStatsResult["safety_grade"] {
  if (totalCrimeRate < 600) {
    return "A";
  }
  if (totalCrimeRate < 1200) {
    return "B";
  }
  if (totalCrimeRate < 2000) {
    return "C";
  }
  if (totalCrimeRate < 3000) {
    return "D";
  }
  return "F";
}

function toGeoJsonRing(zone: CrimeZone): [number, number][] {
  return zone.zone_polygon.map(([zoneLat, zoneLng]) => [zoneLng, zoneLat]);
}

function getZoneCentroid(zone: CrimeZone): { lat: number; lng: number } {
  const uniquePoints = zone.zone_polygon.slice(0, -1);
  const totals = uniquePoints.reduce(
    (accumulator, [zoneLat, zoneLng]) => ({
      lat: accumulator.lat + zoneLat,
      lng: accumulator.lng + zoneLng,
    }),
    { lat: 0, lng: 0 },
  );

  return {
    lat: totals.lat / uniquePoints.length,
    lng: totals.lng / uniquePoints.length,
  };
}

function getDistanceSquared(
  lat: number,
  lng: number,
  zone: CrimeZone,
): number {
  const centroid = getZoneCentroid(zone);
  return (centroid.lat - lat) ** 2 + (centroid.lng - lng) ** 2;
}

function toCrimeStatsResult(zone: CrimeZone): CrimeStatsResult {
  const combinedRate =
    zone.violent_crime_rate_per_100k + zone.property_crime_rate_per_100k;

  return {
    neighborhood: zone.zone_name,
    violent_crime_rate: zone.violent_crime_rate_per_100k,
    property_crime_rate: zone.property_crime_rate_per_100k,
    total_incidents: zone.total_incidents_2024,
    vs_city_avg: zone.comparison_to_city_avg,
    vs_national_avg: zone.comparison_to_national_avg,
    safety_grade: getSafetyGrade(combinedRate),
  };
}

export async function getCrimeStats(
  lat: number,
  lng: number,
): Promise<CrimeStatsResult> {
  const targetPoint = point([lng, lat]);

  const containingZone = allCrimeZones.find((zone) =>
    booleanPointInPolygon(targetPoint, polygon([toGeoJsonRing(zone)])),
  );

  if (containingZone) {
    return toCrimeStatsResult(containingZone);
  }

  const nearestZone = allCrimeZones.reduce((closest, zone) => {
    if (closest == null) {
      return zone;
    }

    return getDistanceSquared(lat, lng, zone) <
      getDistanceSquared(lat, lng, closest)
      ? zone
      : closest;
  }, allCrimeZones[0]);

  return toCrimeStatsResult(nearestZone);
}
