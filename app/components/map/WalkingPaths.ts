import type { Feature, LineString } from "geojson";
import mapboxgl from "mapbox-gl";
import type { AmenityResult } from "@/lib/types";

const DIRECTIONS_BASE = "https://api.mapbox.com/directions/v5/mapbox/walking";

function canAccessStyle(map: mapboxgl.Map): boolean {
  try {
    return Boolean(map.getStyle());
  } catch {
    return false;
  }
}

interface DirectionsResponse {
  routes?: Array<{
    geometry?: LineString;
  }>;
}

async function fetchWalkingRoute(
  originLat: number,
  originLng: number,
  destLat: number,
  destLng: number,
): Promise<LineString | null> {
  const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;

  if (!token) {
    return null;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 5000);

  try {
    const url = `${DIRECTIONS_BASE}/${originLng},${originLat};${destLng},${destLat}?geometries=geojson&overview=simplified&access_token=${token}`;
    const response = await fetch(url, { signal: controller.signal });

    clearTimeout(timeoutId);

    if (!response.ok) {
      console.error(`[walking-paths] Directions returned ${response.status}`);
      return null;
    }

    const data = (await response.json()) as DirectionsResponse;
    return data.routes?.[0]?.geometry ?? null;
  } catch (error) {
    console.error(
      "[walking-paths] Failed to fetch route:",
      error instanceof Error ? error.message : error,
    );
    return null;
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function renderWalkingPaths(
  map: mapboxgl.Map,
  propertyLat: number,
  propertyLng: number,
  amenities: AmenityResult[],
  idPrefix: string,
): Promise<string[]> {
  if (!canAccessStyle(map)) {
    return [];
  }

  const nearest = [...amenities]
    .sort((left, right) => left.distance_meters - right.distance_meters)
    .slice(0, 3);
  const ids: string[] = [];

  const routes = await Promise.all(
    nearest.map(async (amenity, index) => ({
      amenity,
      geometry: await fetchWalkingRoute(
        propertyLat,
        propertyLng,
        amenity.lat,
        amenity.lng,
      ),
      index,
    })),
  );

  for (const { geometry, index } of routes) {
    if (!geometry) {
      continue;
    }

    const sourceId = `${idPrefix}-source-${index}`;
    const layerId = `${idPrefix}-line-${index}`;
    const feature: Feature<LineString> = {
      type: "Feature",
      properties: {},
      geometry,
    };

    if (!canAccessStyle(map)) {
      continue;
    }

    if (map.getLayer(layerId)) {
      map.removeLayer(layerId);
    }
    if (map.getSource(sourceId)) {
      map.removeSource(sourceId);
    }

    map.addSource(sourceId, {
      type: "geojson",
      data: feature,
    });

    map.addLayer({
      id: layerId,
      type: "line",
      source: sourceId,
      paint: {
        "line-color": "rgba(119,100,71,0.38)",
        "line-width": 2,
        "line-dasharray": [4, 3],
        "line-blur": 0.4,
      },
    });

    ids.push(sourceId);
  }

  return ids;
}

export function removeWalkingPaths(map: mapboxgl.Map, idPrefix: string): void {
  let style: ReturnType<mapboxgl.Map["getStyle"]>;

  try {
    style = map.getStyle();
  } catch {
    return;
  }

  for (const layer of style.layers ?? []) {
    if (layer.id.startsWith(`${idPrefix}-line-`)) {
      map.removeLayer(layer.id);
    }
  }

  for (const sourceId of Object.keys(style.sources ?? {})) {
    if (sourceId.startsWith(`${idPrefix}-source-`)) {
      map.removeSource(sourceId);
    }
  }
}
