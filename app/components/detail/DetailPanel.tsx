"use client";

import { AnimatePresence, motion } from "framer-motion";
import { RadarChart } from "@/app/components/detail/RadarChart";
import { StreetViewPhoto } from "@/app/components/detail/StreetViewPhoto";
import {
  DIMENSION_LABELS,
  getScoreColor,
} from "@/app/components/detail/detail-metadata";
import type { ScoredProperty } from "@/lib/types";

export interface DetailPanelProps {
  property: ScoredProperty | null;
  onClose?: () => void;
  onToggleOverlay?: (dimension: string) => void;
  activeOverlays?: string[];
  onViewListing?: () => void;
}

export function DetailPanel({
  property,
  onClose,
  onToggleOverlay,
  activeOverlays = [],
  onViewListing,
}: DetailPanelProps) {
  return (
    <AnimatePresence>
      {property ? (
        <motion.div
          initial={{ x: "100%" }}
          animate={{ x: 0 }}
          exit={{ x: "100%" }}
          transition={{ type: "spring", damping: 25, stiffness: 200 }}
          className="fixed right-0 top-0 z-20 flex h-full w-[420px] max-w-[92vw] flex-col overflow-y-auto overscroll-contain border-l border-[rgba(119,100,71,0.14)] bg-[rgba(255,248,235,0.92)] backdrop-blur-2xl"
        >
          <button
            type="button"
            onClick={onClose}
            className="absolute right-4 top-4 z-10 rounded-full p-1.5 text-[var(--text-muted)] transition-colors hover:bg-[rgba(119,100,71,0.1)] hover:text-[var(--text-primary)]"
            aria-label="Close detail panel"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>

          <div className="sticky top-0 z-10 border-b border-[rgba(119,100,71,0.1)] bg-[rgba(255,248,235,0.94)] px-6 pb-4 pt-6 backdrop-blur-xl">
            <h2 className="pr-10 text-xl font-semibold leading-tight break-words text-[var(--text-primary)]">
              {property.property.address}
            </h2>
            <div className="mt-1 flex flex-wrap gap-3 text-sm text-[var(--text-secondary)]">
              <span className="font-medium text-[var(--text-primary)]">
                ${property.property.price.toLocaleString()}
              </span>
              <span>
                {property.property.beds}bd / {property.property.baths}ba
              </span>
              <span>{property.property.sqft.toLocaleString()} sqft</span>
            </div>
            <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-3 py-1 text-sm font-medium text-[var(--text-primary)]">
              Score: {property.overall_score.toFixed(1)}/10
            </div>
            {onViewListing ? (
              <button
                type="button"
                onClick={onViewListing}
                className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[rgba(119,100,71,0.14)] bg-[rgba(255,248,235,0.7)] px-3 py-2 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:bg-[rgba(255,248,235,1)] hover:text-[var(--text-primary)] sm:w-auto sm:justify-start sm:text-xs"
              >
                View Full Listing
              </button>
            ) : null}
          </div>

          <div className="border-b border-[rgba(119,100,71,0.1)] px-6 py-5">
            <RadarChart
              scores={property.dimension_scores}
              onDimensionClick={onToggleOverlay}
            />
          </div>

          <div className="border-b border-[rgba(119,100,71,0.1)] px-6 py-5">
            <h3 className="mb-2 text-xs font-medium uppercase tracking-[0.24em] text-[var(--text-muted)]">
              AI Analysis
            </h3>
            <p className="text-sm leading-relaxed break-words text-[var(--text-secondary)]">
              {property.ai_summary}
            </p>
            <p className="mt-3 text-sm leading-relaxed break-words text-[var(--text-secondary)]">
              {property.streetscape.reasoning}
            </p>
          </div>

          {property.streetscape.image_url ? (
            <div className="border-b border-[rgba(119,100,71,0.1)] px-6 py-5">
              <h3 className="mb-2 text-xs font-medium uppercase tracking-[0.24em] text-[var(--text-muted)]">
                Street View
              </h3>
              <StreetViewPhoto
                imageUrl={property.streetscape.image_url}
                alt={`Street view of ${property.property.address}`}
              />
            </div>
          ) : null}

          <div className="px-6 py-5">
            <h3 className="mb-3 text-xs font-medium uppercase tracking-[0.24em] text-[var(--text-muted)]">
              Score Breakdown
            </h3>
            <div className="space-y-2">
              {Object.entries(property.dimension_scores).map(([key, value]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => onToggleOverlay?.(key)}
                  className={`flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-[rgba(119,100,71,0.06)] ${
                    activeOverlays.includes(key)
                      ? "bg-[rgba(119,100,71,0.08)]"
                      : ""
                  }`}
                >
                  <span className="w-24 shrink-0 text-xs leading-snug text-[var(--text-muted)] sm:w-28">
                    {DIMENSION_LABELS[key] ?? key}
                  </span>
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-[rgba(119,100,71,0.08)]">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${(value / 10) * 100}%`,
                        backgroundColor: getScoreColor(value),
                      }}
                    />
                  </div>
                  <span className="w-8 text-right text-xs font-medium text-[var(--text-primary)]">
                    {value.toFixed(1)}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
