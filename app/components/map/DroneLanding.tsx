"use client";

import type mapboxgl from "mapbox-gl";

const UCI_CAMPUS = { lat: 33.6405, lng: -117.8443 } as const;
const DRONE_BEARING = 135;
const DRONE_PITCH = 80;
const DRONE_ZOOM = 16.8;
const FORWARD_SPEED = 0.000004;

function setDroneLabels(map: mapboxgl.Map, enabled: boolean): void {
  const toggles = [
    "showPointOfInterestLabels",
    "showTransitLabels",
    "showPlaceLabels",
    "showRoadLabels",
    "showPedestrianRoads",
  ] as const;

  toggles.forEach((toggle) => {
    try {
      map.setConfigProperty("basemap", toggle, enabled);
    } catch {
      /* Standard style config may not support all toggles */
    }
  });
}

export function startDroneMode(map: mapboxgl.Map): () => void {
  let running = true;
  let animationId: number | null = null;

  const bearingRad = (DRONE_BEARING * Math.PI) / 180;
  const dLat = Math.cos(bearingRad) * FORWARD_SPEED;
  const dLng = Math.sin(bearingRad) * FORWARD_SPEED;
  let lat = UCI_CAMPUS.lat;
  let lng = UCI_CAMPUS.lng;

  map.setConfigProperty("basemap", "lightPreset", "dawn");
  setDroneLabels(map, false);

  map.setTerrain(null);

  map.jumpTo({
    center: [lng, lat],
    pitch: DRONE_PITCH,
    zoom: DRONE_ZOOM,
    bearing: DRONE_BEARING,
  });

  const animate = () => {
    if (!running) return;
    lat += dLat;
    lng += dLng;
    map.setCenter([lng, lat]);
    animationId = requestAnimationFrame(animate);
  };

  const timerId = window.setTimeout(() => {
    if (running) animate();
  }, 300);

  return () => {
    running = false;
    window.clearTimeout(timerId);
    if (animationId !== null) cancelAnimationFrame(animationId);
  };
}

export function flyToProperty(
  map: mapboxgl.Map,
  lat: number,
  lng: number,
): void {
  setDroneLabels(map, true);
  map.setConfigProperty("basemap", "lightPreset", "dawn");

  if (map.getSource("mapbox-dem")) {
    map.setTerrain({ source: "mapbox-dem", exaggeration: 1.2 });
  }

  map.flyTo({
    center: [lng, lat],
    zoom: 16.5,
    pitch: 65,
    bearing: -30,
    duration: 3000,
    essential: true,
    curve: 1.4,
  });
}
