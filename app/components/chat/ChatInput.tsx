"use client";

import { useState, useRef, useCallback } from "react";

export interface ChatInputProps {
  onSubmit?: (message: string) => void;
  disabled?: boolean;
  placeholder?: string;
  isLanding?: boolean;
}

export function ChatInput({
  onSubmit,
  disabled,
  placeholder = "Describe your ideal home...",
  isLanding,
}: ChatInputProps) {
  const [value, setValue] = useState("");
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const handleSubmit = useCallback(() => {
    const trimmed = value.trim();
    if (!trimmed || disabled) return;
    onSubmit?.(trimmed);
    setValue("");
  }, [value, disabled, onSubmit]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  return (
    <div
      className={`relative ${isLanding ? "w-full max-w-2xl" : "w-full"}`}
    >
      <div className={`${isLanding ? "liquid-glass p-4" : "glass p-3"} flex items-end gap-2`}>
        <textarea
          ref={inputRef}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          disabled={disabled}
          rows={1}
          className={`flex-1 resize-none bg-transparent text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none leading-6 max-h-32 scrollbar-none px-2 py-1 ${isLanding ? "text-base" : "text-sm"}`}
          style={{ minHeight: "24px" }}
        />
        <button
          onClick={handleSubmit}
          disabled={disabled || !value.trim()}
          className={`shrink-0 rounded-xl bg-[var(--accent)] text-sm font-medium text-[#faf6f1] transition-all hover:brightness-110 disabled:opacity-30 disabled:cursor-not-allowed ${isLanding ? "px-5 py-2.5" : "px-4 py-2"}`}
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <line x1="22" y1="2" x2="11" y2="13" />
            <polygon points="22 2 15 22 11 13 2 9 22 2" />
          </svg>
        </button>
      </div>
    </div>
  );
}
