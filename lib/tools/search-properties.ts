import type { Property, SearchPropertiesInput } from "@/lib/types";
import propertiesData from "@/data/properties.json";

const properties = propertiesData as Property[];

export async function searchProperties(
  input: SearchPropertiesInput
): Promise<Property[]> {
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

  return results.slice(0, 12);
}
