import type { Property, SearchPropertiesInput } from "@/lib/types";
import propertiesData from "@/data/properties.json";
import { getCached, setCache } from "@/lib/cache";

const properties = propertiesData as Property[];

export async function searchProperties(
  input: SearchPropertiesInput
): Promise<Property[]> {
  const key = `search:${input.location ?? ""}:${input.max_price ?? ""}:${input.min_beds ?? ""}:${input.property_type ?? ""}`;
  const cached = getCached<Property[]>(key);
  if (cached) return cached;
  let results = [...properties];

  if (input.max_price) {
    results = results.filter((p) => p.price <= input.max_price!);
  }

  if (input.min_beds) {
    results = results.filter((p) => p.beds >= input.min_beds!);
  }

  if (input.property_type) {
    const normalizedType = input.property_type
      .toLowerCase()
      .replace(/[\s-]/g, "_");
    results = results.filter((p) => p.property_type === normalizedType);
  }

  if (input.location) {
    const loc = input.location.toLowerCase();
    results = results.filter(
      (p) =>
        p.address.toLowerCase().includes(loc) ||
        p.description.toLowerCase().includes(loc)
    );
    if (results.length === 0) {
      results = [...properties];
      if (input.max_price) {
        results = results.filter((p) => p.price <= input.max_price!);
      }
      if (input.min_beds) {
        results = results.filter((p) => p.beds >= input.min_beds!);
      }
    }
  }

  const final = results.slice(0, 12);
  setCache(key, final);
  return final;
}
