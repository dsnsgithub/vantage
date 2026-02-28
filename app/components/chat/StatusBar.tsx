"use client";

import { STATUS_LABELS } from "@/lib/constants";
import type { StreamingStatus } from "@/lib/types";

export interface StatusBarProps {
  status: StreamingStatus | null;
}

export function StatusBar({ status }: StatusBarProps) {
  if (!status) {
    return null;
  }

  return (
    <div className="glass flex items-center gap-2 rounded-full px-4 py-2 text-sm">
      <span className="relative flex h-2.5 w-2.5">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[var(--accent)] opacity-30" />
        <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[var(--accent)]" />
      </span>
      <span className="text-[var(--text-secondary)]">
        {STATUS_LABELS[status] ?? "Processing..."}
      </span>
    </div>
  );
}
