import type { Property, SearchPropertiesInput } from "@/lib/types";

export async function searchProperties(
  input: SearchPropertiesInput,
): Promise<Property[]> {
  void input;
  throw new Error("[search-properties] Not implemented — Phase 2");
}
