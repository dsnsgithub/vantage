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
import { CityScene } from "@/app/components/ui/CityScene";

type AppView = "landing" | "split";

const STEP_ORDER: StreamingStatus[] = [
  "searching_properties",
  "analyzing_streetscapes",
  "checking_crime",
  "checking_flood_zones",
  "finding_amenities",
  "comparing_valuations",
  "generating_response",
];

const STEP_LABELS: Record<StreamingStatus, string> = {
  searching_properties: "Searching properties",
  analyzing_streetscapes: "Analyzing streetscapes",
  checking_crime: "Checking safety data",
  checking_flood_zones: "Checking climate risk",
  finding_amenities: "Finding nearby amenities",
  comparing_valuations: "Comparing valuations",
  generating_response: "Generating insights",
};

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

function LoadingSteps({
  currentStatus,
}: {
  currentStatus: StreamingStatus | null;
  completedStatuses: StreamingStatus[];
}) {
  const currentIdx = currentStatus ? STEP_ORDER.indexOf(currentStatus) : -1;

  return (
    <div className="liquid-glass p-6 w-[340px]">
      <div className="space-y-0">
        {STEP_ORDER.map((step, idx) => {
          const isCompleted = idx < currentIdx;
          const isCurrent = idx === currentIdx;
          const isPending = idx > currentIdx;

          return (
            <div key={step} className="flex items-stretch gap-3">
              <div className="flex flex-col items-center w-5 shrink-0">
                <motion.div
                  initial={false}
                  animate={{
                    scale: isCurrent ? 1.1 : 1,
                    opacity: isPending ? 0.3 : 1,
                  }}
                  transition={{ type: "spring", stiffness: 300, damping: 20 }}
                  className="relative flex items-center justify-center w-5 h-5"
                >
                  {isCompleted ? (
                    <motion.div
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      transition={{ type: "spring", stiffness: 400, damping: 15 }}
                      className="w-5 h-5 rounded-full bg-green-600/15 flex items-center justify-center"
                    >
                      <svg
                        width="12"
                        height="12"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="text-green-700"
                      >
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    </motion.div>
                  ) : isCurrent ? (
                    <div className="w-5 h-5 rounded-full border-2 border-[var(--accent)] border-t-transparent animate-spin" />
                  ) : (
                    <div className="w-2.5 h-2.5 rounded-full bg-[var(--border-glass)]" />
                  )}
                </motion.div>
                {idx < STEP_ORDER.length - 1 && (
                  <div
                    className="w-px flex-1 min-h-4 transition-colors duration-500"
                    style={{
                      backgroundColor: isCompleted
                        ? "rgba(22, 101, 52, 0.25)"
                        : "var(--border-glass)",
                    }}
                  />
                )}
              </div>

              <motion.div
                initial={false}
                animate={{ opacity: isPending ? 0.35 : 1 }}
                transition={{ duration: 0.3 }}
                className="pb-4 pt-0.5"
              >
                <span
                  className={`text-sm leading-none ${
                    isCompleted
                      ? "text-[var(--text-secondary)]"
                      : isCurrent
                        ? "text-[var(--text-primary)] font-medium"
                        : "text-[var(--text-muted)]"
                  }`}
                >
                  {STEP_LABELS[step]}
                </span>
              </motion.div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function Home() {
  const [view, setView] = useState<AppView>("landing");
  const [messages, setMessages] = useState<ChatMessageType[]>([]);
  const [agentResponse, setAgentResponse] = useState<AgentResponse | null>(
    null
  );
  const [streamingStatus, setStreamingStatus] =
    useState<StreamingStatus | null>(null);
  const [completedStatuses, setCompletedStatuses] = useState<
    StreamingStatus[]
  >([]);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedPropertyId, setSelectedPropertyId] = useState<string | null>(
    null
  );
  const [_streamingText, setStreamingText] = useState("");
  const abortRef = useRef<AbortController | null>(null);
  const prevStatusRef = useRef<StreamingStatus | null>(null);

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
      setCompletedStatuses([]);
      prevStatusRef.current = null;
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
                const newStatus = event.status as StreamingStatus;
                if (prevStatusRef.current && prevStatusRef.current !== newStatus) {
                  setCompletedStatuses((prev) =>
                    prev.includes(prevStatusRef.current!)
                      ? prev
                      : [...prev, prevStatusRef.current!]
                  );
                }
                prevStatusRef.current = newStatus;
                setStreamingStatus(newStatus);
              } else if (event.type === "text") {
                fullText += event.content;
                setStreamingText(fullText);
              } else if (event.type === "done") {
                if (prevStatusRef.current) {
                  setCompletedStatuses((prev) =>
                    prev.includes(prevStatusRef.current!)
                      ? prev
                      : [...prev, prevStatusRef.current!]
                  );
                }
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

  const showDroneLoading = isLoading && !agentResponse;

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
              transition={{ duration: 1.5, ease: "easeOut" }}
              className="absolute inset-0"
            >
              <CityScene />
              <div className="absolute inset-0 bg-gradient-to-t from-[var(--bg-primary)] via-[var(--bg-primary)]/60 to-[var(--bg-primary)]/10 pointer-events-none" />
            </motion.div>

            <div className="relative z-10 flex flex-col items-center justify-end h-full pb-[12vh] px-4 gap-6">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.4 }}
                className="text-center space-y-3"
              >
                <h1 className="text-5xl font-bold tracking-tight bg-gradient-to-r from-[#3a2e1e] via-[#9c7248] to-[#c4a06a] bg-clip-text text-transparent drop-shadow-lg">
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
              {showDroneLoading ? (
                <div className="absolute inset-0">
                  <CityScene
                    startLng={-117.790}
                    startLat={33.700}
                    bearing={-20}
                    pitch={72}
                    zoom={15.5}
                    lightPreset="dusk"
                    panSpeed={0.00000015}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[var(--bg-primary)]/40 to-transparent pointer-events-none" />
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
                    <LoadingSteps
                      currentStatus={streamingStatus}
                      completedStatuses={completedStatuses}
                    />
                  </div>
                </div>
              ) : (
                <>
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
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}
