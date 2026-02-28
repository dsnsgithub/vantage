"use client";

import { GLOW_THRESHOLDS } from "@/lib/constants";
import type { ScoredProperty } from "@/lib/types";

export interface PropertyMarkerProps {
  property: ScoredProperty;
  rank: number;
  isSelected?: boolean;
  onClick?: () => void;
}

export function createMarkerElement(
  score: number,
  rank: number,
  isSelected: boolean = false,
): HTMLDivElement {
  const element = document.createElement("div");
  const size = isSelected ? 44 : 36;
  const backgroundColor =
    score >= GLOW_THRESHOLDS.great
      ? "rgb(111, 143, 108)"
      : score >= GLOW_THRESHOLDS.decent
        ? "rgb(192, 145, 79)"
        : "rgb(185, 114, 91)";

  element.style.width = `${size}px`;
  element.style.height = `${size}px`;
  element.style.borderRadius = "999px";
  element.style.backgroundColor = backgroundColor;
  element.style.display = "flex";
  element.style.alignItems = "center";
  element.style.justifyContent = "center";
  element.style.color = "rgba(255,248,235,0.98)";
  element.style.fontWeight = "700";
  element.style.fontSize = "14px";
  element.style.cursor = "pointer";
  element.style.border = isSelected
    ? "3px solid rgba(255,248,235,0.95)"
    : "2px solid rgba(255,248,235,0.65)";
  element.style.boxShadow = "0 10px 20px rgba(98,73,47,0.18)";
  element.style.transition = "transform 0.2s ease, border-color 0.2s ease";
  element.textContent = String(rank);

  if (rank === 1) {
    element.classList.add("pulse-glow");
  }

  return element;
}

export function PropertyMarker({
  property,
  rank,
  isSelected,
  onClick,
}: PropertyMarkerProps) {
  void property;
  void rank;
  void isSelected;
  void onClick;

  return <div data-component="PropertyMarker" />;
}
