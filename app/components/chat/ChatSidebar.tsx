"use client";

import { useEffect, useRef } from "react";
import type {
  AgentResponse,
  ChatMessage as ChatMessageType,
  StreamingStatus,
} from "@/lib/types";
import { ChatInput } from "@/app/components/chat/ChatInput";
import { ChatMessage } from "@/app/components/chat/ChatMessage";
import { ResultsSkeleton } from "@/app/components/chat/LoadingSkeleton";
import { PreferenceChips } from "@/app/components/chat/PreferenceChips";
import { ResultCard } from "@/app/components/chat/ResultCard";
import { StatusBar } from "@/app/components/chat/StatusBar";

export interface ChatSidebarProps {
  messages?: ChatMessageType[];
  agentResponse?: AgentResponse | null;
  onSendMessage?: (message: string) => void;
  onRetry?: () => void;
  onReset?: () => void;
  isLoading?: boolean;
  currentStatus?: StreamingStatus | null;
  selectedPropertyId?: string | null;
  onSelectProperty?: (id: string) => void;
}

export function ChatSidebar({
  messages = [],
  agentResponse,
  onSendMessage,
  onRetry,
  onReset,
  isLoading = false,
  currentStatus = null,
  selectedPropertyId = null,
  onSelectProperty,
}: ChatSidebarProps) {
  const topRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const hasResults = (agentResponse?.ranked_properties.length ?? 0) > 0;
  const latestMessage = messages.at(-1);

  useEffect(() => {
    if (agentResponse) {
      topRef.current?.scrollIntoView({ behavior: "smooth" });
      return;
    }

    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [agentResponse]);

  useEffect(() => {
    if (latestMessage?.agent_response) {
      return;
    }

    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [latestMessage]);

  return (
    <div className="flex h-full flex-col bg-[rgba(255,248,235,0.64)]">
      <div className="border-b border-[rgba(119,100,71,0.14)] px-5 py-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-[0.35em] text-[var(--text-muted)]">
              Vantage
            </p>
            <h1 className="mt-1 text-lg font-semibold tracking-tight text-[var(--text-primary)]">
              Home search, explained clearly
            </h1>
          </div>
          {(onRetry || onReset) && (messages.length > 0 || hasResults) ? (
            <div className="flex flex-wrap justify-end gap-2">
              {onRetry ? (
                <button
                  type="button"
                  onClick={onRetry}
                  className="rounded-full border border-[rgba(119,100,71,0.12)] px-3 py-1 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:bg-[rgba(119,100,71,0.08)] hover:text-[var(--text-primary)]"
                >
                  Retry
                </button>
              ) : null}
              {onReset ? (
                <button
                  type="button"
                  onClick={onReset}
                  className="rounded-full border border-[rgba(119,100,71,0.12)] px-3 py-1 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:bg-[rgba(119,100,71,0.08)] hover:text-[var(--text-primary)]"
                >
                  Start over
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>

      {hasResults ? (
        <div className="border-b border-[rgba(119,100,71,0.12)] px-4 py-4">
          <PreferenceChips chips={agentResponse?.preference_chips ?? []} />
        </div>
      ) : null}

      <div className="flex-1 overflow-y-auto px-4 py-4">
        <div ref={topRef} />
        {isLoading && currentStatus ? (
          <div className="mb-4">
            <StatusBar status={currentStatus} variant="panel" />
          </div>
        ) : null}
        {hasResults ? (
          <div className="space-y-2">
            {agentResponse?.ranked_properties.map((entry, index) => (
              <ResultCard
                key={entry.property.id}
                property={entry}
                rank={index + 1}
                isSelected={entry.property.id === selectedPropertyId}
                onSelect={() => onSelectProperty?.(entry.property.id)}
              />
            ))}
          </div>
        ) : null}

        {messages.length > 0 ? (
          <div className={hasResults ? "mt-5 border-t border-[rgba(119,100,71,0.1)] pt-5" : ""}>
            <div className="space-y-4">
              {messages.map((message) => (
                <ChatMessage key={message.id} message={message} />
              ))}
            </div>
          </div>
        ) : null}

        {isLoading && !hasResults ? (
          <div className="mt-4">
            <ResultsSkeleton />
          </div>
        ) : null}
        <div ref={bottomRef} />
      </div>

      <div className="border-t border-[rgba(119,100,71,0.14)] p-4">
        <ChatInput onSubmit={onSendMessage} disabled={isLoading} />
      </div>
    </div>
  );
}
