import type mapboxgl from "mapbox-gl";

const USER_INTERACTION_COOLDOWN_MS = 1500;
const MIN_CAMERA_DURATION_MS = 800;
const MAX_CAMERA_DURATION_MS = 2600;
const MAX_CAMERA_ZOOM = 16.6;
const MIN_CAMERA_ZOOM = 10.5;
const MAX_CAMERA_PITCH = 72;
const MIN_CAMERA_PITCH = 0;

type FlyToOptions = Parameters<mapboxgl.Map["flyTo"]>[0];
type EaseToOptions = Parameters<mapboxgl.Map["easeTo"]>[0];
type FitBoundsOptions = NonNullable<Parameters<mapboxgl.Map["fitBounds"]>[1]>;

function round(value: number): number {
  return Number(value.toFixed(4));
}

function getCenterSignature(center?: mapboxgl.LngLatLike): string {
  if (!center) {
    return "center:none";
  }

  if (Array.isArray(center)) {
    return `center:${round(center[0])},${round(center[1])}`;
  }

  const longitude = "lng" in center ? center.lng : center.lon;
  return `center:${round(longitude)},${round(center.lat)}`;
}

function clampCameraOptions<T extends FlyToOptions | EaseToOptions>(options: T): T {
  return {
    ...options,
    duration:
      options.duration == null
        ? undefined
        : Math.min(
            MAX_CAMERA_DURATION_MS,
            Math.max(MIN_CAMERA_DURATION_MS, options.duration),
          ),
    zoom:
      options.zoom == null
        ? undefined
        : Math.min(MAX_CAMERA_ZOOM, Math.max(MIN_CAMERA_ZOOM, options.zoom)),
    pitch:
      options.pitch == null
        ? undefined
        : Math.min(MAX_CAMERA_PITCH, Math.max(MIN_CAMERA_PITCH, options.pitch)),
  };
}

function getMoveSignature(
  type: "flyTo" | "easeTo" | "fitBounds",
  payload: string,
  zoom?: number,
  pitch?: number,
  bearing?: number,
): string {
  return [
    type,
    payload,
    zoom == null ? "zoom:none" : `zoom:${round(zoom)}`,
    pitch == null ? "pitch:none" : `pitch:${round(pitch)}`,
    bearing == null ? "bearing:none" : `bearing:${round(bearing)}`,
  ].join("|");
}

export interface CameraGuards {
  teardown: () => void;
}

export function installMapCameraGuards(map: mapboxgl.Map): CameraGuards {
  const originalFlyTo = map.flyTo.bind(map);
  const originalEaseTo = map.easeTo.bind(map);
  const originalFitBounds = map.fitBounds.bind(map);

  let lastUserInteractionAt = 0;
  let lastMoveSignature: string | null = null;

  const markUserInteraction = () => {
    lastUserInteractionAt = Date.now();
    map.stop();
  };

  const hasRecentUserInteraction = () =>
    Date.now() - lastUserInteractionAt < USER_INTERACTION_COOLDOWN_MS;

  const interactionHandlers = [
    "dragstart",
    "zoomstart",
    "rotatestart",
    "pitchstart",
  ] as const;

  interactionHandlers.forEach((eventName) => {
    map.on(eventName, markUserInteraction);
  });

  map.flyTo = ((options: FlyToOptions) => {
    const nextOptions = clampCameraOptions(options);
    const signature = getMoveSignature(
      "flyTo",
      getCenterSignature(nextOptions.center),
      nextOptions.zoom,
      nextOptions.pitch,
      nextOptions.bearing,
    );

    if (hasRecentUserInteraction() || signature === lastMoveSignature) {
      return map;
    }

    lastMoveSignature = signature;
    return originalFlyTo(nextOptions);
  }) as typeof map.flyTo;

  map.easeTo = ((options: EaseToOptions) => {
    const nextOptions = clampCameraOptions(options);
    const signature = getMoveSignature(
      "easeTo",
      getCenterSignature(nextOptions.center),
      nextOptions.zoom,
      nextOptions.pitch,
      nextOptions.bearing,
    );

    if (hasRecentUserInteraction() || signature === lastMoveSignature) {
      return map;
    }

    lastMoveSignature = signature;
    return originalEaseTo(nextOptions);
  }) as typeof map.easeTo;

  map.fitBounds = ((
    bounds: mapboxgl.LngLatBoundsLike,
    options: FitBoundsOptions = {},
  ) => {
    const signature = getMoveSignature(
      "fitBounds",
      `bounds:${JSON.stringify(bounds)}`,
      options.maxZoom,
      options.pitch,
      options.bearing,
    );

    if (hasRecentUserInteraction() || signature === lastMoveSignature) {
      return map;
    }

    lastMoveSignature = signature;
    return originalFitBounds(bounds, {
      ...options,
      duration:
        options.duration == null
          ? undefined
          : Math.min(
              MAX_CAMERA_DURATION_MS,
              Math.max(MIN_CAMERA_DURATION_MS, options.duration),
            ),
      maxZoom:
        options.maxZoom == null
          ? undefined
          : Math.min(MAX_CAMERA_ZOOM, Math.max(MIN_CAMERA_ZOOM, options.maxZoom)),
      pitch:
        options.pitch == null
          ? undefined
          : Math.min(MAX_CAMERA_PITCH, Math.max(MIN_CAMERA_PITCH, options.pitch)),
    });
  }) as typeof map.fitBounds;

  return {
    teardown: () => {
      interactionHandlers.forEach((eventName) => {
        map.off(eventName, markUserInteraction);
      });
      map.flyTo = originalFlyTo;
      map.easeTo = originalEaseTo;
      map.fitBounds = originalFitBounds;
    },
  };
}
