export const DIMENSION_TO_AMENITY_TYPES: Record<string, string[]> = {
  schools: ["school", "library", "kindergarten", "playground"],
  transit: ["bus_stop", "bus_station", "train_station"],
  walkability: ["park", "supermarket", "marketplace"],
  greenness: ["park", "garden"],
};

export const AMENITY_OVERLAY_DIMENSIONS = Object.keys(
  DIMENSION_TO_AMENITY_TYPES,
);
