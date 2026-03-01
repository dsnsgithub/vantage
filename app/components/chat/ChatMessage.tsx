"use client";

import type { ChatMessage as ChatMessageType } from "@/lib/types";

export interface ChatMessageProps {
  message: ChatMessageType;
}

export function ChatMessage({ message }: ChatMessageProps) {
  const isUser = message.role === "user";
  const hasResults = message.agent_response != null;
  const summary = hasResults
    ? `Found ${message.agent_response!.ranked_properties.length} properties matching your criteria.`
    : null;
  const reasoning = message.content?.trim() ?? "";

  return (
    <div className={isUser ? "flex justify-end" : "flex justify-start"}>
      <div
        className={
          isUser
            ? "max-w-[85%] rounded-2xl rounded-br-sm bg-[var(--accent-soft)] px-4 py-3 text-sm leading-relaxed text-[var(--text-primary)]"
            : "glass max-w-[85%] rounded-2xl rounded-bl-sm px-4 py-3 text-sm leading-relaxed text-[var(--text-secondary)]"
        }
      >
        {summary != null ? (
          <>
            <p className="font-medium text-[var(--text-primary)]">{summary}</p>
            {reasoning ? (
              <p className="mt-2 border-t border-[rgba(119,100,71,0.12)] pt-2 text-[var(--text-secondary)]">
                {reasoning}
              </p>
            ) : null}
          </>
        ) : (
          message.content
        )}
      </div>
    </div>
  );
}
