"use client";

import { motion, AnimatePresence } from "framer-motion";
import type { StreamingStatus } from "@/lib/types";
import { STATUS_LABELS } from "@/lib/constants";

export interface StatusBarProps {
  status: StreamingStatus | null;
}

export function StatusBar({ status }: StatusBarProps) {
  return (
    <AnimatePresence mode="wait">
      {status && (
        <motion.div
          key={status}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.2 }}
          className="flex items-center gap-2.5 px-4 py-2.5"
        >
          <div className="relative flex items-center justify-center">
            <span className="absolute h-2.5 w-2.5 rounded-full bg-[var(--accent)] animate-ping opacity-40" />
            <span className="h-2 w-2 rounded-full bg-[var(--accent)]" />
          </div>
          <span className="text-xs text-[var(--text-secondary)] font-medium">
            {STATUS_LABELS[status]}
          </span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
