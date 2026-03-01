"use client";

import type mapboxgl from "mapbox-gl";

const IRVINE_BUSINESS = { lat: 33.6600, lng: -117.8530 } as const;
const DRONE_START = { lat: 33.668, lng: -117.865 } as const;
const DRONE_PITCH = 100;
const DRONE_ZOOM = 15.2;
const FORWARD_SPEED = 0.000002;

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

  const rawDLat = IRVINE_BUSINESS.lat - DRONE_START.lat;
  const rawDLng = (IRVINE_BUSINESS.lng - DRONE_START.lng) * Math.cos((DRONE_START.lat * Math.PI) / 180);
  const bearing = (Math.atan2(rawDLng, rawDLat) * 180) / Math.PI;
  const bearingRad = (bearing * Math.PI) / 180;
  const dLat = Math.cos(bearingRad) * FORWARD_SPEED;
  const dLng = Math.sin(bearingRad) * FORWARD_SPEED;
  let lat = DRONE_START.lat;
  let lng = DRONE_START.lng;

  map.setConfigProperty("basemap", "lightPreset", "dawn");
  setDroneLabels(map, false);

  map.setTerrain(null);

  map.jumpTo({
    center: [lng, lat],
    pitch: DRONE_PITCH,
    zoom: DRONE_ZOOM,
    bearing,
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
    zoom: 15.2,
    pitch: 60,
    bearing: -30,
    duration: 3000,
    essential: true,
    curve: 1.4,
  });
}
