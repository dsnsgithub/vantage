"use client";

import { SCORE_COLORS } from "@/lib/constants";
import type { PreferenceChip } from "@/lib/types";

export interface PreferenceChipsProps {
  chips: PreferenceChip[];
}

const CHIP_COLORS = {
  high: SCORE_COLORS.great,
  medium: SCORE_COLORS.decent,
  low: SCORE_COLORS.low,
} as const;

export function PreferenceChips({ chips }: PreferenceChipsProps) {
  if (chips.length === 0) {
    return null;
  }

  return (
    <div className="flex flex-wrap gap-2">
      {chips.map((chip) => (
        <span
          key={`${chip.label}-${chip.dimension}`}
          title={`${chip.label}: ${chip.score} match for ${chip.dimension.replace("_", " ")}`}
          className="inline-flex items-center gap-1.5 rounded-full border border-[rgba(119,100,71,0.12)] bg-[rgba(255,248,235,0.72)] px-3 py-1 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:bg-[rgba(255,248,235,0.92)]"
        >
          <span
            className="h-2 w-2 rounded-full"
            style={{ backgroundColor: CHIP_COLORS[chip.score] }}
          />
          {chip.label}
        </span>
      ))}
    </div>
  );
}
