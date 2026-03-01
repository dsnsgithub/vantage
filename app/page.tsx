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

      {/* Landing gradient overlay — fades out on submit */}
      <AnimatePresence>
        {!hasSubmitted && (
          <motion.div
            key="landing-gradient"
            exit={{ opacity: 0 }}
            transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-none absolute inset-0 z-10"
          >
            <div className="absolute inset-0 bg-gradient-to-t from-[rgba(255,248,235,0.97)] via-[rgba(255,248,235,0.65)] to-[rgba(255,248,235,0.25)]" />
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
        {!hasSubmitted && (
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
            className="absolute inset-0 z-20 flex items-end justify-start px-6 pb-8 pt-16 sm:px-10 sm:pb-10 md:px-14 md:pb-14"
          >
            <div className="flex w-full max-w-3xl flex-col items-start text-left">
              <motion.p
                variants={LANDING_FADE_UP}
                className="mb-4 text-xs uppercase tracking-[0.45em] text-[var(--text-muted)] drop-shadow-[0_1px_2px_rgba(255,248,235,0.8)]"
              >
                IrvineHacks 2026
              </motion.p>
              <motion.h1
                variants={LANDING_FADE_UP}
                className="max-w-4xl text-4xl font-semibold tracking-[-0.06em] text-[var(--text-primary)] drop-shadow-[0_2px_8px_rgba(255,248,235,0.9)] sm:text-5xl md:text-7xl"
              >
                Vantage
              </motion.h1>
              <motion.p
                variants={LANDING_FADE_UP}
                className="mt-5 max-w-2xl text-base leading-7 text-[var(--text-secondary)] drop-shadow-[0_1px_3px_rgba(255,248,235,0.9)] sm:text-lg sm:leading-8"
              >
                Describe your ideal home and neighborhood. Vantage combines
                pricing, safety, flood, amenities, and street-level context into
                one ranked search.
              </motion.p>
              <motion.div
                variants={LANDING_FADE_UP}
                className="mt-8 w-full max-w-2xl sm:mt-10"
              >
                <ChatInput
                  onSubmit={handleSubmit}
                  placeholder="Describe your ideal home and neighborhood..."
                />
              </motion.div>
              <motion.div
                variants={LANDING_FADE_UP}
                className="mt-6 w-full max-w-3xl sm:mt-8"
              >
                <PromptChips onSelect={handleSubmit} align="left" />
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
