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
  const [currentStatus, setCurrentStatus] = useState<StreamingStatus | null>(
    null,
  );
  const [selectedPropertyId, setSelectedPropertyId] = useState<string | null>(
    null,
  );
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const selectedProperty =
    agentResponse?.ranked_properties.find(
      (entry) => entry.property.id === selectedPropertyId,
    ) ?? null;

  const handleSubmit = async (message: string) => {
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
          },
        },
      );
    } catch (error) {
      console.error("[chat] Stream error:", error);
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
            <h1 className="max-w-4xl text-5xl font-semibold tracking-[-0.06em] text-[var(--text-primary)] sm:text-7xl">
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
          className="flex h-screen"
        >
          <motion.div
            initial={{ x: -32, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            className="h-full min-w-[400px] w-[400px] border-r border-[rgba(119,100,71,0.14)]"
          >
            <ChatSidebar
              messages={messages}
              agentResponse={agentResponse}
              onSendMessage={handleSubmit}
              isLoading={isLoading}
              selectedPropertyId={selectedPropertyId}
              onSelectProperty={setSelectedPropertyId}
            />
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.985 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            className="relative flex-1 p-4 pr-6"
          >
            <div className="h-full overflow-hidden rounded-[32px] shadow-[0_30px_80px_rgba(110,84,56,0.12)]">
              <MapView
                properties={agentResponse?.ranked_properties}
                selectedPropertyId={selectedPropertyId}
                onSelectProperty={setSelectedPropertyId}
                defaultAmenityOverlays={
                  agentResponse?.default_amenity_overlays ?? []
                }
              />
            </div>
            {isLoading && currentStatus ? (
              <div className="absolute left-1/2 top-8 z-10 -translate-x-1/2">
                <StatusBar status={currentStatus} />
              </div>
            ) : null}
          </motion.div>

          <DetailPanel
            property={selectedProperty}
            onClose={() => setSelectedPropertyId(null)}
            onToggleOverlay={(dimension) => {
              console.log("Toggle overlay:", dimension);
            }}
          />
        </motion.main>
      )}
    </AnimatePresence>
  );
}
