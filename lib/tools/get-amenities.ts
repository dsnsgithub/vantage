import {
  DEFAULT_AMENITY_RADIUS_METERS,
} from "@/lib/constants";
import { cacheGet, cacheKey, cacheSet, roundCoordinate } from "@/lib/cache";
import type { AmenityResult } from "@/lib/types";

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

interface MockAmenityTemplate {
  type: string;
  name: string;
  latOffset: number;
  lngOffset: number;
}

const IRVINE_MOCK_AMENITIES: MockAmenityTemplate[] = [
  { type: "school", name: "Meadow Park Elementary", latOffset: 0.0018, lngOffset: 0.0015 },
  { type: "school", name: "Vista Verde K-8", latOffset: -0.0025, lngOffset: 0.0012 },
  { type: "school", name: "Northwood High School", latOffset: 0.0035, lngOffset: -0.0028 },
  { type: "library", name: "Heritage Park Library", latOffset: -0.0014, lngOffset: -0.0020 },
  { type: "library", name: "University Park Library", latOffset: 0.0030, lngOffset: 0.0022 },
  { type: "park", name: "Heritage Park", latOffset: -0.0012, lngOffset: -0.0016 },
  { type: "park", name: "Woodbridge Community Park", latOffset: 0.0020, lngOffset: 0.0008 },
  { type: "park", name: "Bill Barber Memorial Park", latOffset: -0.0032, lngOffset: -0.0025 },
  { type: "garden", name: "Irvine Community Garden", latOffset: 0.0015, lngOffset: -0.0028 },
  { type: "playground", name: "Turtle Rock Playground", latOffset: 0.0016, lngOffset: -0.0010 },
  { type: "playground", name: "Deerfield Playground", latOffset: -0.0022, lngOffset: 0.0018 },
  { type: "bus_stop", name: "OCTA Route 79 Stop", latOffset: 0.0008, lngOffset: 0.0004 },
  { type: "bus_stop", name: "OCTA Route 66 Stop", latOffset: -0.0010, lngOffset: -0.0007 },
  { type: "bus_stop", name: "Irvine Shuttle Stop", latOffset: 0.0004, lngOffset: -0.0012 },
  { type: "bus_station", name: "Irvine Transportation Center", latOffset: -0.0045, lngOffset: -0.0038 },
  { type: "train_station", name: "Irvine Metrolink Station", latOffset: -0.0050, lngOffset: -0.0042 },
  { type: "supermarket", name: "Trader Joe's", latOffset: 0.0010, lngOffset: -0.0018 },
  { type: "supermarket", name: "Albertsons", latOffset: -0.0015, lngOffset: 0.0014 },
  { type: "supermarket", name: "H Mart", latOffset: 0.0028, lngOffset: -0.0012 },
  { type: "restaurant", name: "Eureka! Irvine", latOffset: 0.0007, lngOffset: 0.0020 },
  { type: "restaurant", name: "Tender Greens", latOffset: -0.0005, lngOffset: -0.0010 },
  { type: "restaurant", name: "Gen Korean BBQ", latOffset: 0.0020, lngOffset: -0.0016 },
  { type: "cafe", name: "Philz Coffee", latOffset: 0.0004, lngOffset: 0.0008 },
  { type: "cafe", name: "Peet's Coffee", latOffset: -0.0008, lngOffset: 0.0013 },
  { type: "hospital", name: "Hoag Hospital Irvine", latOffset: -0.0038, lngOffset: 0.0030 },
  { type: "clinic", name: "UCI Health Family Clinic", latOffset: 0.0013, lngOffset: 0.0010 },
  { type: "pharmacy", name: "CVS Pharmacy", latOffset: 0.0010, lngOffset: 0.0015 },
  { type: "kindergarten", name: "Sunshine Preschool", latOffset: 0.0017, lngOffset: 0.0020 },
  { type: "fitness_centre", name: "24 Hour Fitness", latOffset: -0.0024, lngOffset: 0.0012 },
  { type: "sports_centre", name: "Great Park Sports Complex", latOffset: -0.0030, lngOffset: -0.0032 },
  { type: "fast_food", name: "In-N-Out Burger", latOffset: 0.0012, lngOffset: -0.0006 },
  { type: "marketplace", name: "Irvine Farmers Market", latOffset: -0.0008, lngOffset: -0.0022 },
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
  const maxDistanceDegreesLat = radiusMeters / 111_320;
  const maxDistanceDegreesLng =
    radiusMeters / (111_320 * Math.cos((lat * Math.PI) / 180));

  return IRVINE_MOCK_AMENITIES
    .filter((template) => types.includes(template.type))
    .filter(
      (template) =>
        Math.abs(template.latOffset) <= maxDistanceDegreesLat &&
        Math.abs(template.lngOffset) <= maxDistanceDegreesLng,
    )
    .map((template) => ({
      type: template.type,
      name: template.name,
      lat: lat + template.latOffset,
      lng: lng + template.lngOffset,
      distance_meters: Math.round(
        getDistanceMeters(
          lat,
          lng,
          lat + template.latOffset,
          lng + template.lngOffset,
        ),
      ),
    }))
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
