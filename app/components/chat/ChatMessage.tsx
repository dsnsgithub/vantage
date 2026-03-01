"use client";

import type { ChatMessage as ChatMessageType } from "@/lib/types";

export interface ChatMessageProps {
  message: ChatMessageType;
}

export function ChatMessage({ message }: ChatMessageProps) {
  const isUser = message.role === "user";
  const content = message.agent_response
    ? `Found ${message.agent_response.ranked_properties.length} properties matching your criteria.`
    : message.content;

  return (
    <div className={isUser ? "flex justify-end" : "flex justify-start"}>
      <div
        className={
          isUser
            ? "max-w-[85%] rounded-2xl rounded-br-sm bg-[var(--accent-soft)] px-4 py-3 text-sm leading-relaxed text-[var(--text-primary)]"
            : "glass max-w-[85%] rounded-2xl rounded-bl-sm px-4 py-3 text-sm leading-relaxed text-[var(--text-secondary)]"
        }
      >
        {content}
      </div>
    </div>
  );
}
