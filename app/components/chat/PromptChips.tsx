"use client";

import { PROMPT_SUGGESTIONS } from "@/lib/constants";

export interface PromptChipsProps {
  onSelect?: (prompt: string) => void;
}

export function PromptChips({ onSelect }: PromptChipsProps) {
  return (
    <div className="flex max-w-3xl flex-wrap justify-center gap-3">
      {PROMPT_SUGGESTIONS.map((prompt) => (
        <button
          key={prompt}
          type="button"
          onClick={() => onSelect?.(prompt)}
          className="glass rounded-full px-4 py-2 text-sm text-[var(--text-secondary)] transition-all hover:-translate-y-0.5 hover:bg-[rgba(255,255,255,0.5)] hover:text-[var(--text-primary)] hover:shadow-[0_12px_30px_rgba(120,96,63,0.12)]"
        >
          {prompt}
        </button>
      ))}
    </div>
  );
}
