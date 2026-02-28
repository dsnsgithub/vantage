import properties from "@/data/properties.json";
import type { Property, SearchPropertiesInput } from "@/lib/types";

const allProperties = properties as Property[];

export async function searchProperties(
  input: SearchPropertiesInput,
): Promise<Property[]> {
  const location = input.location.trim().toLowerCase();
  const propertyType = input.property_type?.trim();

  const filtered = allProperties.filter((property) => {
    const matchesLocation =
      location.length === 0 ||
      property.address.toLowerCase().includes(location) ||
      property.description.toLowerCase().includes(location);
    const matchesPrice =
      input.max_price == null || property.price <= input.max_price;
    const matchesBeds =
      input.min_beds == null || property.beds >= input.min_beds;
    const matchesType =
      propertyType == null || property.property_type === propertyType;

    return matchesLocation && matchesPrice && matchesBeds && matchesType;
  });

  const results = filtered.length > 0 ? filtered : allProperties;
  return results.slice(0, 12);
}
