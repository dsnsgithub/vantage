"use client";

import { useRef, useEffect } from "react";
import type {
  ChatMessage as ChatMessageType,
  AgentResponse,
  StreamingStatus,
  ScoredProperty,
  DimensionScores,
} from "@/lib/types";
import { ChatMessage } from "@/app/components/chat/ChatMessage";
import { ChatInput } from "@/app/components/chat/ChatInput";
import { StatusBar } from "@/app/components/chat/StatusBar";
import { GLOW_THRESHOLDS } from "@/lib/constants";

export interface ChatSidebarProps {
  messages?: ChatMessageType[];
  agentResponse?: AgentResponse | null;
  onSendMessage?: (message: string) => void;
  isLoading?: boolean;
  streamingStatus?: StreamingStatus | null;
  onSelectProperty?: (id: string) => void;
  selectedPropertyId?: string | null;
}

function getGlowClass(score: number): string {
  if (score >= GLOW_THRESHOLDS.great) return "glow-green";
  if (score >= GLOW_THRESHOLDS.decent) return "glow-amber";
  return "glow-red";
}

function getGlowColor(score: number): string {
  if (score >= GLOW_THRESHOLDS.great) return "text-green-400";
  if (score >= GLOW_THRESHOLDS.decent) return "text-amber-400";
  return "text-red-400";
}

function ScoreBar({ scores }: { scores: DimensionScores }) {
  const entries = Object.entries(scores) as [string, number][];
  return (
    <div className="flex gap-0.5 h-1.5 w-full rounded-full overflow-hidden">
      {entries.map(([key, val]) => {
        const pct = (val / 10) * 100;
        let color = "bg-red-400";
        if (val >= GLOW_THRESHOLDS.great) color = "bg-green-400";
        else if (val >= GLOW_THRESHOLDS.decent) color = "bg-amber-400";
        return (
          <div
            key={key}
            className={`${color} opacity-80`}
            style={{ width: `${100 / entries.length}%`, height: `${pct}%`, minHeight: "2px" }}
          />
        );
      })}
    </div>
  );
}

function PropertyCard({
  property,
  rank,
  isSelected,
  onClick,
}: {
  property: ScoredProperty;
  rank: number;
  isSelected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`w-full text-left glass p-3 transition-all duration-200 hover:border-[var(--accent)] cursor-pointer ${
        isSelected ? "border-[var(--accent)] shadow-[0_0_15px_var(--accent-soft)]" : ""
      }`}
    >
      <div className="flex items-start gap-3">
        <div
          className={`shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${getGlowClass(
            property.overall_score
          )}`}
        >
          {rank}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium truncate">
            {property.property.address}
          </p>
          <div className="flex items-center gap-2 mt-1">
            <span className="text-sm font-semibold text-[var(--text-primary)]">
              ${property.property.price.toLocaleString()}
            </span>
            <span className="text-xs text-[var(--text-muted)]">
              {property.property.beds}bd / {property.property.baths}ba /{" "}
              {property.property.sqft.toLocaleString()} sqft
            </span>
          </div>
          <div className="mt-2">
            <ScoreBar scores={property.dimension_scores} />
          </div>
          <p className="text-xs text-[var(--text-secondary)] mt-1.5 line-clamp-2">
            {property.ai_summary}
          </p>
          <div className="flex items-center gap-1 mt-1">
            <span className={`text-xs font-semibold ${getGlowColor(property.overall_score)}`}>
              {property.overall_score.toFixed(1)}/10
            </span>
          </div>
        </div>
      </div>
    </button>
  );
}

function PreferenceChips({
  chips,
}: {
  chips: AgentResponse["preference_chips"];
}) {
  return (
    <div className="flex flex-wrap gap-1.5 px-4 py-2">
      {chips.map((chip) => {
        const glowMap = {
          high: "border-green-400/40 text-green-400 shadow-[0_0_10px_var(--glow-green-soft)]",
          medium: "border-amber-400/40 text-amber-400 shadow-[0_0_10px_var(--glow-amber-soft)]",
          low: "border-red-400/40 text-red-400 shadow-[0_0_10px_var(--glow-red-soft)]",
        };
        return (
          <span
            key={chip.label}
            className={`text-xs px-2.5 py-1 rounded-full border ${glowMap[chip.score]} bg-[var(--bg-secondary)]/60`}
          >
            {chip.label}
          </span>
        );
      })}
    </div>
  );
}

export function ChatSidebar({
  messages = [],
  agentResponse,
  onSendMessage,
  isLoading,
  streamingStatus,
  onSelectProperty,
  selectedPropertyId,
}: ChatSidebarProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, agentResponse]);

  return (
    <div className="flex flex-col h-full bg-[var(--bg-primary)]/80 backdrop-blur-xl border-r border-[var(--border-glass)]">
      <div className="px-4 pt-4 pb-2">
        <h1 className="text-lg font-bold tracking-tight">Vantage</h1>
        <p className="text-xs text-[var(--text-muted)]">
          AI Real Estate Assistant
        </p>
      </div>

      {agentResponse && agentResponse.preference_chips.length > 0 && (
        <PreferenceChips chips={agentResponse.preference_chips} />
      )}

      <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-2 space-y-1">
        {messages.map((msg) => (
          <ChatMessage key={msg.id} message={msg} />
        ))}

        {agentResponse &&
          agentResponse.ranked_properties.map((sp, i) => (
            <PropertyCard
              key={sp.property.id}
              property={sp}
              rank={i + 1}
              isSelected={selectedPropertyId === sp.property.id}
              onClick={() => onSelectProperty?.(sp.property.id)}
            />
          ))}
      </div>

      <div className="border-t border-[var(--border-glass)]">
        <StatusBar status={streamingStatus ?? null} />
        <div className="p-3">
          <ChatInput
            onSubmit={onSendMessage}
            disabled={isLoading}
            placeholder="Ask a follow-up..."
          />
        </div>
      </div>
    </div>
  );
}
