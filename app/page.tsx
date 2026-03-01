"use client";

import { AnimatePresence, LayoutGroup, motion, type Variants } from "framer-motion";
import type mapboxgl from "mapbox-gl";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChatSidebar } from "@/app/components/chat/ChatSidebar";
import type { ChatSidebarNotice } from "@/app/components/chat/ChatSidebar";
import { PromptChips } from "@/app/components/chat/PromptChips";
import { AgentProgress } from "@/app/components/chat/AgentProgress";
import { streamChat } from "@/app/components/chat/chat-client";
import { useMediaQuery } from "@/app/components/chat/useMediaQuery";
import { DetailPanel } from "@/app/components/detail/DetailPanel";
import { ListingPopover } from "@/app/components/detail/ListingPopover";
import { MapView } from "@/app/components/map/MapView";
import {
  startDroneMode,
  flyToProperty,
} from "@/app/components/map/DroneLanding";
import type {
  AgentResponse,
  ChatMessage,
  ScoredProperty,
  StreamingStatus,
} from "@/lib/types";
import { ChatInput } from "@/app/components/chat/ChatInput";

const LANDING_FADE_UP: Variants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.5, ease: "easeOut" },
  },
  exit: {
    opacity: 0,
    y: -12,
    transition: { duration: 0.22, ease: "easeIn" },
  },
};

export default function Home() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [agentResponse, setAgentResponse] = useState<AgentResponse | null>(
    null,
  );
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [currentStatus, setCurrentStatus] = useState<StreamingStatus | null>(
    null,
  );
  const [completedStatuses, setCompletedStatuses] = useState<StreamingStatus[]>(
    [],
  );
  const [selectedPropertyId, setSelectedPropertyId] = useState<string | null>(
    null,
  );
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [visibleOverlays, setVisibleOverlays] = useState<string[]>([]);
  const [listingProperty, setListingProperty] =
    useState<ScoredProperty | null>(null);
  const [splashDone, setSplashDone] = useState(false);
  const [lastSubmittedPrompt, setLastSubmittedPrompt] = useState<string | null>(
    null,
  );
  const [requestNotice, setRequestNotice] =
    useState<ChatSidebarNotice | null>(null);

  const isMobile = useMediaQuery("(max-width: 767px)");
  const splashMinElapsed = useRef(false);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const droneCancelRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      splashMinElapsed.current = true;
      if (mapRef.current) {
        setSplashDone(true);
      }
    }, 4200);
    return () => window.clearTimeout(timer);
  }, []);

  const selectedProperty =
    agentResponse?.ranked_properties.find(
      (entry) => entry.property.id === selectedPropertyId,
    ) ?? null;

  const stopMapMotion = useCallback(() => {
    if (droneCancelRef.current) {
      droneCancelRef.current();
      droneCancelRef.current = null;
    }
  }, []);

  const startLoadingDrift = useCallback(() => {
    if (!mapRef.current) {
      return;
    }

    const map = mapRef.current;
    let bearing = map.getBearing();
    let drifting = true;

    const drift = () => {
      if (!drifting) return;
      bearing += 0.003;
      map.setBearing(bearing);
      requestAnimationFrame(drift);
    };

    drift();
    droneCancelRef.current = () => {
      drifting = false;
    };
  }, []);

  const restartLandingState = useCallback(() => {
    stopMapMotion();

    setAgentResponse(null);
    setMessages([]);
    setIsLoading(false);
    setErrorMessage(null);
    setCurrentStatus(null);
    setCompletedStatuses([]);
    setSelectedPropertyId(null);
    setHasSubmitted(false);
    setVisibleOverlays([]);
    setListingProperty(null);
    setRequestNotice(null);

    if (mapRef.current) {
      droneCancelRef.current = startDroneMode(mapRef.current);
    }
  }, [stopMapMotion]);

  const handleMapReady = useCallback(
    (map: mapboxgl.Map) => {
      mapRef.current = map;
      if (!hasSubmitted) {
        droneCancelRef.current = startDroneMode(map);
      }
      if (splashMinElapsed.current) {
        setSplashDone(true);
      }
    },
    [hasSubmitted],
  );

  const handleSelectProperty = (id: string) => {
    setSelectedPropertyId(id);
    setVisibleOverlays([]);

    const prop = agentResponse?.ranked_properties.find(
      (p) => p.property.id === id,
    );
    if (prop && mapRef.current) {
      mapRef.current.flyTo({
        center: [prop.property.lng, prop.property.lat],
        zoom: 16.5,
        pitch: 65,
        bearing: -30,
        duration: 1800,
        essential: true,
      });
    }
  };

  useEffect(() => {
    if (!agentResponse || !mapRef.current) return;
    const top = agentResponse.ranked_properties[0];
    if (!top) return;

    flyToProperty(mapRef.current, top.property.lat, top.property.lng);
  }, [agentResponse]);

  const handleSubmit = useCallback(async (message: string) => {
    const trimmedMessage = message.trim();
    if (!trimmedMessage || isLoading) {
      return;
    }

    setErrorMessage(null);
    setRequestNotice(null);
    setLastSubmittedPrompt(trimmedMessage);
    const hadResults = (agentResponse?.ranked_properties.length ?? 0) > 0;
    const previousResponse = agentResponse;

    stopMapMotion();

    const userMessage: ChatMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content: trimmedMessage,
      timestamp: Date.now(),
    };

    const nextMessages = [...messages, userMessage];
    setMessages(nextMessages);
    setHasSubmitted(true);
    setIsLoading(true);
    setCurrentStatus("searching_properties");
    setCompletedStatuses([]);
    startLoadingDrift();

    try {
      await streamChat(
        nextMessages.map(({ role, content }) => ({ role, content })),
        {
          onStatus: (status) => {
            setCurrentStatus((prev) => {
              if (prev && prev !== status) {
                setCompletedStatuses((existing) =>
                  existing.includes(prev) ? existing : [...existing, prev],
                );
              }
              return status;
            });
          },
          onResult: (data) => {
            stopMapMotion();
            const hasRankedProperties = data.ranked_properties.length > 0;

            if (!hasRankedProperties) {
              setIsLoading(false);
              setCurrentStatus(null);
              setCompletedStatuses([]);
              setErrorMessage(null);
              setRequestNotice({
                tone: "warning",
                title: hadResults
                  ? "Keeping your current shortlist"
                  : "No matching homes yet",
                message: hadResults
                  ? "That follow-up did not surface stronger matches, so the current shortlist is still on screen."
                  : "Try broadening the budget, reducing one constraint, or starting with a simpler neighborhood request.",
              });
              setMessages((existing) => [
                ...existing,
                {
                  id: crypto.randomUUID(),
                  role: "assistant",
                  content:
                    data.reasoning ||
                    "I could not find strong matches for that request yet.",
                  timestamp: Date.now(),
                },
              ]);
              if (!hadResults) {
                setAgentResponse(null);
                setSelectedPropertyId(null);
                setVisibleOverlays([]);
              }
              return;
            }

            setAgentResponse(data);
            setSelectedPropertyId(
              data.ranked_properties[0]?.property.id ?? null,
            );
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
            setRequestNotice(null);
          },
          onText: (content) => {
            stopMapMotion();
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
            setRequestNotice(
              hadResults
                ? null
                : {
                    tone: "info",
                    title: "Text answer ready",
                    message:
                      "The assistant replied with guidance instead of ranked listings. You can retry the prompt or simplify the request.",
                  },
            );
          },
          onError: (messageText) => {
            stopMapMotion();
            setIsLoading(false);
            setCurrentStatus(null);
            setErrorMessage(messageText);
            setRequestNotice({
              tone: "error",
              title: hadResults
                ? "Couldn’t update your shortlist"
                : "Couldn’t load homes yet",
              message: hadResults
                ? "Your previous results are still available. Retry the last prompt when you’re ready."
                : "The request did not complete. Retry the prompt or start over with one of the guided examples.",
            });
            if (!hadResults) {
              setAgentResponse(previousResponse ?? null);
            }
          },
        },
        agentResponse,
      );
    } catch (error) {
      console.error("[chat] Stream error:", error);
      setErrorMessage("Something went wrong. Please try again.");
      setIsLoading(false);
      setCurrentStatus(null);
      stopMapMotion();
      setRequestNotice({
        tone: "error",
        title: "The request did not finish",
        message:
          "Retry the last prompt or start over with a simpler request.",
      });
    }
  }, [agentResponse, isLoading, messages, startLoadingDrift, stopMapMotion]);

  return (
    <LayoutGroup>
    <main className="relative h-screen overflow-hidden">
      {/* Splash background — fades out independently */}
      <AnimatePresence>
        {!splashDone && (
          <motion.div
            key="splash-bg"
            exit={{ opacity: 0 }}
            transition={{ duration: 1.4, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-none absolute inset-0 z-50 overflow-hidden"
            style={{
              background:
                "linear-gradient(180deg, #fcf8f0 0%, #f7f1e6 48%, #f1e7d6 100%)",
            }}
          >
            <div
              className="absolute inset-0"
              style={{
                background:
                  "linear-gradient(rgba(137,114,82,0.12) 1px, transparent 1px), linear-gradient(90deg, rgba(137,114,82,0.02) 1px, transparent 1px)",
                backgroundSize: "56px 56px",
              }}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Splash content — motto, divider, dots fade out; title stays opaque via layoutId */}
      <AnimatePresence>
        {!splashDone && (
          <motion.div
            key="splash-content"
            className="absolute inset-0 z-50 flex items-center justify-center overflow-visible"
          >
            <motion.div
              className="flex flex-col items-center gap-3"
              initial="hidden"
              animate="visible"
              variants={{
                hidden: {},
                visible: {
                  transition: { staggerChildren: 0.5, delayChildren: 0.4 },
                },
              }}
            >
              <motion.h1
                layoutId="vantage-title"
                variants={{
                  hidden: { opacity: 0, y: 30 },
                  visible: {
                    opacity: 1,
                    y: 0,
                    transition: { duration: 3, ease: [0.16, 1, 0.3, 1] },
                  },
                }}
                transition={{ layout: { duration: 1.0, ease: [0.22, 1, 0.36, 1] } }}
                className="max-w-4xl px-4 py-2 text-6xl font-semibold leading-none tracking-[-0.06em] text-transparent bg-clip-text bg-gradient-to-b from-[#1e170e] via-[#54483a] to-[#1e170e] sm:text-7xl md:text-9xl"
              >
                Vantage
              </motion.h1>

              <motion.div
                variants={{
                  hidden: { scaleX: 0 },
                  visible: {
                    scaleX: 1,
                    transition: { duration: 2.5, ease: [0.7, 1, 0.36, 1] },
                  },
                }}
                exit={{ opacity: 0 }}
                className="h-px w-150 origin-center bg-gradient-to-r from-transparent via-[var(--text-muted)] to-transparent opacity-40"
              />

              <motion.p
                variants={{
                  hidden: { opacity: 0, y: 16 },
                  visible: {
                    opacity: 1,
                    y: 0,
                    transition: { duration: 1.2, ease: "easeOut" },
                  },
                }}
                exit={{ opacity: 0, y: -8, transition: { duration: 0.5 } }}
                className="text-center text-xl font-medium tracking-wide text-[var(--text-primary)] sm:text-2xl"
              >
                AI-powered home search that understands what matters to you.
              </motion.p>

              <motion.div
                variants={{
                  hidden: { opacity: 0 },
                  visible: {
                    opacity: 1,
                    transition: { duration: 0.8, delay: 0.3 },
                  },
                }}
                exit={{ opacity: 0, transition: { duration: 0.3 } }}
                className="mt-5 flex items-center gap-2.5"
              >
                <motion.span
                  animate={{ opacity: [0.2, 1, 0.2] }}
                  transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
                  className="block h-1.5 w-1.5 rounded-full bg-[var(--text-muted)]"
                />
                <motion.span
                  animate={{ opacity: [0.2, 1, 0.2] }}
                  transition={{ duration: 2, repeat: Infinity, ease: "easeInOut", delay: 0.3 }}
                  className="block h-1.5 w-1.5 rounded-full bg-[var(--text-muted)]"
                />
                <motion.span
                  animate={{ opacity: [0.2, 1, 0.2] }}
                  transition={{ duration: 2, repeat: Infinity, ease: "easeInOut", delay: 0.6 }}
                  className="block h-1.5 w-1.5 rounded-full bg-[var(--text-muted)]"
                />
              </motion.div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Map — always mounted, fills entire screen */}
      <div className="absolute inset-0">
        <MapView
          properties={agentResponse?.ranked_properties}
          selectedPropertyId={selectedPropertyId}
          onSelectProperty={handleSelectProperty}
          defaultAmenityOverlays={agentResponse?.default_amenity_overlays ?? []}
          visibleOverlays={visibleOverlays}
          selectedProperty={selectedProperty}
          onMapReady={handleMapReady}
        />
      </div>

      {/* Light landing gradient — just enough for text contrast */}
      <AnimatePresence>
        {!hasSubmitted && (
          <motion.div
            key="landing-gradient"
            exit={{ opacity: 0 }}
            transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-none absolute inset-0 z-10"
          >
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_40%,rgba(255,248,235,0.18)_100%)]" />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Immersive loading vignette — during agent processing */}
      <AnimatePresence>
        {isLoading && hasSubmitted && (
          <motion.div
            key="loading-vignette"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.8 } }}
            className="pointer-events-none absolute inset-0 z-10"
          >
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_30%,rgba(255,248,235,0.45)_100%)]" />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Agent progress — visual step-by-step tool calls */}
      <AnimatePresence>
        {isLoading && hasSubmitted && currentStatus && (
          <motion.div
            key="agent-progress"
            className={`absolute z-20 ${
              isMobile
                ? "left-1/2 top-20 -translate-x-1/2"
                : ""
            }`}
            style={
              isMobile
                ? undefined
                : {
                    top: "50%",
                    left: "calc(420px + (100vw - 420px) / 2)",
                    transform: "translate(-50%, -50%)",
                  }
            }
          >
            <AgentProgress
              currentStatus={currentStatus}
              completedStatuses={completedStatuses}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Landing content — branding, input, chips */}
      <AnimatePresence>
        {!hasSubmitted && splashDone && (
          <motion.section
            key="landing-content"
            initial="hidden"
            animate="visible"
            exit="exit"
            variants={{
              hidden: {},
              visible: {
                transition: { staggerChildren: 0.12, delayChildren: 0.3 },
              },
              exit: {
                transition: { staggerChildren: 0.05, staggerDirection: -1 },
              },
            }}
            className="absolute inset-0 z-20 flex items-center justify-center px-6 pb-25"
          >
            <div className="flex w-full max-w-5xl flex-col items-center text-center">
              <motion.h1
                layoutId="vantage-title"
                transition={{ layout: { duration: 1.0, ease: [0.22, 1, 0.36, 1] } }}
                className="max-w-4xl px-4 py-2 text-6xl font-semibold leading-none tracking-[-0.06em] text-transparent bg-clip-text bg-gradient-to-b from-[#1e170e] via-[#54483a] to-[#1e170e] sm:text-7xl md:text-9xl"
              >
                Vantage
              </motion.h1>
              <motion.div
                variants={LANDING_FADE_UP}
                className="mt-2 w-full max-w-2xl"
              >
                <ChatInput
                  onSubmit={handleSubmit}
                  placeholder="Describe your ideal home and neighborhood..."
                />
              </motion.div>
              <motion.div variants={LANDING_FADE_UP} className="mt-3">
                <PromptChips onSelect={handleSubmit} />
              </motion.div>
              <motion.div
                variants={LANDING_FADE_UP}
                className="mt-5 w-full max-w-xl"
              >
                <div className="rounded-[28px] border border-[rgba(119,100,71,0.12)] bg-[rgba(255,248,235,0.72)] px-5 py-4 text-left shadow-[0_24px_48px_rgba(87,67,41,0.08)] backdrop-blur-xl">
                  <p className="text-xs font-medium uppercase tracking-[0.24em] text-[var(--text-muted)]">
                    Demo Flow
                  </p>
                  <p className="mt-2 text-sm text-[var(--text-secondary)]">
                    Start with:
                    {" "}
                    <span className="font-medium text-[var(--text-primary)]">
                      &ldquo;Quiet family home near good schools in Irvine under $800k&rdquo;
                    </span>
                  </p>
                  <p className="mt-2 text-sm text-[var(--text-secondary)]">
                    Then show the top result, open the detail panel, pop the full
                    listing, and finish with one follow-up refinement.
                  </p>
                </div>
              </motion.div>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      {/* Sidebar — slides in after submission */}
      <AnimatePresence>
        {hasSubmitted && (
          <motion.aside
            key="sidebar"
            initial={
              isMobile ? { y: "100%", opacity: 0 } : { x: -420, opacity: 0 }
            }
            animate={{ x: 0, y: 0, opacity: 1 }}
            exit={
              isMobile ? { y: "100%", opacity: 0 } : { x: -420, opacity: 0 }
            }
            transition={{
              type: "spring",
              damping: 28,
              stiffness: 220,
              delay: 0.1,
            }}
            className={
              isMobile
                ? "absolute inset-x-0 bottom-0 z-20 h-[58vh] min-h-[400px] overflow-hidden rounded-t-[28px] border-t border-[rgba(119,100,71,0.14)] bg-[rgba(255,248,235,0.82)] shadow-[0_-18px_48px_rgba(87,67,41,0.16)] backdrop-blur-2xl"
                : "absolute inset-y-0 left-0 z-20 w-[420px] max-w-[92vw] overflow-hidden border-r border-[rgba(119,100,71,0.14)] bg-[rgba(255,248,235,0.72)] shadow-[18px_0_48px_rgba(87,67,41,0.08)] backdrop-blur-2xl"
            }
          >
            <ChatSidebar
              messages={messages}
              agentResponse={agentResponse}
              onSendMessage={handleSubmit}
              isLoading={isLoading}
              currentStatus={currentStatus}
              selectedPropertyId={selectedPropertyId}
              onSelectProperty={handleSelectProperty}
              onReset={restartLandingState}
              onRetry={
                lastSubmittedPrompt
                  ? () => void handleSubmit(lastSubmittedPrompt)
                  : undefined
              }
              notice={requestNotice}
              onDismissNotice={() => setRequestNotice(null)}
            />
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Error banner */}
      {errorMessage && (
        <div className="absolute left-1/2 top-6 z-30 -translate-x-1/2 px-4">
          <div className="w-[min(92vw,560px)] rounded-[24px] border border-[rgba(185,114,91,0.24)] bg-[rgba(255,248,235,0.95)] px-4 py-3 text-sm text-[rgba(148,82,62,1)] shadow-lg backdrop-blur-md">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-medium text-[rgba(122,68,51,1)]">
                  Request needs another try
                </p>
                <p className="mt-1 text-[rgba(148,82,62,1)]">{errorMessage}</p>
              </div>
              <button
                type="button"
                onClick={() => setErrorMessage(null)}
                className="rounded-full p-1 transition-colors hover:bg-[rgba(185,114,91,0.12)]"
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
            <div className="mt-3 flex flex-wrap gap-2">
              {lastSubmittedPrompt ? (
                <button
                  type="button"
                  onClick={() => void handleSubmit(lastSubmittedPrompt)}
                  className="rounded-full bg-[rgba(160,137,104,0.96)] px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#8d7759]"
                >
                  Retry last prompt
                </button>
              ) : null}
              <button
                type="button"
                onClick={restartLandingState}
                className="rounded-full border border-[rgba(185,114,91,0.2)] px-3 py-1.5 text-xs font-medium text-[rgba(122,68,51,1)] transition-colors hover:bg-[rgba(185,114,91,0.08)]"
              >
                Start over
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Detail panel */}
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
        activeOverlays={visibleOverlays}
        onViewListing={() => setListingProperty(selectedProperty)}
      />

      {/* Listing popover */}
      <ListingPopover
        property={listingProperty}
        onClose={() => setListingProperty(null)}
      />
    </main>
    </LayoutGroup>
  );
}
