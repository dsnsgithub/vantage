"use client";

import { useEffect, useRef } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";

export interface CitySceneProps {
  startLng?: number;
  startLat?: number;
  bearing?: number;
  pitch?: number;
  zoom?: number;
  lightPreset?: string;
  panSpeed?: number;
}

const DEFAULTS = {
  startLng: -117.831,
  startLat: 33.680,
  bearing: 30,
  pitch: 78,
  zoom: 16.2,
  lightPreset: "dawn",
  panSpeed: 0.0000001,
};

export function CityScene({
  startLng = DEFAULTS.startLng,
  startLat = DEFAULTS.startLat,
  bearing = DEFAULTS.bearing,
  pitch = DEFAULTS.pitch,
  zoom = DEFAULTS.zoom,
  lightPreset = DEFAULTS.lightPreset,
  panSpeed = DEFAULTS.panSpeed,
}: CitySceneProps = {}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const animRef = useRef<number>(0);
  const startTime = useRef<number>(0);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
    if (!token) return;

    mapboxgl.accessToken = token;

    const bearingRad = (bearing * Math.PI) / 180;
    const dLng = Math.sin(bearingRad) * panSpeed;
    const dLat = Math.cos(bearingRad) * panSpeed;

    const map = new mapboxgl.Map({
      container: containerRef.current,
      style: "mapbox://styles/mapbox/standard",
      center: [startLng, startLat],
      zoom,
      pitch,
      bearing,
      antialias: true,
      interactive: false,
      attributionControl: false,
      fadeDuration: 0,
    });

    mapRef.current = map;

    map.on("style.load", () => {
      map.setConfigProperty("basemap", "lightPreset", lightPreset);
      map.setConfigProperty("basemap", "showPointOfInterestLabels", false);
      map.setConfigProperty("basemap", "showTransitLabels", false);
      map.setConfigProperty("basemap", "showPlaceLabels", false);
      map.setConfigProperty("basemap", "showRoadLabels", false);
      map.setConfigProperty("basemap", "showPedestrianRoads", false);
    });

    map.once("idle", () => {
      startTime.current = performance.now();
      animate();
    });

    function animate() {
      if (!mapRef.current) return;
      const elapsed = performance.now() - startTime.current;

      const lng = startLng + dLng * elapsed;
      const lat = startLat + dLat * elapsed;

      mapRef.current.setCenter([lng, lat]);

      animRef.current = requestAnimationFrame(animate);
    }

    return () => {
      cancelAnimationFrame(animRef.current);
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, [startLng, startLat, bearing, pitch, zoom, lightPreset, panSpeed]);

  return (
    <>
      <style>{`
        .mapboxgl-ctrl-logo, .mapboxgl-ctrl-attrib { display: none !important; }
      `}</style>
      <div ref={containerRef} className="absolute inset-0 w-full h-full" />
    </>
  );
}
