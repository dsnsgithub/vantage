"use client";

import { AnimatePresence, motion, type Variants } from "framer-motion";
import type mapboxgl from "mapbox-gl";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChatSidebar } from "@/app/components/chat/ChatSidebar";
import { PromptChips } from "@/app/components/chat/PromptChips";
import { StatusBar } from "@/app/components/chat/StatusBar";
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
  const [selectedPropertyId, setSelectedPropertyId] = useState<string | null>(
    null,
  );
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [visibleOverlays, setVisibleOverlays] = useState<string[]>([]);
  const [listingProperty, setListingProperty] =
    useState<ScoredProperty | null>(null);
  const [mapReady, setMapReady] = useState(false);

  const isMobile = useMediaQuery("(max-width: 767px)");

  const mapRef = useRef<mapboxgl.Map | null>(null);
  const droneCancelRef = useRef<(() => void) | null>(null);

  const selectedProperty =
    agentResponse?.ranked_properties.find(
      (entry) => entry.property.id === selectedPropertyId,
    ) ?? null;

  const handleMapReady = useCallback(
    (map: mapboxgl.Map) => {
      mapRef.current = map;
      if (!hasSubmitted) {
        droneCancelRef.current = startDroneMode(map);
      }
      setMapReady(true);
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

  const handleSubmit = async (message: string) => {
    setErrorMessage(null);

    if (droneCancelRef.current) {
      droneCancelRef.current();
      droneCancelRef.current = null;
    }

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

    if (mapRef.current) {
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
    }

    try {
      await streamChat(
        nextMessages.map(({ role, content }) => ({ role, content })),
        {
          onStatus: (status) => {
            setCurrentStatus(status);
          },
          onResult: (data) => {
            if (droneCancelRef.current) {
              droneCancelRef.current();
              droneCancelRef.current = null;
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
          },
          onText: (content) => {
            if (droneCancelRef.current) {
              droneCancelRef.current();
              droneCancelRef.current = null;
            }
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
            if (droneCancelRef.current) {
              droneCancelRef.current();
              droneCancelRef.current = null;
            }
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
    <main className="relative h-screen overflow-hidden">
      {/* Loading screen — covers everything until map is ready */}
      <AnimatePresence>
        {!mapReady && (
          <motion.div
            key="loading-screen"
            exit={{ opacity: 0 }}
            transition={{ duration: 0.6, ease: "easeOut" }}
            className="absolute inset-0 z-50 flex items-center justify-center bg-[var(--bg-primary)]"
          >
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.4 }}
              className="text-sm tracking-[0.3em] uppercase text-[var(--text-muted)]"
            >
              Loading
            </motion.p>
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
            <div className="absolute inset-0 bg-gradient-to-t from-[rgba(255,248,235,0.22)] via-[rgba(255,248,235,0.07)] to-transparent" />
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

      {/* Immersive loading status — centered over the drifting map */}
      <AnimatePresence>
        {isLoading && hasSubmitted && currentStatus && (
          <motion.div
            key="immersive-status"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.4 }}
            className="absolute bottom-12 left-1/2 z-20 -translate-x-1/2"
          >
            <StatusBar status={currentStatus} variant="pill" />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Landing content — branding, input, chips */}
      <AnimatePresence>
        {!hasSubmitted && mapReady && (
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
            className="absolute inset-0 z-20 flex items-center justify-center px-6"
          >
            <div className="flex w-full max-w-5xl flex-col items-center text-center">
              <motion.h1
                variants={LANDING_FADE_UP}
                className="max-w-4xl font-[family-name:var(--font-playfair)] text-6xl font-medium tracking-[-0.02em] text-transparent bg-clip-text bg-gradient-to-b from-[#1e170e] via-[#54483a] to-[#1e170e] sm:text-7xl md:text-9xl"
              >
                Vantage
              </motion.h1>
              <motion.div
                variants={LANDING_FADE_UP}
                className="mt-1.5 w-full max-w-2xl"
              >
                <ChatInput
                  onSubmit={handleSubmit}
                  placeholder="Describe your ideal home and neighborhood..."
                />
              </motion.div>
              <motion.div variants={LANDING_FADE_UP} className="mt-5">
                <PromptChips onSelect={handleSubmit} />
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
            />
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Error banner */}
      {errorMessage && (
        <div className="absolute left-1/2 top-6 z-30 -translate-x-1/2 px-4">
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
  );
}
