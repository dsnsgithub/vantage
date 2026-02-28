"use client";

import { useEffect, useRef, useCallback } from "react";

interface Dot {
  lat: number;
  lng: number;
  size: number;
  color: string;
  pulseSpeed: number;
  pulsePhase: number;
}

const DOT_COLORS = [
  "rgba(139, 92, 246, A)", // purple
  "rgba(74, 222, 128, A)", // green
  "rgba(251, 191, 36, A)", // amber
  "rgba(96, 165, 250, A)", // blue
  "rgba(139, 92, 246, A)", // purple
  "rgba(74, 222, 128, A)", // green
];

const CITY_COORDS: [number, number][] = [
  // North America
  [40.71, -74.01], [34.05, -118.24], [41.88, -87.63], [29.76, -95.37],
  [33.45, -112.07], [49.28, -123.12], [45.5, -73.57], [43.65, -79.38],
  [25.76, -80.19], [47.61, -122.33], [37.77, -122.42], [19.43, -99.13],
  [32.72, -117.16], [39.74, -104.99], [30.27, -97.74],
  // Europe
  [51.51, -0.13], [48.86, 2.35], [52.52, 13.41], [40.42, -3.7],
  [41.9, 12.5], [59.33, 18.07], [55.68, 12.57], [52.37, 4.9],
  [50.85, 4.35], [48.21, 16.37], [38.72, -9.14], [47.5, 19.04],
  [50.08, 14.44], [53.35, -6.26], [60.17, 24.94],
  // Asia
  [35.68, 139.69], [37.57, 126.98], [31.23, 121.47], [39.9, 116.4],
  [22.32, 114.17], [1.35, 103.82], [13.76, 100.5], [28.61, 77.21],
  [19.08, 72.88], [25.2, 55.27], [41.01, 28.98], [24.47, 54.37],
  [35.69, 51.39], [14.6, 120.98], [21.03, 105.85],
  // Africa
  [-33.93, 18.42], [-1.29, 36.82], [30.04, 31.24], [6.52, 3.38],
  [33.59, -7.59], [-6.17, 35.74], [9.02, 38.75], [5.56, -0.19],
  [14.72, -17.47], [-4.27, 15.28],
  // South America
  [-23.55, -46.63], [-34.6, -58.38], [-33.45, -70.67], [4.71, -74.07],
  [-12.05, -77.04], [10.48, -66.9], [-0.18, -78.47], [-15.78, -47.93],
  [-22.91, -43.17], [-3.12, -60.02],
  // Oceania
  [-33.87, 151.21], [-37.81, 144.96], [-41.29, 174.78], [-31.95, 115.86],
  [-27.47, 153.03],
];

function generateBuildingDots(): Dot[] {
  return CITY_COORDS.map(([latDeg, lngDeg], i) => ({
    lat: (latDeg * Math.PI) / 180,
    lng: (lngDeg * Math.PI) / 180,
    size: 1.2 + Math.random() * 1.8,
    color: DOT_COLORS[i % DOT_COLORS.length],
    pulseSpeed: 0.4 + Math.random() * 1.2,
    pulsePhase: Math.random() * Math.PI * 2,
  }));
}

// Simplified continent outlines (lat, lng in degrees)
const CONTINENTS: [number, number][][] = [
  // North America
  [
    [60, -140], [64, -170], [72, -170], [71, -155], [60, -148], [58, -137],
    [55, -130], [48, -125], [40, -124], [33, -117], [25, -110], [20, -105],
    [15, -92], [17, -88], [21, -87], [25, -81], [30, -81], [29, -85],
    [30, -88], [30, -90], [33, -94], [36, -95], [37, -89], [39, -76],
    [41, -72], [43, -70], [45, -67], [47, -68], [50, -60], [47, -53],
    [52, -56], [55, -60], [60, -65], [63, -70], [70, -80], [73, -85],
    [70, -100], [68, -110], [70, -130], [60, -140],
  ],
  // South America
  [
    [12, -72], [10, -61], [7, -60], [5, -52], [2, -50], [-2, -44],
    [-5, -35], [-10, -37], [-15, -39], [-18, -40], [-22, -41],
    [-25, -48], [-30, -51], [-33, -53], [-38, -57], [-41, -63],
    [-46, -67], [-50, -73], [-54, -69], [-52, -72], [-46, -75],
    [-40, -73], [-35, -72], [-30, -71], [-25, -70], [-18, -70],
    [-15, -75], [-10, -77], [-5, -80], [0, -80], [5, -77], [9, -76],
    [12, -72],
  ],
  // Europe
  [
    [36, -9], [37, -2], [39, 0], [43, 3], [44, 8], [46, 14], [42, 15],
    [40, 20], [38, 24], [36, 28], [41, 29], [43, 28], [46, 30],
    [48, 32], [50, 30], [52, 24], [54, 20], [55, 14], [58, 12],
    [58, 6], [56, 8], [54, 9], [53, 5], [52, 4], [51, 2], [49, -2],
    [48, -5], [44, -8], [43, -9], [38, -9], [36, -9],
  ],
  // Scandinavia
  [
    [56, 12], [58, 16], [60, 18], [63, 18], [66, 15], [68, 16],
    [70, 26], [72, 28], [71, 30], [68, 28], [64, 28], [62, 30],
    [60, 28], [60, 24], [62, 22], [60, 18], [56, 16], [56, 12],
  ],
  // Africa
  [
    [35, -5], [37, 10], [33, 12], [30, 32], [22, 37], [15, 42],
    [12, 44], [12, 50], [2, 42], [-2, 41], [-8, 40], [-12, 40],
    [-15, 36], [-20, 35], [-25, 33], [-34, 18], [-34, 26],
    [-30, 30], [-25, 32], [-34, 26], [-34, 18], [-32, 18],
    [-20, 13], [-18, 12], [-10, 14], [-5, 12], [5, 2],
    [5, -5], [0, -2], [5, -8], [10, -15], [15, -17], [20, -17],
    [25, -15], [30, -10], [35, -5],
  ],
  // Asia (main mass)
  [
    [42, 28], [43, 40], [38, 44], [30, 48], [25, 56], [22, 60],
    [25, 62], [25, 66], [28, 68], [30, 67], [35, 70], [37, 72],
    [40, 68], [45, 60], [50, 55], [55, 60], [58, 60], [60, 65],
    [63, 75], [65, 78], [68, 80], [70, 90], [72, 105], [72, 130],
    [70, 140], [65, 140], [60, 150], [55, 137], [50, 130], [48, 135],
    [45, 132], [40, 130], [35, 128], [35, 120], [30, 120], [25, 110],
    [22, 105], [20, 107], [15, 108], [10, 106], [5, 103], [1, 104],
    [5, 97], [8, 98], [15, 100], [20, 100], [22, 97], [15, 80],
    [10, 77], [8, 77], [20, 73], [23, 70], [25, 68], [26, 60],
    [30, 48], [38, 36], [41, 32], [42, 28],
  ],
  // Australia
  [
    [-12, 130], [-14, 127], [-20, 118], [-22, 114], [-28, 114],
    [-34, 115], [-35, 117], [-34, 136], [-37, 140], [-39, 146],
    [-38, 148], [-34, 151], [-28, 153], [-24, 152], [-20, 148],
    [-16, 145], [-13, 136], [-12, 133], [-12, 130],
  ],
];

const CONTINENTS_RAD = CONTINENTS.map((cont) =>
  cont.map(([lat, lng]) => [(lat * Math.PI) / 180, (lng * Math.PI) / 180] as [number, number])
);

function project(
  lat: number,
  lng: number,
  rot: number,
  r: number,
  cx: number,
  cy: number
): { x: number; y: number; z: number } {
  const rl = lng + rot;
  return {
    x: cx + r * Math.cos(lat) * Math.sin(rl),
    y: cy - r * Math.sin(lat),
    z: Math.cos(lat) * Math.cos(rl),
  };
}

export function GlobeAnimation() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animRef = useRef<number>(0);
  const dotsRef = useRef<Dot[]>([]);

  const setupCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const parent = canvas.parentElement;
    if (!parent) return null;

    const w = parent.clientWidth;
    const h = parent.clientHeight;
    const dpr = window.devicePixelRatio || 1;

    canvas.width = w * dpr;
    canvas.height = h * dpr;
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;

    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    return { ctx, w, h };
  }, []);

  useEffect(() => {
    if (dotsRef.current.length === 0) {
      dotsRef.current = generateBuildingDots();
    }

    let setup = setupCanvas();
    if (!setup) return;

    const onResize = () => {
      setup = setupCanvas();
    };
    window.addEventListener("resize", onResize);

    function draw(time: number) {
      if (!setup) return;
      const { ctx, w, h } = setup;

      const radius = Math.max(w, 600) * 0.55;
      const cx = w / 2;
      const cy = h + radius * 0.32;
      const rot = time * 0.00012;

      ctx.clearRect(0, 0, w, h);

      // atmosphere
      const atmosGrad = ctx.createRadialGradient(cx, cy, radius * 0.7, cx, cy, radius * 1.25);
      atmosGrad.addColorStop(0, "rgba(139, 92, 246, 0.07)");
      atmosGrad.addColorStop(0.6, "rgba(139, 92, 246, 0.025)");
      atmosGrad.addColorStop(1, "rgba(139, 92, 246, 0)");
      ctx.fillStyle = atmosGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 1.25, 0, Math.PI * 2);
      ctx.fill();

      // globe body
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.clip();

      const globeGrad = ctx.createRadialGradient(
        cx - radius * 0.2, cy - radius * 0.5, 0,
        cx, cy, radius
      );
      globeGrad.addColorStop(0, "rgba(25, 18, 45, 0.7)");
      globeGrad.addColorStop(1, "rgba(8, 8, 14, 0.95)");
      ctx.fillStyle = globeGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fill();

      // grid
      const latCount = 12;
      const lngCount = 24;

      ctx.strokeStyle = "rgba(139, 92, 246, 0.06)";
      ctx.lineWidth = 0.6;

      for (let i = 1; i < latCount; i++) {
        const lat = ((i / latCount) - 0.5) * Math.PI;
        const lr = radius * Math.cos(lat);
        const ly = cy - radius * Math.sin(lat);
        if (lr > 0 && ly < h + 10) {
          ctx.beginPath();
          ctx.ellipse(cx, ly, lr, Math.max(1, lr * 0.08), 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      for (let i = 0; i < lngCount; i++) {
        const lng = (i / lngCount) * Math.PI * 2;
        ctx.beginPath();
        let started = false;
        for (let j = 0; j <= 80; j++) {
          const lat = ((j / 80) - 0.5) * Math.PI;
          const p = project(lat, lng, rot, radius, cx, cy);
          if (p.z < -0.02) { started = false; continue; }
          if (p.y > h + 5) { started = false; continue; }
          if (!started) { ctx.moveTo(p.x, p.y); started = true; }
          else ctx.lineTo(p.x, p.y);
        }
        ctx.stroke();
      }

      // continents
      for (const cont of CONTINENTS_RAD) {
        const projected = cont.map(([lat, lng]) => project(lat, lng, rot, radius, cx, cy));
        const frontPoints = projected.filter((p) => p.z > -0.15);
        if (frontPoints.length < 3) continue;

        ctx.beginPath();
        let started = false;
        for (const p of projected) {
          if (p.z < -0.15) { started = false; continue; }
          if (!started) { ctx.moveTo(p.x, p.y); started = true; }
          else ctx.lineTo(p.x, p.y);
        }
        ctx.closePath();

        ctx.fillStyle = "rgba(139, 92, 246, 0.08)";
        ctx.fill();
        ctx.strokeStyle = "rgba(139, 92, 246, 0.18)";
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }

      // building dots
      const dots = dotsRef.current;
      const projected = dots.map((d) => ({
        ...d,
        ...project(d.lat, d.lng, rot, radius, cx, cy),
      }));
      projected.sort((a, b) => a.z - b.z);

      for (const dot of projected) {
        if (dot.z < -0.08 || dot.y > h + 5) continue;

        const vis = Math.max(0, (dot.z + 0.08) / 1.08);
        const pulse = 0.5 + 0.5 * Math.sin(time * 0.001 * dot.pulseSpeed + dot.pulsePhase);
        const alpha = vis * pulse;
        const sz = dot.size * (0.4 + vis * 0.6);

        // outer glow
        const g = ctx.createRadialGradient(dot.x, dot.y, 0, dot.x, dot.y, sz * 6);
        g.addColorStop(0, dot.color.replace("A", String(alpha * 0.35)));
        g.addColorStop(1, dot.color.replace("A", "0"));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(dot.x, dot.y, sz * 6, 0, Math.PI * 2);
        ctx.fill();

        // core
        ctx.fillStyle = dot.color.replace("A", String(alpha));
        ctx.beginPath();
        ctx.arc(dot.x, dot.y, sz, 0, Math.PI * 2);
        ctx.fill();

        // bright center
        ctx.fillStyle = `rgba(255,255,255,${alpha * 0.8})`;
        ctx.beginPath();
        ctx.arc(dot.x, dot.y, sz * 0.35, 0, Math.PI * 2);
        ctx.fill();
      }

      // highlight
      const hl = ctx.createRadialGradient(
        cx - radius * 0.2, cy - radius * 0.6, 0,
        cx - radius * 0.2, cy - radius * 0.6, radius * 0.5
      );
      hl.addColorStop(0, "rgba(255,255,255,0.025)");
      hl.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = hl;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();

      // rim glow
      ctx.strokeStyle = "rgba(139, 92, 246, 0.12)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.stroke();

      // bottom edge fade
      const fadeH = 80;
      const fadeGrad = ctx.createLinearGradient(0, h - fadeH, 0, h);
      fadeGrad.addColorStop(0, "rgba(10, 10, 15, 0)");
      fadeGrad.addColorStop(1, "rgba(10, 10, 15, 1)");
      ctx.fillStyle = fadeGrad;
      ctx.fillRect(0, h - fadeH, w, fadeH);

      animRef.current = requestAnimationFrame(draw);
    }

    animRef.current = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(animRef.current);
      window.removeEventListener("resize", onResize);
    };
  }, [setupCanvas]);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 w-full h-full pointer-events-none select-none"
    />
  );
}
