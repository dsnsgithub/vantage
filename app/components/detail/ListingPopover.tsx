"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect } from "react";
import { StreetViewPhoto } from "@/app/components/detail/StreetViewPhoto";
import type { ScoredProperty } from "@/lib/types";

export interface ListingPopoverProps {
  property: ScoredProperty | null;
  onClose: () => void;
}

interface StatProps {
  label: string;
  value: string;
}

function Stat({ label, value }: StatProps) {
  return (
    <div className="rounded-lg bg-[rgba(119,100,71,0.05)] px-3 py-2 text-center">
      <p className="text-xs text-[var(--text-muted)]">{label}</p>
      <p className="mt-0.5 text-sm font-medium capitalize text-[var(--text-primary)]">
        {value}
      </p>
    </div>
  );
}

export function ListingPopover({ property, onClose }: ListingPopoverProps) {
  useEffect(() => {
    if (!property) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [property]);

  if (!property) {
    return null;
  }

  const listing = property.property;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
        onClick={onClose}
      >
        <div className="absolute inset-0 bg-[rgba(35,28,18,0.4)] backdrop-blur-sm" />

        <motion.div
          initial={{ opacity: 0, y: 24, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 24, scale: 0.96 }}
          transition={{ type: "spring", damping: 25, stiffness: 200 }}
          className="relative z-10 max-h-[88vh] w-full max-w-xl overflow-y-auto overscroll-contain rounded-2xl border border-[rgba(119,100,71,0.14)] bg-[rgba(255,248,235,0.96)] shadow-[0_40px_100px_rgba(80,60,30,0.2)] backdrop-blur-2xl"
          onClick={(event) => event.stopPropagation()}
        >
          <button
            type="button"
            onClick={onClose}
            className="absolute right-4 top-4 z-10 rounded-full p-1.5 text-[var(--text-muted)] transition-colors hover:bg-[rgba(119,100,71,0.1)] hover:text-[var(--text-primary)]"
            aria-label="Close full listing"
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

          {property.streetscape.image_url ? (
            <div className="h-48 w-full overflow-hidden rounded-t-2xl">
              <StreetViewPhoto
                imageUrl={property.streetscape.image_url}
                alt={`Street view of ${listing.address}`}
              />
            </div>
          ) : (
            <div className="flex h-40 w-full items-end rounded-t-2xl bg-[linear-gradient(180deg,rgba(249,242,229,0.98),rgba(236,223,200,0.94))] px-6 py-5">
              <div className="rounded-full border border-[rgba(119,100,71,0.12)] bg-[rgba(255,248,235,0.86)] px-3 py-1 text-xs font-medium uppercase tracking-[0.2em] text-[var(--text-muted)]">
                Full Listing
              </div>
            </div>
          )}

          <div className="space-y-5 p-6">
            <div>
              <p className="text-2xl font-semibold text-[var(--text-primary)]">
                ${listing.price.toLocaleString()}
              </p>
              <p className="mt-1 text-sm leading-relaxed break-words text-[var(--text-secondary)]">
                {listing.address}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <Stat label="Beds" value={String(listing.beds)} />
              <Stat label="Baths" value={String(listing.baths)} />
              <Stat label="Sq Ft" value={listing.sqft.toLocaleString()} />
              <Stat label="Year Built" value={String(listing.year_built)} />
              <Stat
                label="Type"
                value={listing.property_type.replaceAll("_", " ")}
              />
              <Stat
                label="HOA/mo"
                value={`$${listing.hoa_monthly.toLocaleString()}`}
              />
            </div>

            <div>
              <h3 className="mb-1.5 text-xs font-medium uppercase tracking-wide text-[var(--text-muted)]">
                Description
              </h3>
              <p className="text-sm leading-relaxed break-words text-[var(--text-secondary)]">
                {listing.description || "No listing description was provided for this property."}
              </p>
            </div>

            <div>
              <h3 className="mb-1.5 text-xs font-medium uppercase tracking-wide text-[var(--text-muted)]">
                Valuation
              </h3>
              <p className="text-sm leading-relaxed break-words text-[var(--text-secondary)]">
                {property.valuation.assessment}
              </p>
              <div className="mt-2 flex flex-wrap gap-4 text-xs text-[var(--text-muted)]">
                <span>
                  $/sqft: ${property.valuation.asking_price_per_sqft}
                </span>
                <span>
                  Area median: ${property.valuation.area_median_per_sqft}/sqft
                </span>
                <span>Percentile: {property.valuation.percentile}th</span>
              </div>
            </div>

            <div className="rounded-xl bg-[rgba(119,100,71,0.06)] px-4 py-3">
              <p className="text-xs font-medium text-[var(--text-muted)]">
                AI Summary
              </p>
              <p className="mt-1 text-sm leading-relaxed break-words text-[var(--text-secondary)]">
                {property.ai_summary}
              </p>
            </div>

            <div className="flex items-center justify-between border-t border-[rgba(119,100,71,0.1)] pt-4">
              <span className="text-sm font-medium text-[var(--text-muted)]">
                Overall Score
              </span>
              <span className="text-lg font-semibold text-[var(--text-primary)]">
                {property.overall_score.toFixed(1)}/10
              </span>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
