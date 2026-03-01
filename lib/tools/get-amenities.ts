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

interface MockAmenityTemplate {
  type: string;
  name: string;
  lat: number;
  lng: number;
}

const IRVINE_MOCK_AMENITIES: MockAmenityTemplate[] = [
  // ── Woodbridge area (33.676–33.681, -117.794 to -117.800) ──
  { type: "school", name: "Woodbridge High School", lat: 33.6803, lng: -117.8117 },
  { type: "school", name: "Meadow Park Elementary", lat: 33.6785, lng: -117.7985 },
  { type: "school", name: "South Lake Middle School", lat: 33.6742, lng: -117.7965 },
  { type: "park", name: "Woodbridge Community Park", lat: 33.6796, lng: -117.8095 },
  { type: "park", name: "South Lake", lat: 33.6738, lng: -117.7942 },
  { type: "park", name: "North Lake", lat: 33.6815, lng: -117.7978 },
  { type: "playground", name: "Woodbridge Village Playground", lat: 33.6772, lng: -117.7960 },
  { type: "supermarket", name: "Trader Joe's — Woodbridge", lat: 33.6786, lng: -117.7948 },
  { type: "supermarket", name: "Albertsons — Culver", lat: 33.6821, lng: -117.7951 },
  { type: "restaurant", name: "Woodbridge Village Deli", lat: 33.6779, lng: -117.7939 },
  { type: "cafe", name: "Coffee Tomo — Woodbridge", lat: 33.6781, lng: -117.7944 },
  { type: "fast_food", name: "Chick-fil-A — Culver", lat: 33.6820, lng: -117.7935 },
  { type: "pharmacy", name: "CVS — Woodbridge", lat: 33.6789, lng: -117.7945 },
  { type: "library", name: "Heritage Park Library", lat: 33.6833, lng: -117.7983 },
  { type: "bus_stop", name: "Barranca & Culver", lat: 33.6770, lng: -117.7948 },
  { type: "fitness_centre", name: "LA Fitness — Culver", lat: 33.6828, lng: -117.7900 },
  { type: "kindergarten", name: "Irvine Children's Academy", lat: 33.6760, lng: -117.7958 },

  // ── Turtle Rock area (33.636–33.642, -117.793 to -117.809) ──
  { type: "school", name: "Turtle Rock Elementary", lat: 33.6361, lng: -117.7934 },
  { type: "school", name: "University High School", lat: 33.6555, lng: -117.8226 },
  { type: "school", name: "Bonita Canyon Elementary", lat: 33.6420, lng: -117.8010 },
  { type: "park", name: "Turtle Rock Community Park", lat: 33.6337, lng: -117.7920 },
  { type: "park", name: "Turtle Rock Nature Preserve", lat: 33.6350, lng: -117.8050 },
  { type: "playground", name: "Sunnyhill Playground", lat: 33.6385, lng: -117.7980 },
  { type: "supermarket", name: "Pavilions — Turtle Rock", lat: 33.6402, lng: -117.7968 },
  { type: "restaurant", name: "Brio Tuscan Grille", lat: 33.6410, lng: -117.7972 },
  { type: "cafe", name: "Peet's Coffee — Turtle Rock", lat: 33.6408, lng: -117.7964 },
  { type: "pharmacy", name: "Rite Aid — Turtle Rock", lat: 33.6405, lng: -117.7955 },
  { type: "bus_stop", name: "Turtle Rock Dr & Ridgeline", lat: 33.6370, lng: -117.8020 },
  { type: "clinic", name: "Turtle Rock Medical", lat: 33.6395, lng: -117.7980 },

  // ── University Park area (33.652–33.661, -117.787 to -117.792) ──
  { type: "school", name: "Rancho San Joaquin Middle", lat: 33.6568, lng: -117.7912 },
  { type: "school", name: "Vista Verde Elementary", lat: 33.6605, lng: -117.7880 },
  { type: "park", name: "Harvard Community Park", lat: 33.6630, lng: -117.7992 },
  { type: "park", name: "University Community Park", lat: 33.6545, lng: -117.7898 },
  { type: "supermarket", name: "Ralphs — University Park", lat: 33.6585, lng: -117.7905 },
  { type: "restaurant", name: "BJ's Restaurant — Irvine", lat: 33.6560, lng: -117.7870 },
  { type: "cafe", name: "Starbucks — Michelson", lat: 33.6590, lng: -117.7895 },
  { type: "pharmacy", name: "CVS — University Park", lat: 33.6582, lng: -117.7910 },
  { type: "bus_stop", name: "Michelson & Harvard", lat: 33.6600, lng: -117.7900 },
  { type: "library", name: "University Park Library", lat: 33.6481, lng: -117.8389 },
  { type: "fitness_centre", name: "Anytime Fitness — Michelson", lat: 33.6575, lng: -117.7885 },

  // ── Northwood area (33.722–33.732, -117.770 to -117.796) ──
  { type: "school", name: "Northwood High School", lat: 33.7286, lng: -117.7906 },
  { type: "school", name: "Northwood Elementary", lat: 33.7319, lng: -117.7956 },
  { type: "school", name: "Sierra Vista Middle School", lat: 33.7260, lng: -117.7780 },
  { type: "park", name: "Deerfield Community Park", lat: 33.7198, lng: -117.7855 },
  { type: "park", name: "Northwood Community Park", lat: 33.7275, lng: -117.7880 },
  { type: "playground", name: "Pioneer Park Playground", lat: 33.7245, lng: -117.7750 },
  { type: "supermarket", name: "Zion Market — Northwood", lat: 33.7270, lng: -117.7760 },
  { type: "supermarket", name: "Trader Joe's — Northwood", lat: 33.7302, lng: -117.7870 },
  { type: "restaurant", name: "Nana San — Northwood", lat: 33.7290, lng: -117.7855 },
  { type: "cafe", name: "Stereoscope Coffee — Yale", lat: 33.7285, lng: -117.7762 },
  { type: "fast_food", name: "Raising Cane's — Irvine Blvd", lat: 33.7265, lng: -117.7745 },
  { type: "pharmacy", name: "Walgreens — Northwood", lat: 33.7280, lng: -117.7770 },
  { type: "bus_stop", name: "Yale & Irvine Blvd", lat: 33.7295, lng: -117.7760 },
  { type: "train_station", name: "Tustin Station", lat: 33.7276, lng: -117.8263 },

  // ── Portola Springs area (33.708–33.712, -117.729 to -117.735) ──
  { type: "school", name: "Portola Springs Elementary", lat: 33.7105, lng: -117.7310 },
  { type: "school", name: "Portola High School", lat: 33.7130, lng: -117.7380 },
  { type: "park", name: "Portola Springs Community Park", lat: 33.7095, lng: -117.7295 },
  { type: "park", name: "Winding Trail Park", lat: 33.7115, lng: -117.7340 },
  { type: "supermarket", name: "Pavilions — Portola", lat: 33.7100, lng: -117.7325 },
  { type: "restaurant", name: "Portos Bakery — Portola", lat: 33.7108, lng: -117.7335 },
  { type: "cafe", name: "Starbucks — Portola Pkwy", lat: 33.7090, lng: -117.7305 },
  { type: "bus_stop", name: "Portola Pkwy & Jeffrey", lat: 33.7092, lng: -117.7318 },

  // ── Quail Hill area (33.655–33.662, -117.743 to -117.752) ──
  { type: "school", name: "Canyon View Elementary", lat: 33.6580, lng: -117.7490 },
  { type: "school", name: "Jeffrey Trail Middle School", lat: 33.6610, lng: -117.7515 },
  { type: "park", name: "Quail Hill Community Park", lat: 33.6570, lng: -117.7470 },
  { type: "park", name: "Shady Canyon Open Space", lat: 33.6545, lng: -117.7480 },
  { type: "supermarket", name: "Gelson's — Quail Hill", lat: 33.6595, lng: -117.7505 },
  { type: "restaurant", name: "Tender Greens — Quail Hill", lat: 33.6590, lng: -117.7495 },
  { type: "cafe", name: "Boba Guys — Quail Hill", lat: 33.6585, lng: -117.7488 },
  { type: "pharmacy", name: "CVS — Sand Canyon", lat: 33.6605, lng: -117.7465 },
  { type: "bus_stop", name: "Sand Canyon & Shady Canyon", lat: 33.6600, lng: -117.7460 },

  // ── Stonegate / Woodbury area (33.727–33.733, -117.732 to -117.739) ──
  { type: "school", name: "Woodbury Elementary", lat: 33.7305, lng: -117.7350 },
  { type: "school", name: "Orchard Hills Middle School", lat: 33.7325, lng: -117.7385 },
  { type: "park", name: "Stonegate Community Park", lat: 33.7290, lng: -117.7340 },
  { type: "park", name: "Woodbury Park", lat: 33.7310, lng: -117.7370 },
  { type: "supermarket", name: "Ralphs — Woodbury", lat: 33.7295, lng: -117.7365 },
  { type: "restaurant", name: "JINYA Ramen — Woodbury", lat: 33.7300, lng: -117.7355 },
  { type: "cafe", name: "The Coffee Bean — Woodbury", lat: 33.7298, lng: -117.7348 },
  { type: "bus_stop", name: "Jeffrey & Portola", lat: 33.7292, lng: -117.7330 },

  // ── Cypress Village area (33.699–33.706, -117.765 to -117.769) ──
  { type: "school", name: "Cypress Village Elementary", lat: 33.7015, lng: -117.7660 },
  { type: "school", name: "Beacon Park School K-8", lat: 33.6859, lng: -117.7547 },
  { type: "park", name: "Cypress Village Park", lat: 33.7030, lng: -117.7675 },
  { type: "park", name: "Mike Ward Community Park", lat: 33.7146, lng: -117.7619 },
  { type: "playground", name: "Beacon Park Playground", lat: 33.7005, lng: -117.7650 },
  { type: "supermarket", name: "Whole Foods — Irvine Blvd", lat: 33.7025, lng: -117.7665 },
  { type: "restaurant", name: "TLT Food — Cypress Village", lat: 33.7020, lng: -117.7658 },
  { type: "cafe", name: "Philz Coffee — Cypress", lat: 33.7018, lng: -117.7652 },
  { type: "bus_stop", name: "Jeffrey & Sand Canyon", lat: 33.7010, lng: -117.7670 },

  // ── Great Park area (33.672–33.677, -117.728 to -117.734) ──
  { type: "park", name: "Great Park", lat: 33.6616, lng: -117.7633 },
  { type: "park", name: "Great Park Palm Court", lat: 33.6670, lng: -117.7310 },
  { type: "sports_centre", name: "Great Park Ice & FivePoint Arena", lat: 33.6650, lng: -117.7610 },
  { type: "playground", name: "Great Park Playground", lat: 33.6640, lng: -117.7600 },
  { type: "school", name: "Beacon Park School", lat: 33.6760, lng: -117.7320 },
  { type: "restaurant", name: "Curry Up Now — Great Park", lat: 33.6755, lng: -117.7305 },
  { type: "cafe", name: "Starbucks — Great Park", lat: 33.6758, lng: -117.7315 },
  { type: "supermarket", name: "Costco — Irvine", lat: 33.6710, lng: -117.7290 },
  { type: "bus_stop", name: "Marine Way & Trabuco", lat: 33.6745, lng: -117.7325 },
  { type: "train_station", name: "Irvine Station", lat: 33.6619, lng: -117.7335 },

  // ── Spectrum / Irvine Center area (33.651–33.658, -117.740 to -117.745) ──
  { type: "supermarket", name: "Target — Irvine Spectrum", lat: 33.6530, lng: -117.7420 },
  { type: "restaurant", name: "Red Robin — Spectrum", lat: 33.6525, lng: -117.7415 },
  { type: "restaurant", name: "BRIO Italian — Spectrum", lat: 33.6535, lng: -117.7425 },
  { type: "cafe", name: "Peet's Coffee — Spectrum", lat: 33.6528, lng: -117.7410 },
  { type: "fast_food", name: "In-N-Out — Spectrum", lat: 33.6540, lng: -117.7430 },
  { type: "park", name: "Hicks Canyon Trail", lat: 33.6560, lng: -117.7450 },
  { type: "fitness_centre", name: "24 Hour Fitness — Spectrum", lat: 33.6533, lng: -117.7418 },
  { type: "bus_stop", name: "Irvine Center Dr & Barranca", lat: 33.6555, lng: -117.7440 },

  // ── Wider Irvine (shared landmarks) ──
  { type: "hospital", name: "Hoag Hospital Irvine", lat: 33.6400, lng: -117.7340 },
  { type: "hospital", name: "Kaiser Permanente Irvine", lat: 33.6863, lng: -117.8262 },
  { type: "clinic", name: "UCI Health — Irvine", lat: 33.6510, lng: -117.8390 },
  { type: "library", name: "Katie Wheeler Library", lat: 33.6700, lng: -117.8230 },
  { type: "supermarket", name: "H Mart — Irvine", lat: 33.6864, lng: -117.8260 },
  { type: "supermarket", name: "Ranch 99 Market", lat: 33.6861, lng: -117.8354 },
  { type: "supermarket", name: "Whole Foods — Culver", lat: 33.6648, lng: -117.8268 },
  { type: "restaurant", name: "Gen Korean BBQ", lat: 33.6838, lng: -117.8259 },
  { type: "restaurant", name: "Eureka!", lat: 33.6589, lng: -117.8258 },
  { type: "restaurant", name: "85°C Bakery Cafe", lat: 33.6862, lng: -117.8349 },
  { type: "cafe", name: "Philz Coffee — University Ctr", lat: 33.6590, lng: -117.8282 },
  { type: "cafe", name: "Stereoscope Coffee — Irvine", lat: 33.6856, lng: -117.8255 },
  { type: "fast_food", name: "In-N-Out Burger — Irvine", lat: 33.6873, lng: -117.8348 },
  { type: "fitness_centre", name: "24 Hour Fitness — Irvine", lat: 33.6870, lng: -117.8265 },

  // ── Gemini-generated (Woodbridge / Northwood / University Park) ──
  { type: "school", name: "Woodbridge High School", lat: 33.6754, lng: -117.7981 },
  { type: "school", name: "University High School", lat: 33.6592, lng: -117.8220 },
  { type: "school", name: "Northwood High School", lat: 33.7085, lng: -117.7661 },
  { type: "park", name: "William R. Mason Regional Park", lat: 33.6580, lng: -117.8115 },
  { type: "park", name: "Mike Ward Community Park", lat: 33.6845, lng: -117.7910 },
  { type: "library", name: "Irvine Heritage Park Library", lat: 33.6970, lng: -117.7885 },
  { type: "supermarket", name: "Wholesome Choice Market", lat: 33.6698, lng: -117.8052 },
  { type: "supermarket", name: "Trader Joe's - Culver", lat: 33.6865, lng: -117.8035 },
  { type: "restaurant", name: "Houston's Restaurant", lat: 33.6730, lng: -117.8305 },
  { type: "cafe", name: "Blk Dot Coffee", lat: 33.6800, lng: -117.8280 },
  { type: "fast_food", name: "In-N-Out Burger", lat: 33.6785, lng: -117.8335 },
  { type: "hospital", name: "Kaiser Permanente Irvine Medical Center", lat: 33.6655, lng: -117.7650 },
  { type: "clinic", name: "UCI Health Family Medicine", lat: 33.6835, lng: -117.8315 },
  { type: "pharmacy", name: "CVS Pharmacy", lat: 33.6850, lng: -117.8040 },
  { type: "fitness_centre", name: "LA Fitness", lat: 33.6890, lng: -117.8285 },
  { type: "sports_centre", name: "Woollett Aquatics Center", lat: 33.6875, lng: -117.7940 },
  { type: "playground", name: "Adventure Playground", lat: 33.6620, lng: -117.8005 },
  { type: "garden", name: "San Joaquin Wildlife Sanctuary", lat: 33.6650, lng: -117.8420 },
  { type: "train_station", name: "Irvine Station", lat: 33.6565, lng: -117.7360 },
  { type: "bus_station", name: "Spectrum Center Bus Drop", lat: 33.6515, lng: -117.7445 },
  { type: "marketplace", name: "Diamond Jamboree", lat: 33.6920, lng: -117.8330 },
  { type: "marketplace", name: "Alton Square", lat: 33.6740, lng: -117.7995 },
  { type: "bicycle_shop", name: "Pedego Electric Bikes", lat: 33.6805, lng: -117.7905 },
  { type: "kindergarten", name: "KinderCare Learning Center", lat: 33.6915, lng: -117.7850 },
  { type: "childcare", name: "Boys & Girls Club of Irvine", lat: 33.6860, lng: -117.7960 },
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
  return IRVINE_MOCK_AMENITIES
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
