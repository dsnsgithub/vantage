"use client";

import { GLOW_THRESHOLDS, SCORE_COLORS } from "@/lib/constants";

export interface GlowMarkerProps {
  score: number;
  rank: number;
  isTopPick?: boolean;
  onClick?: () => void;
}

interface GlowColors {
  halo: string;
  core: string;
}

const HALO_OPACITY = 0.28;

function getColors(score: number): GlowColors {
  if (score >= GLOW_THRESHOLDS.great) {
    return { halo: `rgba(116,150,113,${HALO_OPACITY})`, core: SCORE_COLORS.great };
  }
  if (score >= GLOW_THRESHOLDS.decent) {
    return { halo: `rgba(208,172,108,${HALO_OPACITY})`, core: SCORE_COLORS.decent };
  }
  return { halo: `rgba(202,124,104,${HALO_OPACITY})`, core: SCORE_COLORS.low };
}

export function createGlowMarkerElement(
  score: number,
  rank: number,
  isTopPick: boolean = false,
  isSelected: boolean = false,
): HTMLDivElement {
  const { halo, core } = getColors(score);
  const wrapper = document.createElement("div");
  wrapper.style.position = "relative";
  wrapper.style.display = "flex";
  wrapper.style.alignItems = "center";
  wrapper.style.justifyContent = "center";
  wrapper.style.cursor = "pointer";

  const haloSize = isSelected ? 60 : 52;
  const haloElement = document.createElement("div");
  haloElement.style.position = "absolute";
  haloElement.style.width = `${haloSize}px`;
  haloElement.style.height = `${haloSize}px`;
  haloElement.style.borderRadius = "50%";
  haloElement.style.backgroundColor = halo;
  haloElement.style.transition = "all 0.3s ease";

  if (isTopPick) {
    haloElement.classList.add("pulse-glow");
  }

  const coreSize = isSelected ? 36 : 30;
  const coreElement = document.createElement("div");
  coreElement.style.position = "relative";
  coreElement.style.width = `${coreSize}px`;
  coreElement.style.height = `${coreSize}px`;
  coreElement.style.borderRadius = "50%";
  coreElement.style.backgroundColor = core;
  coreElement.style.display = "flex";
  coreElement.style.alignItems = "center";
  coreElement.style.justifyContent = "center";
  coreElement.style.color = "white";
  coreElement.style.fontWeight = "700";
  coreElement.style.fontSize = "13px";
  coreElement.style.border = isSelected
    ? "2.5px solid rgba(255,248,235,0.95)"
    : "2px solid rgba(255,248,235,0.6)";
  coreElement.style.boxShadow = "0 10px 24px rgba(98,73,47,0.16)";
  coreElement.style.transition = "all 0.2s ease";
  coreElement.textContent = String(rank);

  wrapper.appendChild(haloElement);
  wrapper.appendChild(coreElement);
  wrapper.style.width = `${haloSize}px`;
  wrapper.style.height = `${haloSize}px`;

  return wrapper;
}

export function GlowMarker({
  score,
  rank,
  isTopPick,
  onClick,
}: GlowMarkerProps) {
  void score;
  void rank;
  void isTopPick;
  void onClick;

  return <div data-component="GlowMarker" />;
}
