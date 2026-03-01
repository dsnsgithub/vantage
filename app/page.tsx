"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useState } from "react";
import { ChatSidebar } from "@/app/components/chat/ChatSidebar";
import { PromptChips } from "@/app/components/chat/PromptChips";
import { StatusBar } from "@/app/components/chat/StatusBar";
import { streamChat } from "@/app/components/chat/chat-client";
import { DetailPanel } from "@/app/components/detail/DetailPanel";
import { MapView } from "@/app/components/map/MapView";
import type {
  AgentResponse,
  ChatMessage,
  StreamingStatus,
} from "@/lib/types";
import { ChatInput } from "@/app/components/chat/ChatInput";

export default function Home() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [agentResponse, setAgentResponse] = useState<AgentResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [currentStatus, setCurrentStatus] = useState<StreamingStatus | null>(
    null,
  );
  const [selectedPropertyId, setSelectedPropertyId] = useState<string | null>(
    null,
  );
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [visibleOverlays, setVisibleOverlays] = useState<string[]>([]);
  const selectedProperty =
    agentResponse?.ranked_properties.find(
      (entry) => entry.property.id === selectedPropertyId,
    ) ?? null;

  const handleSelectProperty = (id: string) => {
    setSelectedPropertyId(id);
    setVisibleOverlays([]);
  };

  const handleSubmit = async (message: string) => {
    setErrorMessage(null);
    const userMessage: ChatMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content: message,
      timestamp: Date.now(),
    };

    const nextMessages = [...messages, userMessage];
    setMessages(nextMessages);
    setHasSubmitted(true);
    setIsLoading(true);
    setCurrentStatus("searching_properties");

    try {
      await streamChat(
        nextMessages.map(({ role, content }) => ({ role, content })),
        {
          onStatus: (status) => {
            setCurrentStatus(status);
          },
          onResult: (data) => {
            setAgentResponse(data);
            setSelectedPropertyId(data.ranked_properties[0]?.property.id ?? null);
            setVisibleOverlays([]);
            setMessages((existing) => [
              ...existing,
              {
                id: crypto.randomUUID(),
                role: "assistant",
                content: data.reasoning,
                agent_response: data,
                timestamp: Date.now(),
              },
            ]);
            setIsLoading(false);
            setCurrentStatus(null);
            setErrorMessage(null);
          },
          onText: (content) => {
            setMessages((existing) => [
              ...existing,
              {
                id: crypto.randomUUID(),
                role: "assistant",
                content,
                timestamp: Date.now(),
              },
            ]);
            setIsLoading(false);
            setCurrentStatus(null);
            setErrorMessage(null);
          },
          onError: (messageText) => {
            setMessages((existing) => [
              ...existing,
              {
                id: crypto.randomUUID(),
                role: "assistant",
                content: messageText,
                timestamp: Date.now(),
              },
            ]);
            setIsLoading(false);
            setCurrentStatus(null);
            setErrorMessage(messageText);
          },
        },
        agentResponse,
      );
    } catch (error) {
      console.error("[chat] Stream error:", error);
      setErrorMessage("Something went wrong. Please try again.");
      setIsLoading(false);
      setCurrentStatus(null);
    }
  };

  return (
    <AnimatePresence mode="wait">
      {!hasSubmitted ? (
        <motion.main
          key="landing"
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -18 }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          className="relative flex min-h-screen items-center justify-center overflow-hidden px-6 py-16"
        >
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(255,255,255,0.45),transparent_30%),radial-gradient(circle_at_12%_24%,rgba(188,150,95,0.12),transparent_20%),radial-gradient(circle_at_88%_70%,rgba(120,135,94,0.1),transparent_22%)]" />
          <div className="relative z-10 flex w-full max-w-4xl flex-col items-center text-center">
            <p className="mb-4 text-xs uppercase tracking-[0.45em] text-[var(--text-muted)]">
              IrvineHacks 2026
            </p>
            <h1 className="max-w-4xl text-4xl font-semibold tracking-[-0.06em] text-[var(--text-primary)] sm:text-5xl md:text-7xl">
              Vantage
            </h1>
            <p className="mt-5 max-w-2xl text-lg leading-8 text-[var(--text-secondary)]">
              Describe your ideal home and neighborhood. Vantage combines
              pricing, safety, flood, amenities, and street-level context into
              one ranked search.
            </p>
            <div className="mt-10 w-full max-w-2xl">
              <ChatInput
                onSubmit={handleSubmit}
                placeholder="Describe your ideal home and neighborhood..."
              />
            </div>
            <div className="mt-8">
              <PromptChips onSelect={handleSubmit} />
            </div>
          </div>
        </motion.main>
      ) : (
        <motion.main
          key="split"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.45 }}
          className="flex h-screen flex-col md:flex-row"
        >
          <motion.div
            initial={{ x: -32, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            className="h-[45vh] min-h-[280px] border-b border-[rgba(119,100,71,0.14)] md:h-full md:min-w-[400px] md:w-[400px] md:border-b-0 md:border-r"
          >
            <ChatSidebar
              messages={messages}
              agentResponse={agentResponse}
              onSendMessage={handleSubmit}
              isLoading={isLoading}
              selectedPropertyId={selectedPropertyId}
              onSelectProperty={handleSelectProperty}
            />
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.985 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            className="relative flex-1 p-2 md:p-4 md:pr-6"
          >
            <div className="h-full overflow-hidden rounded-[20px] shadow-[0_30px_80px_rgba(110,84,56,0.12)] md:rounded-[32px]">
              <MapView
                properties={agentResponse?.ranked_properties}
                selectedPropertyId={selectedPropertyId}
                onSelectProperty={handleSelectProperty}
                defaultAmenityOverlays={
                  agentResponse?.default_amenity_overlays ?? []
                }
                visibleOverlays={visibleOverlays}
                selectedProperty={selectedProperty}
              />
            </div>
            {errorMessage ? (
              <div className="absolute left-1/2 top-8 z-10 -translate-x-1/2">
                <div className="flex items-center gap-2 rounded-full border border-[rgba(185,114,91,0.3)] bg-[rgba(255,248,235,0.95)] px-4 py-2 text-sm text-[rgba(185,114,91,1)] shadow-lg backdrop-blur-md">
                  <span>{errorMessage}</span>
                  <button
                    type="button"
                    onClick={() => setErrorMessage(null)}
                    className="ml-1 rounded-full p-0.5 transition-colors hover:bg-[rgba(185,114,91,0.12)]"
                    aria-label="Dismiss error"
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
                </div>
              </div>
            ) : null}
            {isLoading && currentStatus ? (
              <div className="absolute left-1/2 top-8 z-10 -translate-x-1/2">
                <StatusBar status={currentStatus} />
              </div>
            ) : null}
          </motion.div>

          <div className="fixed inset-0 z-20 md:contents">
            <DetailPanel
              property={selectedProperty}
              onClose={() => {
                setSelectedPropertyId(null);
                setVisibleOverlays([]);
              }}
              onToggleOverlay={(dimension) => {
                setVisibleOverlays((existing) =>
                  existing.includes(dimension)
                    ? existing.filter((item) => item !== dimension)
                    : [...existing, dimension],
                );
              }}
            />
          </div>
        </motion.main>
      )}
    </AnimatePresence>
  );
}
