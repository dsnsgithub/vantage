import type { ValuationResult } from "@/lib/types";

export async function getValuation(propertyId: string): Promise<ValuationResult> {
  void propertyId;
  throw new Error("[get-valuation] Not implemented — Phase 2");
}
