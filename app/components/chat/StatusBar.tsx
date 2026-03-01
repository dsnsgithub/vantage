"use client";

import type { StreamingStatus } from "@/lib/types";

interface StatusCopy {
  label: string;
  detail: string;
}

const STATUS_COPY: Record<StreamingStatus, StatusCopy> = {
  searching_properties: {
    label: "Searching Irvine listings",
    detail: "Filtering for the strongest matches first.",
  },
  analyzing_streetscapes: {
    label: "Reading the street feel",
    detail: "Checking walkability, greenery, and curb appeal.",
  },
  checking_crime: {
    label: "Checking neighborhood safety",
    detail: "Comparing local crime trends around each home.",
  },
  checking_flood_zones: {
    label: "Reviewing climate risk",
    detail: "Looking for flood-zone tradeoffs before ranking.",
  },
  finding_amenities: {
    label: "Finding daily essentials",
    detail: "Looking for the nearby places that fit this lifestyle.",
  },
  comparing_valuations: {
    label: "Comparing home values",
    detail: "Checking pricing against nearby comparable sales.",
  },
  generating_response: {
    label: "Finalizing the shortlist",
    detail: "Putting the tradeoffs into a clear recommendation.",
  },
};

export interface StatusBarProps {
  status: StreamingStatus | null;
  variant?: "default" | "pill" | "panel";
}

export function StatusBar({ status, variant = "default" }: StatusBarProps) {
  if (!status) {
    return null;
  }

  const copy = STATUS_COPY[status];

  const baseClasses = "flex items-center gap-2 text-sm";
  const variantClasses =
    variant === "pill"
      ? "glass rounded-full px-5 py-2.5 shadow-lg"
      : variant === "panel"
        ? "rounded-lg bg-[rgba(119,100,71,0.06)] px-4 py-3"
        : "glass rounded-full px-4 py-2";

  return (
    <div className={`${baseClasses} ${variantClasses}`}>
      <span className="relative flex h-2.5 w-2.5">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[var(--accent)] opacity-30" />
        <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[var(--accent)]" />
      </span>
      {variant === "panel" ? (
        <div className="min-w-0">
          <p className="text-sm font-medium text-[var(--text-primary)]">
            {copy.label}
          </p>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            {copy.detail}
          </p>
        </div>
      ) : (
        <span className="text-[var(--text-secondary)]">{copy.label}</span>
      )}
    </div>
  );
}
