"use client";

import { STATUS_LABELS } from "@/lib/constants";
import type { StreamingStatus } from "@/lib/types";

export interface StatusBarProps {
  status: StreamingStatus | null;
  variant?: "default" | "pill" | "panel";
}

export function StatusBar({ status, variant = "default" }: StatusBarProps) {
  if (!status) {
    return null;
  }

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
      <span className="text-[var(--text-secondary)]">
        {STATUS_LABELS[status] ?? "Processing..."}
      </span>
    </div>
  );
}
