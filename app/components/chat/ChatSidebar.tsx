"use client";

import { useEffect, useRef } from "react";
import type { AgentResponse, ChatMessage as ChatMessageType } from "@/lib/types";
import { ChatInput } from "@/app/components/chat/ChatInput";
import { ChatMessage } from "@/app/components/chat/ChatMessage";

export interface ChatSidebarProps {
  messages?: ChatMessageType[];
  agentResponse?: AgentResponse | null;
  onSendMessage?: (message: string) => void;
  isLoading?: boolean;
}

export function ChatSidebar({
  messages = [],
  agentResponse,
  onSendMessage,
  isLoading = false,
}: ChatSidebarProps) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [agentResponse, messages.length]);

  return (
    <div className="flex h-full flex-col bg-[rgba(255,248,235,0.64)]">
      <div className="border-b border-[rgba(119,100,71,0.14)] px-5 py-4">
        <p className="text-xs uppercase tracking-[0.35em] text-[var(--text-muted)]">
          Vantage
        </p>
        <h1 className="mt-1 text-lg font-semibold tracking-tight text-[var(--text-primary)]">
          Home search, explained clearly
        </h1>
      </div>

      {agentResponse?.ranked_properties.length ? (
        <div className="border-b border-[rgba(119,100,71,0.12)] px-4 py-4">
          <div className="flex flex-wrap gap-2">
            {agentResponse.preference_chips.map((chip) => (
              <span
                key={`${chip.label}-${chip.dimension}`}
                className="rounded-full border border-[rgba(119,100,71,0.14)] bg-[rgba(255,255,255,0.42)] px-3 py-1 text-xs text-[var(--text-secondary)]"
              >
                {chip.label}
              </span>
            ))}
          </div>
          <div className="mt-4 space-y-2">
            {agentResponse.ranked_properties.slice(0, 3).map((entry, index) => (
              <div
                key={entry.property.id}
                className="rounded-2xl border border-[rgba(119,100,71,0.1)] bg-[rgba(255,255,255,0.38)] px-3 py-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs uppercase tracking-[0.18em] text-[var(--text-muted)]">
                      #{index + 1}
                    </p>
                    <p className="text-sm font-medium text-[var(--text-primary)]">
                      {entry.property.address}
                    </p>
                  </div>
                  <p className="text-sm font-semibold text-[var(--text-primary)]">
                    {entry.overall_score.toFixed(1)}
                  </p>
                </div>
                <p className="mt-2 text-xs leading-5 text-[var(--text-secondary)]">
                  {entry.ai_summary}
                </p>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
        {messages.map((message) => (
          <ChatMessage key={message.id} message={message} />
        ))}
        {isLoading ? (
          <div className="glass skeleton h-20 w-3/4 rounded-2xl rounded-bl-sm" />
        ) : null}
        <div ref={bottomRef} />
      </div>

      <div className="border-t border-[rgba(119,100,71,0.14)] p-4">
        <ChatInput onSubmit={onSendMessage} disabled={isLoading} />
      </div>
    </div>
  );
}
