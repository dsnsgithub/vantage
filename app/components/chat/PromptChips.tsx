"use client";

import { PROMPT_SUGGESTIONS } from "@/lib/constants";

export interface PromptChipsProps {
  onSelect?: (prompt: string) => void;
}

export function PromptChips({ onSelect }: PromptChipsProps) {
  return (
    <div className="flex flex-wrap justify-center gap-3 max-w-2xl">
      {PROMPT_SUGGESTIONS.map((suggestion) => (
        <button
          key={suggestion}
          onClick={() => onSelect?.(suggestion)}
          className="liquid-glass px-4 py-2.5 text-sm text-[var(--text-secondary)] transition-all duration-300 hover:text-[var(--text-primary)] hover:border-[var(--accent)] hover:shadow-[0_0_20px_var(--accent-soft)] cursor-pointer"
        >
          {suggestion}
        </button>
      ))}
    </div>
  );
}
