"use client";

import { STATUS_LABELS } from "@/lib/constants";
import type { StreamingStatus } from "@/lib/types";

interface StatusCopy {
  title: string;
  detail: string;
}

export interface StatusBarProps {
  status: StreamingStatus | null;
  variant?: "pill" | "panel";
}

const IMMERSIVE_COPY: Record<StreamingStatus, StatusCopy> = {
  searching_properties: {
    title: "Searching the Irvine property market",
    detail: "Filtering listings against your budget, location, and lifestyle fit.",
  },
  analyzing_streetscapes: {
    title: "Analyzing streetscapes with computer vision",
    detail: "Reviewing the physical feel of each block for greenery, safety, and walkability.",
  },
  checking_crime: {
    title: "Checking neighborhood crime data",
    detail: "Comparing local safety patterns with city and national baselines.",
  },
  checking_flood_zones: {
    title: "Querying FEMA flood zone maps",
    detail: "Looking for flood exposure and broader climate tradeoffs around each address.",
  },
  finding_amenities: {
    title: "Discovering nearby amenities",
    detail: "Mapping the places that matter most for this search, from schools to daily essentials.",
  },
  comparing_valuations: {
    title: "Comparing property valuations",
    detail: "Checking relative pricing against nearby comps and local market expectations.",
  },
  generating_response: {
    title: "Preparing your personalized results",
    detail: "Packaging the rankings, reasoning, and map overlays into one response.",
  },
};

export function StatusBar({
  status,
  variant = "pill",
}: StatusBarProps) {
  if (!status) {
    return null;
  }

  const copy = IMMERSIVE_COPY[status];

  if (variant === "panel") {
    return (
      <div className="rounded-[24px] border border-[rgba(119,100,71,0.12)] bg-[rgba(255,250,242,0.88)] px-4 py-4 shadow-[0_18px_40px_rgba(112,85,52,0.08)] backdrop-blur-xl">
        <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.28em] text-[var(--text-muted)]">
          <span className="relative flex h-2.5 w-2.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[var(--accent)] opacity-30" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[var(--accent)]" />
          </span>
          Live Search
        </div>
        <p className="mt-3 text-sm font-medium text-[var(--text-primary)]">
          {copy.title}
        </p>
        <p className="mt-1 text-sm leading-6 text-[var(--text-secondary)]">
          {copy.detail}
        </p>
      </div>
    );
  }

  return (
    <div className="glass flex items-center gap-2 rounded-full px-4 py-2 text-sm">
      <span className="relative flex h-2.5 w-2.5">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[var(--accent)] opacity-30" />
        <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[var(--accent)]" />
      </span>
      <span className="text-[var(--text-secondary)]">
        {STATUS_LABELS[status] ?? copy.title}
      </span>
    </div>
  );
}
