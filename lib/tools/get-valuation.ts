import type { ValuationResult, ComparableSale, Property } from "@/lib/types";
import { VALUATION_COMP_RADIUS_MILES } from "@/lib/constants";
import propertiesData from "@/data/properties.json";
import compsData from "@/data/comparable-sales.json";
import { getCached, setCache } from "@/lib/cache";

const properties = propertiesData as Property[];
const allComps = compsData as ComparableSale[];

const MILES_TO_DEG = 1 / 69;

export async function getValuation(
  propertyId: string
): Promise<ValuationResult> {
  const key = `valuation:${propertyId}`;
  const cached = getCached<ValuationResult>(key);
  if (cached) return cached;

  const property = properties.find((p) => p.id === propertyId);

  if (!property) {
    throw new Error(`[get-valuation] Property ${propertyId} not found`);
  }

  const radiusDeg = VALUATION_COMP_RADIUS_MILES * MILES_TO_DEG;

  const nearbyComps = allComps
    .filter((comp) => {
      const latDiff = Math.abs(comp.lat - property.lat);
      const lngDiff = Math.abs(comp.lng - property.lng);
      return latDiff <= radiusDeg && lngDiff <= radiusDeg;
    })
    .sort((a, b) => {
      const distA =
        Math.abs(a.lat - property.lat) + Math.abs(a.lng - property.lng);
      const distB =
        Math.abs(b.lat - property.lat) + Math.abs(b.lng - property.lng);
      return distA - distB;
    })
    .slice(0, 8);

  const askingPpsf = property.price / property.sqft;

  if (nearbyComps.length === 0) {
    return {
      asking_price_per_sqft: Math.round(askingPpsf),
      area_median_per_sqft: Math.round(askingPpsf),
      percentile: 50,
      comparable_sales: [],
      assessment:
        "Insufficient comparable sales data in the immediate area. Price assessment is inconclusive.",
    };
  }

  const compPpsfs = nearbyComps.map((c) => c.sold_price / c.sqft);
  const sortedPpsfs = [...compPpsfs].sort((a, b) => a - b);
  const medianPpsf =
    sortedPpsfs.length % 2 === 0
      ? (sortedPpsfs[sortedPpsfs.length / 2 - 1] +
          sortedPpsfs[sortedPpsfs.length / 2]) /
        2
      : sortedPpsfs[Math.floor(sortedPpsfs.length / 2)];

  const belowCount = sortedPpsfs.filter((p) => p <= askingPpsf).length;
  const percentile = Math.round((belowCount / sortedPpsfs.length) * 100);

  const pctDiff = ((askingPpsf - medianPpsf) / medianPpsf) * 100;

  let assessment: string;
  if (pctDiff < -10) {
    assessment = `Priced ${Math.abs(Math.round(pctDiff))}% below the area median per square foot. This appears to be a strong value relative to comparable recent sales.`;
  } else if (pctDiff < -3) {
    assessment = `Priced ${Math.abs(Math.round(pctDiff))}% below the area median. Slightly below market — could be a good deal.`;
  } else if (pctDiff <= 3) {
    assessment = `Priced in line with the area median per square foot. Fair market value based on ${nearbyComps.length} recent comparable sales.`;
  } else if (pctDiff <= 10) {
    assessment = `Priced ${Math.round(pctDiff)}% above the area median. Slightly above market — may be justified by upgrades or lot premium.`;
  } else {
    assessment = `Priced ${Math.round(pctDiff)}% above the area median per square foot. Premium pricing — verify what justifies the premium.`;
  }

  const result: ValuationResult = {
    asking_price_per_sqft: Math.round(askingPpsf),
    area_median_per_sqft: Math.round(medianPpsf),
    percentile,
    comparable_sales: nearbyComps,
    assessment,
  };
  setCache(key, result);
  return result;
}
