"use client";

import type { ChatMessage as ChatMessageType } from "@/lib/types";

export interface ChatMessageProps {
  message: ChatMessageType;
}

export function ChatMessage({ message }: ChatMessageProps) {
  const isUser = message.role === "user";

  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"} mb-3`}>
      <div
        className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed text-[var(--text-primary)] ${
          isUser
            ? "bg-[var(--bg-bubble-user)] rounded-br-sm"
            : "bg-[var(--bg-bubble-assistant)] rounded-bl-sm"
        }`}
      >
        <div className="whitespace-pre-wrap">{message.content}</div>
      </div>
    </div>
  );
}
