import {
  DEFAULT_AMENITY_RADIUS_METERS,
} from "@/lib/constants";
import { cacheGet, cacheKey, cacheSet, roundCoordinate } from "@/lib/cache";
import type { AmenityResult } from "@/lib/types";

const AMENITIES_CACHE_TTL_MS = 15 * 60 * 1000;

const OVERPASS_API_URLS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
] as const;

interface OverpassElement {
  id: number;
  lat: number;
  lon: number;
  tags?: {
    name?: string;
    amenity?: string;
    leisure?: string;
    highway?: string;
    shop?: string;
  };
}

interface OverpassResponse {
  elements?: OverpassElement[];
}

const overpassTagMap: Record<string, string> = {
  school: "[amenity=school]",
  library: "[amenity=library]",
  park: "[leisure=park]",
  playground: "[leisure=playground]",
  bus_stop: "[highway=bus_stop]",
  supermarket: "[shop=supermarket]",
  restaurant: "[amenity=restaurant]",
  cafe: "[amenity=cafe]",
  hospital: "[amenity=hospital]",
  kindergarten: "[amenity=kindergarten]",
  childcare: "[amenity=childcare]",
  bicycle_rental: "[amenity=bicycle_rental]",
  bicycle_shop: "[shop=bicycle]",
  fitness_centre: "[leisure=fitness_centre]",
  sports_centre: "[leisure=sports_centre]",
  marketplace: "[amenity=marketplace]",
  fast_food: "[amenity=fast_food]",
};

function toRadians(value: number): number {
  return (value * Math.PI) / 180;
}

function getDistanceMeters(
  originLat: number,
  originLng: number,
  destinationLat: number,
  destinationLng: number,
): number {
  const earthRadiusMeters = 6371000;
  const deltaLat = toRadians(destinationLat - originLat);
  const deltaLng = toRadians(destinationLng - originLng);

  const a =
    Math.sin(deltaLat / 2) ** 2 +
    Math.cos(toRadians(originLat)) *
      Math.cos(toRadians(destinationLat)) *
      Math.sin(deltaLng / 2) ** 2;

  return 2 * earthRadiusMeters * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function getOverpassFilter(type: string): string {
  return overpassTagMap[type] ?? `[amenity=${type}]`;
}

function inferAmenityType(element: OverpassElement, requestedTypes: string[]): string {
  const tagValues = [
    element.tags?.amenity,
    element.tags?.leisure,
    element.tags?.highway,
    element.tags?.shop,
  ].filter((value): value is string => Boolean(value));

  const directMatch = requestedTypes.find((type) => tagValues.includes(type));
  if (directMatch) {
    return directMatch;
  }

  if (element.tags?.shop === "bicycle" && requestedTypes.includes("bicycle_shop")) {
    return "bicycle_shop";
  }

  return requestedTypes[0] ?? "amenity";
}

export async function getAmenities(
  lat: number,
  lng: number,
  types: string[],
  radiusMeters: number = DEFAULT_AMENITY_RADIUS_METERS,
): Promise<AmenityResult[]> {
  const normalizedTypes =
    types.length > 0
      ? Array.from(new Set(types.map((type) => type.trim()).filter(Boolean)))
      : ["school", "bus_stop", "supermarket", "park"];
  const key = cacheKey(
    "amenities",
    roundCoordinate(lat),
    roundCoordinate(lng),
    [...normalizedTypes].sort().join("+"),
    radiusMeters,
  );
  const cached = cacheGet<AmenityResult[]>(key);
  if (cached) {
    console.log(`[get-amenities] cache hit ${key}`);
    return cached;
  }

  const query = `[out:json][timeout:5];
(
${normalizedTypes
  .map(
    (type) =>
      `  node(around:${radiusMeters},${lat},${lng})${getOverpassFilter(type)};`,
  )
  .join("\n")}
);
out body;`;

  try {
    for (const [index, url] of OVERPASS_API_URLS.entries()) {
      const controller = new AbortController();
      const timeoutId = setTimeout(
        () => controller.abort(),
        index === 0 ? 7000 : 9000,
      );

      try {
        const response = await fetch(url, {
          method: "POST",
          headers: {
            "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
          },
          body: new URLSearchParams({ data: query }).toString(),
          signal: controller.signal,
        });

        clearTimeout(timeoutId);

        if (!response.ok) {
          console.error(
            `[get-amenities] Overpass returned ${response.status} from ${url}`,
          );
          continue;
        }

        const data = (await response.json()) as OverpassResponse;
        const result = (data.elements ?? [])
          .map((element) => ({
            type: inferAmenityType(element, normalizedTypes),
            name: element.tags?.name ?? "Unnamed",
            lat: element.lat,
            lng: element.lon,
            distance_meters: Math.round(
              getDistanceMeters(lat, lng, element.lat, element.lon),
            ),
          }))
          .sort((left, right) => left.distance_meters - right.distance_meters)
          .slice(0, 30);

        cacheSet(key, result, AMENITIES_CACHE_TTL_MS);
        return result;
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "Unknown Overpass error";
        const prefix =
          error instanceof Error && error.name === "AbortError"
            ? "[get-amenities] Overpass timed out"
            : "[get-amenities] Overpass request failed";
        console.error(`${prefix} for ${lat},${lng} via ${url}: ${message}`);
      } finally {
        clearTimeout(timeoutId);
      }
    }

    return [];
  } catch (error) {
    console.error(
      `[get-amenities] Error for ${lat},${lng}:`,
      error instanceof Error ? error.message : error,
    );
    return [];
  }
}
