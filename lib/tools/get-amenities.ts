import type { AmenityResult } from "@/lib/types";
import {
  OVERPASS_API_URL,
  DEFAULT_AMENITY_RADIUS_METERS,
} from "@/lib/constants";
import { getCached, setCache, cacheKey } from "@/lib/cache";

const TYPE_TO_OSM_TAG: Record<string, string> = {
  school: "amenity=school",
  kindergarten: "amenity=kindergarten",
  library: "amenity=library",
  university: "amenity=university",
  college: "amenity=college",
  bus_stop: "highway=bus_stop",
  train_station: "railway=station",
  subway: "railway=subway_entrance",
  supermarket: "shop=supermarket",
  grocery: "shop=grocery",
  park: "leisure=park",
  playground: "leisure=playground",
  sports_centre: "leisure=sports_centre",
  fitness_centre: "leisure=fitness_centre",
  swimming_pool: "leisure=swimming_pool",
  restaurant: "amenity=restaurant",
  cafe: "amenity=cafe",
  fast_food: "amenity=fast_food",
  marketplace: "amenity=marketplace",
  hospital: "amenity=hospital",
  clinic: "amenity=clinic",
  pharmacy: "amenity=pharmacy",
  doctors: "amenity=doctors",
  dentist: "amenity=dentist",
  childcare: "amenity=childcare",
  bicycle_rental: "amenity=bicycle_rental",
  bicycle_shop: "shop=bicycle",
  bank: "amenity=bank",
  post_office: "amenity=post_office",
  place_of_worship: "amenity=place_of_worship",
};

function buildOverpassQuery(
  lat: number,
  lng: number,
  types: string[],
  radius: number
): string {
  const tagQueries = types.map((t) => {
    const osmTag = TYPE_TO_OSM_TAG[t];
    if (osmTag) {
      const [key, val] = osmTag.split("=");
      return `node(around:${radius},${lat},${lng})[${key}=${val}];`;
    }
    return `node(around:${radius},${lat},${lng})[amenity=${t}];`;
  });

  return `[out:json][timeout:10];(${tagQueries.join("")});out body;`;
}

function haversineDistance(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

interface OverpassElement {
  lat: number;
  lon: number;
  tags?: Record<string, string>;
}

interface OverpassResponse {
  elements?: OverpassElement[];
}

export async function getAmenities(
  lat: number,
  lng: number,
  types: string[],
  radiusMeters: number = DEFAULT_AMENITY_RADIUS_METERS
): Promise<AmenityResult[]> {
  const key = cacheKey("amenities", lat, lng, ...types.slice().sort());
  const cached = getCached<AmenityResult[]>(key);
  if (cached) return cached;

  try {
    const query = buildOverpassQuery(lat, lng, types, radiusMeters);

    const response = await fetch(OVERPASS_API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: `data=${encodeURIComponent(query)}`,
      signal: AbortSignal.timeout(8000),
    });

    if (!response.ok) {
      throw new Error(`Overpass API returned ${response.status}`);
    }

    const data: OverpassResponse = await response.json();

    if (!data.elements || data.elements.length === 0) {
      return [];
    }

    const results: AmenityResult[] = data.elements.map((el) => {
      const tags = el.tags ?? {};
      const amenityType =
        tags.amenity ?? tags.leisure ?? tags.shop ?? tags.highway ?? tags.railway ?? "unknown";
      const name =
        tags.name ?? tags["name:en"] ?? `${amenityType} (unnamed)`;
      const distance = Math.round(haversineDistance(lat, lng, el.lat, el.lon));

      return {
        type: amenityType,
        name,
        lat: el.lat,
        lng: el.lon,
        distance_meters: distance,
      };
    });

    const sorted = results.sort((a, b) => a.distance_meters - b.distance_meters);
    setCache(key, sorted);
    return sorted;
  } catch (error) {
    console.error("[get-amenities]", error);
    return [];
  }
}
