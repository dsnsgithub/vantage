import comparableSales from "@/data/comparable-sales.json";
import properties from "@/data/properties.json";
import { cacheGet, cacheKey, cacheSet } from "@/lib/cache";
import type { ComparableSale, Property, ValuationResult } from "@/lib/types";

const VALUATION_CACHE_TTL_MS = 20 * 60 * 1000;

const allComparableSales = comparableSales as ComparableSale[];
const allProperties = properties as Property[];
const milesToMeters = 1609.34;

function toRadians(value: number): number {
  return (value * Math.PI) / 180;
}

function getDistanceMiles(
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

  const distanceMeters =
    2 * earthRadiusMeters * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return distanceMeters / milesToMeters;
}

function getMedian(values: number[]): number {
  const sorted = [...values].sort((left, right) => left - right);
  const midpoint = Math.floor(sorted.length / 2);

  return sorted.length % 2 === 0
    ? (sorted[midpoint - 1] + sorted[midpoint]) / 2
    : sorted[midpoint];
}

function getPercentile(values: number[], target: number): number {
  if (values.length === 0) {
    return 50;
  }

  const belowCount = values.filter((value) => value <= target).length;
  return Math.round((belowCount / values.length) * 100);
}

export async function getValuation(propertyId: string): Promise<ValuationResult> {
  const key = cacheKey("valuation", propertyId);
  const cached = cacheGet<ValuationResult>(key);
  if (cached) {
    console.log(`[get-valuation] cache hit ${key}`);
    return cached;
  }

  try {
    const property = allProperties.find((entry) => entry.id === propertyId);

    if (!property) {
      console.error(`[get-valuation] Property not found: ${propertyId}`);
      return {
        asking_price_per_sqft: 0,
        area_median_per_sqft: 0,
        percentile: 50,
        comparable_sales: [],
        assessment: "Property not found in database.",
      };
    }
    if (property.sqft === 0) {
      console.error(`[get-valuation] Property ${propertyId} has 0 sqft`);
      return {
        asking_price_per_sqft: 0,
        area_median_per_sqft: 0,
        percentile: 50,
        comparable_sales: [],
        assessment: "Unable to compute valuation - property square footage is zero.",
      };
    }

    const nearbyComparableSales = allComparableSales
      .map((sale) => ({
        sale,
        distanceMiles: getDistanceMiles(
          property.lat,
          property.lng,
          sale.lat,
          sale.lng,
        ),
      }))
      .filter(({ distanceMiles }) => distanceMiles <= 1)
      .sort((left, right) => left.distanceMiles - right.distanceMiles);

    const compPool =
      nearbyComparableSales.length > 0
        ? nearbyComparableSales
        : allComparableSales
            .map((sale) => ({
              sale,
              distanceMiles: getDistanceMiles(
                property.lat,
                property.lng,
                sale.lat,
                sale.lng,
              ),
            }))
            .sort((left, right) => left.distanceMiles - right.distanceMiles)
            .slice(0, 8);

    const askingPricePerSqft = property.price / property.sqft;
    const compPricePerSqft = compPool
      .filter(({ sale }) => sale.sqft > 0)
      .map(({ sale }) => sale.sold_price / sale.sqft);
    const areaMedianPerSqft =
      compPricePerSqft.length > 0
        ? getMedian(compPricePerSqft)
        : askingPricePerSqft;
    const differenceRatio =
      areaMedianPerSqft === 0
        ? 0
        : (askingPricePerSqft - areaMedianPerSqft) / areaMedianPerSqft;

    let assessment = "Priced in line with area comparables.";
    if (differenceRatio > 0.1) {
      assessment = "Priced above area median. May be overvalued.";
    } else if (differenceRatio < -0.1) {
      assessment = "Priced below area median. Potential value opportunity.";
    }

    const result = {
      asking_price_per_sqft: Math.round(askingPricePerSqft),
      area_median_per_sqft: Math.round(areaMedianPerSqft),
      percentile: getPercentile(compPricePerSqft, askingPricePerSqft),
      comparable_sales: compPool.slice(0, 5).map(({ sale }) => sale),
      assessment,
    };
    cacheSet(key, result, VALUATION_CACHE_TTL_MS);
    return result;
  } catch (error) {
    console.error(
      `[get-valuation] Error for ${propertyId}:`,
      error instanceof Error ? error.message : error,
    );
    return {
      asking_price_per_sqft: 0,
      area_median_per_sqft: 0,
      percentile: 50,
      comparable_sales: [],
      assessment: "Valuation data temporarily unavailable.",
    };
  }
}
