"use client";

import type { StreamingStatus } from "@/lib/types";

export interface StatusBarProps {
  status: StreamingStatus | null;
}

export function StatusBar({ status }: StatusBarProps) {
  void status;

  return <div data-component="StatusBar" />;
}
