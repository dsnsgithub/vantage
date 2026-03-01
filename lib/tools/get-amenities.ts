import {
  DEFAULT_AMENITY_RADIUS_METERS,
} from "@/lib/constants";
import { cacheGet, cacheKey, cacheSet, roundCoordinate } from "@/lib/cache";
import type { AmenityResult } from "@/lib/types";

const OVERPASS_API_URLS = [
  "https://overpass-api.de/api/interpreter",
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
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
    landuse?: string;
    railway?: string;
  };
}

interface OverpassResponse {
  elements?: OverpassElement[];
}

const overpassTagMap: Record<string, string> = {
  school: "[amenity=school]",
  library: "[amenity=library]",
  park: "[leisure=park]",
  garden: "[leisure=garden]",
  playground: "[leisure=playground]",
  bus_stop: "[highway=bus_stop]",
  bus_station: "[amenity=bus_station]",
  train_station: "[railway=station]",
  supermarket: "[shop=supermarket]",
  restaurant: "[amenity=restaurant]",
  cafe: "[amenity=cafe]",
  hospital: "[amenity=hospital]",
  clinic: "[amenity=clinic]",
  pharmacy: "[amenity=pharmacy]",
  kindergarten: "[amenity=kindergarten]",
  childcare: "[amenity=childcare]",
  bicycle_rental: "[amenity=bicycle_rental]",
  bicycle_shop: "[shop=bicycle]",
  fitness_centre: "[leisure=fitness_centre]",
  sports_centre: "[leisure=sports_centre]",
  marketplace: "[amenity=marketplace]",
  fast_food: "[amenity=fast_food]",
};

export interface MockAmenityTemplate {
  type: string;
  name: string;
  lat: number;
  lng: number;
}

export const IRVINE_REAL_AMENITIES: MockAmenityTemplate[] = [
  // ── Educational Institutions ──
  { type: "school", name: "Woodbridge High School", lat: 33.6754, lng: -117.7981 },
  { type: "school", name: "University High School", lat: 33.6592, lng: -117.8220 },
  { type: "school", name: "Northwood High School", lat: 33.7286, lng: -117.7906 },
  { type: "school", name: "Portola High School", lat: 33.7130, lng: -117.7380 },
  { type: "school", name: "Beacon Park School K-8", lat: 33.6859, lng: -117.7547 },
  { type: "school", name: "Meadow Park Elementary", lat: 33.6781, lng: -117.7983 },
  { type: "school", name: "South Lake Middle School", lat: 33.6742, lng: -117.7965 },
  { type: "school", name: "Turtle Rock Elementary", lat: 33.6361, lng: -117.7934 },
  { type: "school", name: "Rancho San Joaquin Middle", lat: 33.6568, lng: -117.7912 },
  { type: "school", name: "Sierra Vista Middle School", lat: 33.7260, lng: -117.7780 },

  // ── Parks & Recreation ──
  { type: "park", name: "William R. Mason Regional Park", lat: 33.6580, lng: -117.8115 },
  { type: "park", name: "Mike Ward Community Park", lat: 33.6845, lng: -117.7910 },
  { type: "park", name: "Great Park Palm Court", lat: 33.6670, lng: -117.7310 },
  { type: "park", name: "Woodbridge Community Park", lat: 33.6796, lng: -117.8095 },
  { type: "park", name: "Turtle Rock Community Park", lat: 33.6337, lng: -117.7920 },
  { type: "park", name: "Turtle Rock Nature Preserve", lat: 33.6350, lng: -117.8050 },
  { type: "park", name: "Deerfield Community Park", lat: 33.7198, lng: -117.7855 },
  { type: "sports_centre", name: "Great Park Ice & FivePoint Arena", lat: 33.6650, lng: -117.7610 },
  { type: "sports_centre", name: "Woollett Aquatics Center", lat: 33.6875, lng: -117.7940 },
  { type: "playground", name: "Adventure Playground", lat: 33.6620, lng: -117.8005 },
  { type: "garden", name: "San Joaquin Wildlife Sanctuary", lat: 33.6650, lng: -117.8420 },

  // ── Retail, Supermarkets & Marketplaces ──
  { type: "marketplace", name: "Diamond Jamboree", lat: 33.6920, lng: -117.8330 },
  { type: "marketplace", name: "Irvine Spectrum Center", lat: 33.6515, lng: -117.7445 },
  { type: "supermarket", name: "H Mart — Irvine", lat: 33.6864, lng: -117.8260 },
  { type: "supermarket", name: "Wholesome Choice Market", lat: 33.6698, lng: -117.8052 },
  { type: "supermarket", name: "Trader Joe's — Heritage Plaza", lat: 33.6865, lng: -117.8035 },
  { type: "supermarket", name: "Trader Joe's — Woodbury", lat: 33.7302, lng: -117.7870 },
  { type: "supermarket", name: "Zion Market — Northwood", lat: 33.7275, lng: -117.7761 },
  { type: "supermarket", name: "Costco — Irvine", lat: 33.6710, lng: -117.7290 },
  { type: "supermarket", name: "Target — Irvine Spectrum", lat: 33.6534, lng: -117.7441 },

  // ── Dining & Cafes ──
  { type: "cafe", name: "Coffee Tomo", lat: 33.6853, lng: -117.8048 },
  { type: "cafe", name: "Blk Dot Coffee — Irvine", lat: 33.6800, lng: -117.8280 },
  { type: "cafe", name: "Philz Coffee — University Ctr", lat: 33.6590, lng: -117.8282 },
  { type: "cafe", name: "Stereoscope Coffee — Irvine", lat: 33.6856, lng: -117.8255 },
  { type: "restaurant", name: "Houston's Restaurant", lat: 33.6730, lng: -117.8305 },
  { type: "restaurant", name: "85°C Bakery Cafe", lat: 33.6862, lng: -117.8349 },
  { type: "restaurant", name: "Gen Korean BBQ", lat: 33.6838, lng: -117.8259 },
  { type: "fast_food", name: "In-N-Out Burger — Spectrum", lat: 33.6540, lng: -117.7430 },
  { type: "fast_food", name: "In-N-Out Burger — University Ctr", lat: 33.6515, lng: -117.8365 },

  // ── Public Services, Transit & Healthcare ──
  { type: "hospital", name: "Hoag Hospital Irvine", lat: 33.6568, lng: -117.7558 },
  { type: "hospital", name: "Kaiser Permanente Irvine Medical Center", lat: 33.6655, lng: -117.7650 },
  { type: "clinic", name: "UCI Health — Irvine", lat: 33.6510, lng: -117.8390 },
  { type: "library", name: "Heritage Park Library", lat: 33.6833, lng: -117.7983 },
  { type: "library", name: "Katie Wheeler Library", lat: 33.6700, lng: -117.8230 },
  { type: "train_station", name: "Irvine Station", lat: 33.6565, lng: -117.7360 },
  { type: "train_station", name: "Tustin Station", lat: 33.7276, lng: -117.8263 },
];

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
    element.tags?.landuse,
    element.tags?.railway,
  ].filter((value): value is string => Boolean(value));

  const directMatch = requestedTypes.find((type) => tagValues.includes(type));
  if (directMatch) {
    return directMatch;
  }

  if (element.tags?.shop === "bicycle" && requestedTypes.includes("bicycle_shop")) {
    return "bicycle_shop";
  }

  if (element.tags?.railway === "station" && requestedTypes.includes("train_station")) {
    return "train_station";
  }

  return requestedTypes[0] ?? "amenity";
}

function generateMockAmenities(
  lat: number,
  lng: number,
  types: string[],
  radiusMeters: number,
): AmenityResult[] {
  return IRVINE_REAL_AMENITIES
    .filter((template) => types.includes(template.type))
    .map((template) => ({
      type: template.type,
      name: template.name,
      lat: template.lat,
      lng: template.lng,
      distance_meters: Math.round(
        getDistanceMeters(lat, lng, template.lat, template.lng),
      ),
    }))
    .filter((amenity) => amenity.distance_meters <= radiusMeters)
    .sort((left, right) => left.distance_meters - right.distance_meters)
    .slice(0, 30);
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
    return cached;
  }

  // Temporary patch: skip Overpass (timeouts/429) and use mock data only.
  const useMockOnly = process.env.VANTAGE_AMENITIES_MOCK_ONLY !== "false";
  if (useMockOnly) {
    const mockResult = generateMockAmenities(lat, lng, normalizedTypes, radiusMeters);
    cacheSet(key, mockResult);
    return mockResult;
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
        index === 0 ? 3000 : 3500,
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
        const elements = data.elements ?? [];

        if (elements.length === 0) {
          console.warn(
            `[get-amenities] Overpass returned 0 elements for ${lat},${lng} — supplementing with mock data`,
          );
          const mockResult = generateMockAmenities(lat, lng, normalizedTypes, radiusMeters);
          cacheSet(key, mockResult);
          return mockResult;
        }

        const result = elements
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

        cacheSet(key, result);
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

    console.warn(
      `[get-amenities] All Overpass mirrors failed for ${lat},${lng} — using mock data`,
    );
    const mockResult = generateMockAmenities(lat, lng, normalizedTypes, radiusMeters);
    cacheSet(key, mockResult);
    return mockResult;
  } catch (error) {
    console.error(
      `[get-amenities] Error for ${lat},${lng}:`,
      error instanceof Error ? error.message : error,
    );
    const mockResult = generateMockAmenities(lat, lng, normalizedTypes, radiusMeters);
    cacheSet(key, mockResult);
    return mockResult;
  }
}
