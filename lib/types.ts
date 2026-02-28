export interface Property {
  id: string;
  address: string;
  lat: number;
  lng: number;
  price: number;
  beds: number;
  baths: number;
  sqft: number;
  year_built: number;
  property_type: "single_family" | "condo" | "townhouse";
  hoa_monthly: number;
  description: string;
}

export interface ComparableSale {
  address: string;
  lat: number;
  lng: number;
  sold_price: number;
  sold_date: string;
  sqft: number;
  beds: number;
  baths: number;
}

export interface CrimeZone {
  zone_name: string;
  zone_polygon: [number, number][];
  violent_crime_rate_per_100k: number;
  property_crime_rate_per_100k: number;
  total_incidents_2024: number;
  comparison_to_city_avg: "below" | "average" | "above";
  comparison_to_national_avg: "well_below" | "below" | "average" | "above";
}

export interface SearchPropertiesInput {
  location: string;
  max_price?: number;
  min_beds?: number;
  property_type?: string;
}

export interface StreetscapeResult {
  greenness: number;
  walkability: number;
  aesthetic: number;
  safety_feel: number;
  reasoning: string;
  image_url: string;
}

export interface CrimeStatsResult {
  neighborhood: string;
  violent_crime_rate: number;
  property_crime_rate: number;
  total_incidents: number;
  vs_city_avg: string;
  vs_national_avg: string;
  safety_grade: "A" | "B" | "C" | "D" | "F";
}

export interface ClimateRiskResult {
  flood_zone: string;
  risk_level: "minimal" | "moderate" | "high";
  description: string;
}

export interface AmenityResult {
  type: string;
  name: string;
  lat: number;
  lng: number;
  distance_meters: number;
}

export interface ValuationResult {
  asking_price_per_sqft: number;
  area_median_per_sqft: number;
  percentile: number;
  comparable_sales: ComparableSale[];
  assessment: string;
}

export interface DimensionScores {
  transit: number;
  walkability: number;
  schools: number;
  safety: number;
  noise: number;
  greenness: number;
  financial_health: number;
  climate_risk: number;
}

export interface PreferenceChip {
  label: string;
  score: "high" | "medium" | "low";
  dimension: keyof DimensionScores;
}

export interface ScoredProperty {
  property: Property;
  overall_score: number;
  dimension_scores: DimensionScores;
  streetscape: StreetscapeResult;
  crime: CrimeStatsResult;
  climate: ClimateRiskResult;
  nearby_amenities: AmenityResult[];
  valuation: ValuationResult;
  ai_summary: string;
}

export interface AgentResponse {
  ranked_properties: ScoredProperty[];
  preference_chips: PreferenceChip[];
  default_amenity_overlays: string[];
  reasoning: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  agent_response?: AgentResponse;
  timestamp: number;
}

export interface FloodZoneFeature {
  type: string;
  geometry?: unknown;
  properties?: Record<string, unknown>;
}

export type StreamingStatus =
  | "searching_properties"
  | "analyzing_streetscapes"
  | "checking_crime"
  | "checking_flood_zones"
  | "finding_amenities"
  | "comparing_valuations"
  | "generating_response";
