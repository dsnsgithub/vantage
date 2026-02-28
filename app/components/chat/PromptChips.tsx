"use client";

export interface PromptChipsProps {
  onSelect?: (prompt: string) => void;
}

export function PromptChips({ onSelect }: PromptChipsProps) {
  void onSelect;

  return <div data-component="PromptChips" />;
}
