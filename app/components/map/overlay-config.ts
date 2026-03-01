export const DIMENSION_TO_AMENITY_TYPES: Record<string, string[]> = {
  schools: ["school", "library", "kindergarten", "playground", "childcare"],
  transit: ["bus_stop", "bus_station", "train_station"],
  walkability: [
    "park",
    "supermarket",
    "marketplace",
    "restaurant",
    "cafe",
    "fast_food",
  ],
  greenness: ["park", "garden", "playground", "sports_centre"],
  safety: ["hospital", "clinic", "pharmacy"],
};

export const AMENITY_OVERLAY_DIMENSIONS = Object.keys(
  DIMENSION_TO_AMENITY_TYPES,
);
