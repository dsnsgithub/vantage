import type { StreamingStatus } from "@/lib/types";

export const IRVINE_CENTER = { lat: 33.6846, lng: -117.8265 } as const;

export const MAP_DEFAULT_ZOOM = 12;
export const MAP_STYLE = "mapbox://styles/mapbox/standard";
export const MAP_LIGHT_PRESET = "dawn" as const;
export const MAP_PITCH = 60;
export const MAP_BEARING = -30;

export const FEMA_NFHL_URL =
  "https://hazards.fema.gov/gis/nfhl/rest/services/public/NFHL/MapServer/28/query";
export const OVERPASS_API_URL = "https://overpass-api.de/api/interpreter";
export const STREET_VIEW_BASE_URL =
  "https://maps.googleapis.com/maps/api/streetview";

export const DEFAULT_AMENITY_RADIUS_METERS = 2000;
export const VALUATION_COMP_RADIUS_MILES = 1;

export const SCORE_MIN = 1;
export const SCORE_MAX = 10;

export const STATUS_LABELS: Record<StreamingStatus, string> = {
  searching_properties: "Searching properties...",
  analyzing_streetscapes: "Analyzing streetscapes...",
  checking_crime: "Checking crime statistics...",
  checking_flood_zones: "Checking flood zones...",
  finding_amenities: "Finding nearby amenities...",
  comparing_valuations: "Comparing valuations...",
  generating_response: "Generating recommendations...",
};

export const GLOW_THRESHOLDS = {
  great: 7.5,
  decent: 5,
} as const;

/** Score colors tuned for the cream palette (great / decent / low). */
export const SCORE_COLORS = {
  great: "rgb(116,150,113)",
  decent: "rgb(208,172,108)",
  low: "rgb(202,124,104)",
} as const;

export const PROMPT_SUGGESTIONS = [
  "Quiet family home near good schools in Irvine under $1,300,000",
  "Walkable studio near transit, I bike everywhere",
  "Low-risk investment property with strong rental potential",
] as const;
