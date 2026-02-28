import type { AmenityResult } from "@/lib/types";
import { getCached, setCache, cacheKey } from "@/lib/cache";

const AMENITY_TEMPLATES: Record<string, string[]> = {
  school: [
    "Irvine Unified Elementary", "Meadow Park School", "Westwood Academy",
    "Stonecreek Elementary", "Vista Verde School", "Heritage Oak School",
  ],
  kindergarten: [
    "Bright Horizons", "Little Stars Preschool", "Sunshine Montessori",
    "Growing Tree Academy", "Happy Days Kindergarten",
  ],
  bus_stop: [
    "OCTA Stop - Main & Jamboree", "OCTA Stop - Culver & Walnut",
    "OCTA Stop - University & Campus", "iShuttle Stop - Spectrum",
    "OCTA Stop - Irvine Blvd & Sand Canyon",
  ],
  supermarket: [
    "Trader Joe's", "Whole Foods Market", "Ralphs", "H Mart",
    "Albertsons", "Pavilions",
  ],
  park: [
    "Heritage Community Park", "Woodbridge Central Park", "Cypress Village Park",
    "Turtle Rock Nature Preserve", "San Joaquin Wildlife Sanctuary",
    "Hicks Canyon Trail Park",
  ],
  restaurant: [
    "Great Park Kitchen", "Eureka! Irvine", "North Italia",
    "TLT Food", "Lazy Dog Restaurant",
  ],
  cafe: [
    "Philz Coffee", "Stereoscope Coffee", "Afters Ice Cream",
    "Sidecar Doughnuts", "Copa Vida",
  ],
  library: [
    "University Park Library", "Heritage Park Regional Library",
    "Katie Wheeler Library",
  ],
  hospital: [
    "Hoag Hospital Irvine", "Kaiser Permanente Irvine",
    "UCI Medical Center",
  ],
  playground: [
    "Adventure Playground", "Great Park Playground",
    "Woodbury Park Playground", "Beacon Park Playground",
  ],
  bicycle_rental: [
    "Pedego Electric Bikes", "Jax Bicycle Center",
  ],
  train_station: [
    "Irvine Station (Metrolink/Amtrak)", "Tustin Station",
  ],
  fitness_centre: [
    "Equinox Irvine", "24 Hour Fitness", "LA Fitness Irvine",
  ],
};

function seededRandom(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 16807 + 0) % 2147483647;
    return s / 2147483647;
  };
}

export async function getAmenities(
  lat: number,
  lng: number,
  types: string[],
  _radiusMeters: number = 2000
): Promise<AmenityResult[]> {
  const key = cacheKey("amenities", lat, lng, ...types.slice().sort());
  const cached = getCached<AmenityResult[]>(key);
  if (cached) return cached;

  const seed = Math.abs(Math.round((lat * 10000 + lng * 10000) * 7919));
  const rand = seededRandom(seed);

  const results: AmenityResult[] = [];

  for (const type of types) {
    const names = AMENITY_TEMPLATES[type] ?? [`${type} (nearby)`];
    const count = Math.min(names.length, 2 + Math.floor(rand() * 3));

    for (let i = 0; i < count; i++) {
      const offsetLat = (rand() - 0.5) * 0.015;
      const offsetLng = (rand() - 0.5) * 0.015;
      const amenityLat = lat + offsetLat;
      const amenityLng = lng + offsetLng;
      const distance = Math.round(
        Math.sqrt(offsetLat ** 2 + offsetLng ** 2) * 111000
      );

      results.push({
        type,
        name: names[i % names.length],
        lat: amenityLat,
        lng: amenityLng,
        distance_meters: Math.max(50, Math.min(distance, _radiusMeters)),
      });
    }
  }

  const sorted = results.sort((a, b) => a.distance_meters - b.distance_meters);
  setCache(key, sorted);
  return sorted;
}
