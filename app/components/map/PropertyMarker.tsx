"use client";

import type { ScoredProperty } from "@/lib/types";

export interface PropertyMarkerProps {
  property: ScoredProperty;
  rank: number;
  isSelected?: boolean;
  onClick?: () => void;
}

export function PropertyMarker({
  property,
  rank,
  isSelected,
  onClick,
}: PropertyMarkerProps) {
  return (
    <div
      onClick={onClick}
      className={`cursor-pointer transition-transform duration-200 ${
        isSelected ? "scale-125 z-10" : "hover:scale-110"
      }`}
    >
      <div className="text-center">
        <div
          className={`inline-flex items-center justify-center w-8 h-8 rounded-full text-xs font-bold text-white ${
            property.overall_score >= 7.5
              ? rank === 1
                ? "bg-green-500 pulse-glow"
                : "bg-green-500 glow-green"
              : property.overall_score >= 5
                ? "bg-amber-500 glow-amber"
                : "bg-red-500 glow-red"
          }`}
        >
          {rank}
        </div>
        <div className="mt-0.5 text-[10px] font-medium text-white bg-black/60 rounded px-1 whitespace-nowrap">
          ${(property.property.price / 1000).toFixed(0)}k
        </div>
      </div>
    </div>
  );
}
