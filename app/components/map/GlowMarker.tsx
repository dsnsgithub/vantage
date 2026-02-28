"use client";

import { GLOW_THRESHOLDS } from "@/lib/constants";

export interface GlowMarkerProps {
  score: number;
  rank: number;
  isTopPick?: boolean;
  onClick?: () => void;
  isSelected?: boolean;
}

export function GlowMarker({
  score,
  rank,
  isTopPick,
  onClick,
  isSelected,
}: GlowMarkerProps) {
  let glowClass = "glow-red";
  let bgColor = "bg-red-500";
  if (score >= GLOW_THRESHOLDS.great) {
    glowClass = isTopPick ? "pulse-glow" : "glow-green";
    bgColor = "bg-green-500";
  } else if (score >= GLOW_THRESHOLDS.decent) {
    glowClass = "glow-amber";
    bgColor = "bg-amber-500";
  }

  return (
    <button
      onClick={onClick}
      className={`relative flex items-center justify-center w-8 h-8 rounded-full cursor-pointer transition-transform duration-200 hover:scale-110 ${glowClass} ${bgColor} ${
        isSelected ? "ring-2 ring-white scale-110" : ""
      }`}
    >
      <span className="text-xs font-bold text-white drop-shadow-md">
        {rank}
      </span>
    </button>
  );
}
