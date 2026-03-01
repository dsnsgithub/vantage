"use client";

import type mapboxgl from "mapbox-gl";

export interface DroneConfig {
  pitch: number;
  zoom: number;
  bearingSpeed: number;
}

const DEFAULT_CENTER = {
  lat: 33.6846,
  lng: -117.8265,
} as const;

const DEFAULT_LIGHT_PRESET = "dawn";
const DEFAULT_CONFIG: DroneConfig = {
  pitch: 72,
  zoom: 14.5,
  bearingSpeed: 0.01,
};

function setDroneLabels(map: mapboxgl.Map, enabled: boolean): void {
  const toggles = [
    "showPointOfInterestLabels",
    "showTransitLabels",
    "showPlaceLabels",
    "showRoadLabels",
  ] as const;

  toggles.forEach((toggle) => {
    map.setConfigProperty("basemap", toggle, enabled);
  });
}

export function startDroneMode(
  map: mapboxgl.Map,
  config: DroneConfig = DEFAULT_CONFIG,
): () => void {
  let bearing = map.getBearing();
  let animationId: number | null = null;
  let running = true;

  map.setConfigProperty("basemap", "lightPreset", DEFAULT_LIGHT_PRESET);
  setDroneLabels(map, false);

  map.easeTo({
    center: [DEFAULT_CENTER.lng, DEFAULT_CENTER.lat],
    pitch: config.pitch,
    zoom: config.zoom,
    bearing,
    duration: 2000,
  });

  const animate = () => {
    if (!running) {
      return;
    }

    bearing += config.bearingSpeed;
    map.setBearing(bearing);
    animationId = requestAnimationFrame(animate);
  };

  const timerId = window.setTimeout(() => {
    if (running) {
      animate();
    }
  }, 2200);

  return () => {
    running = false;
    window.clearTimeout(timerId);

    if (animationId !== null) {
      cancelAnimationFrame(animationId);
    }
  };
}

export function stopDroneMode(
  map: mapboxgl.Map,
  targetBounds: mapboxgl.LngLatBounds,
): void {
  setDroneLabels(map, true);

  map.fitBounds(targetBounds, {
    padding: 60,
    maxZoom: 14,
    pitch: 60,
    bearing: -30,
    duration: 2500,
    essential: true,
  });
}
