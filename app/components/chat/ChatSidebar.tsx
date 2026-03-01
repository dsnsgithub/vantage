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

export interface ChatSidebarNotice {
  tone: "error" | "warning" | "info";
  title: string;
  message: string;
}

export interface ChatSidebarProps {
  messages?: ChatMessageType[];
  agentResponse?: AgentResponse | null;
  onSendMessage?: (message: string) => void;
  onRetry?: () => void;
  onReset?: () => void;
  notice?: ChatSidebarNotice | null;
  onDismissNotice?: () => void;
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
  notice = null,
  onDismissNotice,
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

  const noticeStyles =
    notice?.tone === "error"
      ? "border-[rgba(185,114,91,0.24)] bg-[rgba(255,244,240,0.92)] text-[rgba(122,68,51,1)]"
      : notice?.tone === "warning"
        ? "border-[rgba(192,145,79,0.22)] bg-[rgba(255,248,235,0.92)] text-[rgba(111,82,42,1)]"
        : "border-[rgba(119,100,71,0.14)] bg-[rgba(255,248,235,0.86)] text-[var(--text-secondary)]";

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
        {notice ? (
          <div className={`mb-4 rounded-2xl border px-4 py-3 shadow-[0_12px_30px_rgba(87,67,41,0.06)] ${noticeStyles}`}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-semibold">{notice.title}</p>
                <p className="mt-1 text-sm leading-relaxed">{notice.message}</p>
              </div>
              {onDismissNotice ? (
                <button
                  type="button"
                  onClick={onDismissNotice}
                  className="rounded-full p-1 transition-colors hover:bg-[rgba(119,100,71,0.08)]"
                  aria-label="Dismiss notice"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              ) : null}
            </div>
            {(onRetry || onReset) ? (
              <div className="mt-3 flex flex-wrap gap-2">
                {onRetry ? (
                  <button
                    type="button"
                    onClick={onRetry}
                    className="rounded-full bg-[rgba(160,137,104,0.96)] px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#8d7759]"
                  >
                    Retry last prompt
                  </button>
                ) : null}
                {onReset ? (
                  <button
                    type="button"
                    onClick={onReset}
                    className="rounded-full border border-[rgba(119,100,71,0.14)] px-3 py-1.5 text-xs font-medium transition-colors hover:bg-[rgba(119,100,71,0.08)]"
                  >
                    Start over
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : null}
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
        {!isLoading && !hasResults && messages.length > 0 && !notice ? (
          <div className="mt-4 rounded-2xl border border-[rgba(119,100,71,0.12)] bg-[rgba(255,248,235,0.72)] px-4 py-4 shadow-[0_12px_30px_rgba(87,67,41,0.05)]">
            <p className="text-sm font-semibold text-[var(--text-primary)]">
              Try broadening the request
            </p>
            <p className="mt-1 text-sm leading-relaxed text-[var(--text-secondary)]">
              If no homes are showing yet, loosen the budget, simplify the
              neighborhood criteria, or start over with one of the prompt chips.
            </p>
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
