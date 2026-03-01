"use client";

import { GLOW_THRESHOLDS } from "@/lib/constants";
import type { ScoredProperty } from "@/lib/types";

export interface ResultCardProps {
  property: ScoredProperty;
  rank: number;
  isSelected: boolean;
  onSelect: () => void;
}

function getScoreColor(score: number): string {
  if (score >= GLOW_THRESHOLDS.great) {
    return "rgb(111,143,108)";
  }

  if (score >= GLOW_THRESHOLDS.decent) {
    return "rgb(192,145,79)";
  }

  return "rgb(185,114,91)";
}

export function ResultCard({
  property,
  rank,
  isSelected,
  onSelect,
}: ResultCardProps) {
  const { property: listing, overall_score: overallScore, ai_summary: aiSummary } =
    property;
  const scoreColor = getScoreColor(overallScore);

  return (
    <button
      type="button"
      onClick={onSelect}
      className={`w-full rounded-2xl border px-4 py-3 text-left transition-all duration-200 ${
        isSelected
          ? "border-[var(--accent)] bg-[rgba(221,201,164,0.32)] shadow-[0_10px_26px_rgba(120,96,63,0.1)]"
          : "border-[rgba(119,100,71,0.1)] bg-[rgba(255,248,235,0.52)] hover:-translate-y-0.5 hover:bg-[rgba(255,248,235,0.82)] hover:shadow-[0_10px_26px_rgba(120,96,63,0.1)]"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <span
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
            style={{ backgroundColor: scoreColor }}
          >
            {rank}
          </span>
          <div>
            <p className="text-sm font-medium leading-snug text-[var(--text-primary)]">
              {listing.address.split(",")[0]}
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              {listing.property_type.replace("_", " ")}
            </p>
          </div>
        </div>
        <span className="shrink-0 text-sm font-semibold text-[var(--text-primary)]">
          ${listing.price.toLocaleString()}
        </span>
      </div>

      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-[var(--text-muted)]">
        <span>
          {listing.beds}bd / {listing.baths}ba
        </span>
        <span>{listing.sqft.toLocaleString()} sqft</span>
        <span>{overallScore.toFixed(1)}/10 match</span>
      </div>

      <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[rgba(119,100,71,0.08)]">
        <div
          className="h-full rounded-full transition-all duration-300"
          style={{
            width: `${(overallScore / 10) * 100}%`,
            backgroundColor: scoreColor,
          }}
        />
      </div>

      <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
        {aiSummary}
      </p>
    </button>
  );
}
