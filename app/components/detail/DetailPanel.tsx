"use client";

import { motion, AnimatePresence } from "framer-motion";
import type { ScoredProperty } from "@/lib/types";
import { RadarChart } from "@/app/components/detail/RadarChart";
import { StreetViewPhoto } from "@/app/components/detail/StreetViewPhoto";
import { GLOW_THRESHOLDS } from "@/lib/constants";

export interface DetailPanelProps {
  property: ScoredProperty | null;
  onClose?: () => void;
  onToggleOverlay?: (dimension: string) => void;
}

function GradeBadge({ grade }: { grade: string }) {
  const colors: Record<string, string> = {
    A: "bg-green-500/20 text-green-400 border-green-500/30",
    B: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
    C: "bg-amber-500/20 text-amber-400 border-amber-500/30",
    D: "bg-orange-500/20 text-orange-400 border-orange-500/30",
    F: "bg-red-500/20 text-red-400 border-red-500/30",
  };
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-bold border ${colors[grade] ?? colors.C}`}
    >
      {grade}
    </span>
  );
}

function ScoreRow({
  label,
  value,
  max = 10,
}: {
  label: string;
  value: number;
  max?: number;
}) {
  const pct = (value / max) * 100;
  let color = "bg-red-400";
  if (value >= GLOW_THRESHOLDS.great) color = "bg-green-400";
  else if (value >= GLOW_THRESHOLDS.decent) color = "bg-amber-400";
  return (
    <div className="flex items-center gap-2">
      <span className="text-xs text-[var(--text-secondary)] w-20 shrink-0">
        {label}
      </span>
      <div className="flex-1 h-1.5 rounded-full bg-[var(--bg-secondary)] overflow-hidden">
        <div
          className={`h-full rounded-full ${color} transition-all duration-500`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="text-xs text-[var(--text-primary)] w-6 text-right font-medium">
        {value}
      </span>
    </div>
  );
}

export function DetailPanel({
  property,
  onClose,
  onToggleOverlay,
}: DetailPanelProps) {
  return (
    <AnimatePresence>
      {property && (
        <motion.div
          initial={{ x: "100%", opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: "100%", opacity: 0 }}
          transition={{ type: "spring", damping: 25, stiffness: 200 }}
          className="absolute top-0 right-0 w-[380px] h-full z-20 bg-[var(--bg-primary)]/90 backdrop-blur-2xl border-l border-[var(--border-glass)] overflow-y-auto"
        >
          <div className="p-5 space-y-5">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-lg font-bold">
                  {property.property.address}
                </h2>
                <p className="text-sm text-[var(--text-secondary)] mt-0.5">
                  ${property.property.price.toLocaleString()} &middot;{" "}
                  {property.property.beds}bd / {property.property.baths}ba &middot;{" "}
                  {property.property.sqft.toLocaleString()} sqft
                </p>
              </div>
              <button
                onClick={onClose}
                className="text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors p-1"
              >
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>

            <div className="flex items-center gap-3">
              <div className="text-2xl font-bold text-[var(--text-primary)]">
                {property.overall_score.toFixed(1)}
              </div>
              <span className="text-sm text-[var(--text-muted)]">/ 10 overall</span>
            </div>

            {property.dimension_scores && (
              <>
                <RadarChart
                  scores={property.dimension_scores}
                  onDimensionClick={onToggleOverlay}
                />

                <div className="space-y-2">
                  <ScoreRow label="Transit" value={property.dimension_scores.transit} />
                  <ScoreRow label="Walkability" value={property.dimension_scores.walkability} />
                  <ScoreRow label="Schools" value={property.dimension_scores.schools} />
                  <ScoreRow label="Safety" value={property.dimension_scores.safety} />
                  <ScoreRow label="Noise" value={property.dimension_scores.noise} />
                  <ScoreRow label="Greenness" value={property.dimension_scores.greenness} />
                  <ScoreRow label="Value" value={property.dimension_scores.financial_health} />
                  <ScoreRow label="Climate" value={property.dimension_scores.climate_risk} />
                </div>
              </>
            )}

            {property.crime && (
              <div className="glass p-3 space-y-2">
                <h3 className="text-sm font-semibold">Safety Analysis</h3>
                <div className="flex items-center gap-2">
                  <GradeBadge grade={property.crime.safety_grade} />
                  <span className="text-xs text-[var(--text-secondary)]">
                    {property.crime.neighborhood}
                  </span>
                </div>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  Violent: {property.crime.violent_crime_rate}/100k &middot;
                  Property: {property.crime.property_crime_rate}/100k &middot;
                  vs. city: {property.crime.vs_city_avg} &middot;
                  vs. national: {property.crime.vs_national_avg}
                </p>
                {property.streetscape?.reasoning && (
                  <p className="text-xs text-[var(--text-muted)] italic">
                    Street view: &ldquo;{property.streetscape.reasoning}&rdquo;
                  </p>
                )}
              </div>
            )}

            {property.climate && (
              <div className="glass p-3 space-y-2">
                <h3 className="text-sm font-semibold">Climate Risk</h3>
                <p className="text-xs text-[var(--text-secondary)]">
                  <span
                    className={`font-medium ${
                      property.climate.risk_level === "minimal"
                        ? "text-green-400"
                        : property.climate.risk_level === "moderate"
                          ? "text-amber-400"
                          : "text-red-400"
                    }`}
                  >
                    {property.climate.risk_level.toUpperCase()}
                  </span>{" "}
                  &mdash; {property.climate.description}
                </p>
              </div>
            )}

            {property.valuation && (
              <div className="glass p-3 space-y-2">
                <h3 className="text-sm font-semibold">Valuation</h3>
                <div className="flex items-center gap-4 text-xs">
                  <div>
                    <span className="text-[var(--text-muted)]">Asking: </span>
                    <span className="font-medium">
                      ${property.valuation.asking_price_per_sqft}/sqft
                    </span>
                  </div>
                  <div>
                    <span className="text-[var(--text-muted)]">Area median: </span>
                    <span className="font-medium">
                      ${property.valuation.area_median_per_sqft}/sqft
                    </span>
                  </div>
                </div>
                <p className="text-xs text-[var(--text-secondary)]">
                  {property.valuation.assessment}
                </p>
              </div>
            )}

            {property.streetscape?.image_url && (
              <div>
                <h3 className="text-sm font-semibold mb-2">Street View</h3>
                <StreetViewPhoto
                  imageUrl={property.streetscape.image_url}
                  alt={`Street view of ${property.property.address}`}
                />
              </div>
            )}

            {property.nearby_amenities?.length > 0 && (
              <div className="glass p-3 space-y-2">
                <h3 className="text-sm font-semibold">Nearby Amenities</h3>
                <div className="space-y-1 max-h-40 overflow-y-auto">
                  {property.nearby_amenities.slice(0, 10).map((a, i) => (
                    <div
                      key={`${a.name}-${i}`}
                      className="flex items-center justify-between text-xs"
                    >
                      <span className="text-[var(--text-secondary)] truncate flex-1">
                        {a.name}
                      </span>
                      <span className="text-[var(--text-muted)] ml-2 shrink-0">
                        {a.distance_meters}m &middot;{" "}
                        <span className="capitalize">{a.type}</span>
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="glass p-3">
              <h3 className="text-sm font-semibold mb-1">AI Reasoning</h3>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                {property.ai_summary}
              </p>
            </div>

            <div className="text-xs text-[var(--text-muted)] text-center pb-4">
              Built {property.property.year_built} &middot;{" "}
              {property.property.property_type.replace(/_/g, " ")}
              {property.property.hoa_monthly > 0 &&
                ` · HOA $${property.property.hoa_monthly}/mo`}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
