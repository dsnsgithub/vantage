"use client";

import { GLOW_THRESHOLDS } from "@/lib/constants";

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

function getColors(score: number): GlowColors {
  if (score >= GLOW_THRESHOLDS.great) {
    return {
      halo: "rgba(111,143,108,0.28)",
      core: "rgb(111,143,108)",
    };
  }
  if (score >= GLOW_THRESHOLDS.decent) {
    return {
      halo: "rgba(192,145,79,0.28)",
      core: "rgb(192,145,79)",
    };
  }
  return {
    halo: "rgba(185,114,91,0.28)",
    core: "rgb(185,114,91)",
  };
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
  wrapper.style.transform = isSelected ? "translateY(-2px)" : "translateY(0)";

  const haloSize = isSelected ? 68 : isTopPick ? 58 : 52;
  const haloElement = document.createElement("div");
  haloElement.style.position = "absolute";
  haloElement.style.width = `${haloSize}px`;
  haloElement.style.height = `${haloSize}px`;
  haloElement.style.borderRadius = "50%";
  haloElement.style.backgroundColor = halo;
  haloElement.style.opacity = isSelected ? "1" : "0.9";
  haloElement.style.transition = "all 0.3s ease";

  if (isTopPick) {
    haloElement.classList.add("pulse-glow");
  }

  if (isSelected) {
    const ringElement = document.createElement("div");
    ringElement.style.position = "absolute";
    ringElement.style.width = "44px";
    ringElement.style.height = "44px";
    ringElement.style.borderRadius = "50%";
    ringElement.style.border = "2px solid rgba(74, 56, 36, 0.24)";
    ringElement.style.backgroundColor = "rgba(255,248,235,0.36)";
    wrapper.appendChild(ringElement);
  }

  const coreSize = isSelected ? 38 : isTopPick ? 33 : 30;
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

  if (isTopPick) {
    const tagElement = document.createElement("div");
    tagElement.textContent = "Top Pick";
    tagElement.style.position = "absolute";
    tagElement.style.bottom = `${haloSize - 6}px`;
    tagElement.style.left = "50%";
    tagElement.style.transform = "translateX(-50%)";
    tagElement.style.borderRadius = "999px";
    tagElement.style.border = "1px solid rgba(111,143,108,0.2)";
    tagElement.style.backgroundColor = "rgba(255,248,235,0.94)";
    tagElement.style.padding = "3px 8px";
    tagElement.style.fontSize = "10px";
    tagElement.style.fontWeight = "700";
    tagElement.style.letterSpacing = "0.06em";
    tagElement.style.textTransform = "uppercase";
    tagElement.style.whiteSpace = "nowrap";
    tagElement.style.color = "rgb(81, 93, 64)";
    tagElement.style.boxShadow = "0 8px 16px rgba(80,60,30,0.12)";
    wrapper.appendChild(tagElement);
  }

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
