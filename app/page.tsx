"use client";

import { useState, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { nanoid } from "nanoid";
import type {
  ChatMessage as ChatMessageType,
  AgentResponse,
  StreamingStatus,
  ScoredProperty,
  AmenityResult,
} from "@/lib/types";
import { ChatInput } from "@/app/components/chat/ChatInput";
import { PromptChips } from "@/app/components/chat/PromptChips";
import { ChatSidebar } from "@/app/components/chat/ChatSidebar";
import { MapView } from "@/app/components/map/MapView";
import { DetailPanel } from "@/app/components/detail/DetailPanel";
import { GlobeAnimation } from "@/app/components/ui/GlobeAnimation";

type AppView = "landing" | "split";

function parseAgentResponse(fullText: string): AgentResponse | null {
  const jsonMatch = fullText.match(/```json\s*([\s\S]*?)```/);
  if (jsonMatch) {
    try {
      return JSON.parse(jsonMatch[1]) as AgentResponse;
    } catch {
      /* ignore */
    }
  }
  try {
    const braceStart = fullText.indexOf("{");
    const braceEnd = fullText.lastIndexOf("}");
    if (braceStart !== -1 && braceEnd > braceStart) {
      const candidate = fullText.substring(braceStart, braceEnd + 1);
      const parsed = JSON.parse(candidate);
      if (parsed.ranked_properties) return parsed as AgentResponse;
    }
  } catch {
    /* ignore */
  }
  return null;
}

export default function Home() {
  const [view, setView] = useState<AppView>("landing");
  const [messages, setMessages] = useState<ChatMessageType[]>([]);
  const [agentResponse, setAgentResponse] = useState<AgentResponse | null>(
    null
  );
  const [streamingStatus, setStreamingStatus] =
    useState<StreamingStatus | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedPropertyId, setSelectedPropertyId] = useState<string | null>(
    null
  );
  const [streamingText, setStreamingText] = useState("");
  const abortRef = useRef<AbortController | null>(null);

  const sendMessage = useCallback(
    async (content: string) => {
      if (isLoading) return;

      const userMsg: ChatMessageType = {
        id: nanoid(),
        role: "user",
        content,
        timestamp: Date.now(),
      };

      const newMessages = [...messages, userMsg];
      setMessages(newMessages);
      setIsLoading(true);
      setStreamingStatus("searching_properties");
      setStreamingText("");

      if (view === "landing") {
        setView("split");
      }

      abortRef.current = new AbortController();

      try {
        const response = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            messages: newMessages.map((m) => ({
              role: m.role,
              content: m.content,
            })),
          }),
          signal: abortRef.current.signal,
        });

        if (!response.ok) {
          throw new Error(`API error: ${response.status}`);
        }

        const reader = response.body?.getReader();
        if (!reader) throw new Error("No response body");

        const decoder = new TextDecoder();
        let buffer = "";
        let fullText = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";

          for (const line of lines) {
            if (!line.startsWith("data: ")) continue;
            const jsonStr = line.slice(6).trim();
            if (!jsonStr) continue;

            try {
              const event = JSON.parse(jsonStr);

              if (event.type === "status") {
                setStreamingStatus(event.status as StreamingStatus);
              } else if (event.type === "text") {
                fullText += event.content;
                setStreamingText(fullText);
              } else if (event.type === "done") {
                setStreamingStatus(null);

                const parsed = parseAgentResponse(fullText);
                if (parsed) {
                  setAgentResponse(parsed);
                  setSelectedPropertyId(
                    parsed.ranked_properties[0]?.property.id ?? null
                  );
                }

                const displayText = parsed
                  ? parsed.reasoning
                  : fullText.replace(/```json[\s\S]*?```/g, "").trim() ||
                    fullText;

                const assistantMsg: ChatMessageType = {
                  id: nanoid(),
                  role: "assistant",
                  content: displayText,
                  agent_response: parsed ?? undefined,
                  timestamp: Date.now(),
                };
                setMessages((prev) => [...prev, assistantMsg]);
              } else if (event.type === "error") {
                const errMsg: ChatMessageType = {
                  id: nanoid(),
                  role: "assistant",
                  content:
                    event.message ??
                    "An error occurred. Please try again.",
                  timestamp: Date.now(),
                };
                setMessages((prev) => [...prev, errMsg]);
              }
            } catch {
              /* ignore parse errors for partial chunks */
            }
          }
        }
      } catch (error) {
        if ((error as Error).name !== "AbortError") {
          console.error("[page] Error:", error);
          const errMsg: ChatMessageType = {
            id: nanoid(),
            role: "assistant",
            content: "Something went wrong. Please try again.",
            timestamp: Date.now(),
          };
          setMessages((prev) => [...prev, errMsg]);
        }
      } finally {
        setIsLoading(false);
        setStreamingStatus(null);
        setStreamingText("");
      }
    },
    [isLoading, messages, view]
  );

  const selectedProperty: ScoredProperty | null =
    agentResponse?.ranked_properties.find(
      (p) => p.property.id === selectedPropertyId
    ) ?? null;

  const defaultAmenities: AmenityResult[] =
    agentResponse?.ranked_properties
      .slice(0, 3)
      .flatMap((p) =>
        p.nearby_amenities.filter((a) =>
          agentResponse.default_amenity_overlays.includes(a.type)
        )
      ) ?? [];

  return (
    <main className="h-screen w-screen overflow-hidden">
      <AnimatePresence mode="wait">
        {view === "landing" ? (
          <motion.div
            key="landing"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0, scale: 0.98 }}
            transition={{ duration: 0.4 }}
            className="relative h-full"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 1.2, ease: "easeOut" }}
              className="absolute inset-0"
            >
              <GlobeAnimation />
            </motion.div>

            <div className="relative z-10 flex flex-col items-center justify-end h-full pb-[12vh] px-4 gap-6">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.4 }}
                className="text-center space-y-3"
              >
                <h1 className="text-5xl font-bold tracking-tight bg-gradient-to-r from-white via-purple-200 to-purple-400 bg-clip-text text-transparent drop-shadow-lg">
                  Vantage
                </h1>
                <p className="text-[var(--text-secondary)] text-lg max-w-md">
                  Describe your ideal home. Our AI will analyze neighborhoods,
                  safety, schools, and more.
                </p>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.6 }}
                className="w-full max-w-2xl"
              >
                <ChatInput
                  onSubmit={sendMessage}
                  disabled={isLoading}
                  isLanding
                  placeholder="Describe your ideal home in Irvine..."
                />
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.8 }}
              >
                <PromptChips onSelect={sendMessage} />
              </motion.div>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="split"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.4 }}
            className="flex h-full"
          >
            <div className="w-[380px] shrink-0 h-full">
              <ChatSidebar
                messages={messages}
                agentResponse={agentResponse}
                onSendMessage={sendMessage}
                isLoading={isLoading}
                streamingStatus={streamingStatus}
                onSelectProperty={setSelectedPropertyId}
                selectedPropertyId={selectedPropertyId}
              />
            </div>

            <div className="flex-1 relative h-full">
              <MapView
                properties={agentResponse?.ranked_properties ?? []}
                selectedPropertyId={selectedPropertyId}
                onSelectProperty={setSelectedPropertyId}
                defaultAmenityOverlays={defaultAmenities}
                amenityTypes={agentResponse?.default_amenity_overlays ?? []}
              />

              <DetailPanel
                property={selectedProperty}
                onClose={() => setSelectedPropertyId(null)}
              />

              {isLoading && !agentResponse && (
                <div className="absolute inset-0 flex items-center justify-center bg-[var(--bg-primary)]/60 backdrop-blur-sm z-30">
                  <div className="glass p-6 text-center space-y-3">
                    <div className="flex justify-center">
                      <div className="w-8 h-8 border-2 border-[var(--accent)] border-t-transparent rounded-full animate-spin" />
                    </div>
                    <p className="text-sm text-[var(--text-secondary)]">
                      {streamingStatus
                        ? (() => {
                            const labels: Record<string, string> = {
                              searching_properties: "Searching properties...",
                              analyzing_streetscapes: "Analyzing streetscapes...",
                              checking_crime: "Checking crime statistics...",
                              checking_flood_zones: "Checking flood zones...",
                              finding_amenities: "Finding nearby amenities...",
                              comparing_valuations: "Comparing valuations...",
                              generating_response: "Generating recommendations...",
                            };
                            return labels[streamingStatus] ?? "Processing...";
                          })()
                        : "Analyzing your preferences..."}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}
