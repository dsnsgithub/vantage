"use client";

import { AnimatePresence, motion } from "framer-motion";
import type { StreamingStatus } from "@/lib/types";

interface AgentStep {
  status: StreamingStatus;
  label: string;
  description: string;
  icon: React.ReactNode;
}

const STEPS: AgentStep[] = [
  {
    status: "searching_properties",
    label: "Searching Irvine listings",
    description: "Scanning for homes that match the budget and lifestyle.",
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="11" cy="11" r="8" />
        <line x1="21" y1="21" x2="16.65" y2="16.65" />
      </svg>
    ),
  },
  {
    status: "analyzing_streetscapes",
    label: "Reading the street feel",
    description: "Checking greenery, walkability, and how the block presents.",
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
        <polyline points="10 17 15 12 10 7" />
        <line x1="15" y1="12" x2="3" y2="12" />
      </svg>
    ),
  },
  {
    status: "checking_crime",
    label: "Checking neighborhood safety",
    description: "Comparing crime patterns near the shortlist.",
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
      </svg>
    ),
  },
  {
    status: "checking_flood_zones",
    label: "Reviewing climate risk",
    description: "Looking for flood-zone tradeoffs before ranking.",
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z" />
      </svg>
    ),
  },
  {
    status: "finding_amenities",
    label: "Finding daily essentials",
    description: "Looking for schools, parks, transit, and useful nearby places.",
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
        <circle cx="12" cy="10" r="3" />
      </svg>
    ),
  },
  {
    status: "comparing_valuations",
    label: "Comparing home values",
    description: "Checking price position against nearby comparable sales.",
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <line x1="12" y1="1" x2="12" y2="23" />
        <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
      </svg>
    ),
  },
  {
    status: "generating_response",
    label: "Finalizing the shortlist",
    description: "Turning the tradeoffs into a clear recommendation.",
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
      </svg>
    ),
  },
];

const CHECK_ICON = (
  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="20 6 9 17 4 12" />
  </svg>
);

export interface AgentProgressProps {
  currentStatus: StreamingStatus | null;
  completedStatuses: StreamingStatus[];
}

type StepState = "pending" | "active" | "complete";

function getStepState(
  step: StreamingStatus,
  currentStatus: StreamingStatus | null,
  completedStatuses: StreamingStatus[],
): StepState {
  if (completedStatuses.includes(step)) return "complete";
  if (step === currentStatus) return "active";
  return "pending";
}

export function AgentProgress({ currentStatus, completedStatuses }: AgentProgressProps) {
  if (!currentStatus && completedStatuses.length === 0) return null;

  const activeStep = STEPS.find((step) => step.status === currentStatus) ?? null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -12, scale: 0.97 }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      className="glass w-[340px] bg-[rgba(255,249,240,0.98)] px-5 py-5"
    >
      <div className="mb-3 border-b border-[rgba(119,100,71,0.08)] pb-3">
        <p className="text-xs font-medium uppercase tracking-[0.24em] text-[var(--text-muted)]">
          Building your shortlist
        </p>
        <p className="mt-1 text-sm leading-relaxed text-[var(--text-secondary)]">
          Working through the strongest homes first so the next view feels intentional.
        </p>
      </div>
      <div className="flex flex-col gap-1">
        {STEPS.map((step, i) => {
          const state = getStepState(step.status, currentStatus, completedStatuses);

          return (
            <motion.div
              key={step.status}
              initial={{ opacity: 0, x: -12 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.4, delay: i * 0.06, ease: "easeOut" }}
              className="relative flex items-center gap-3 rounded-xl px-3 py-2.5"
            >
              {/* Connector line */}
              {i < STEPS.length - 1 && (
                <div className="absolute left-[22px] top-[34px] h-[14px] w-px bg-[rgba(137,114,82,0.12)]" />
              )}

              {/* Icon container */}
              <div className="relative flex-shrink-0">
                <AnimatePresence mode="wait">
                  {state === "complete" ? (
                    <motion.div
                      key="complete"
                      initial={{ scale: 0.5, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                      className="flex h-7 w-7 items-center justify-center rounded-full bg-[rgba(120,135,94,0.18)] text-[rgba(90,110,63,0.9)]"
                    >
                      {CHECK_ICON}
                    </motion.div>
                  ) : state === "active" ? (
                    <motion.div
                      key="active"
                      initial={{ scale: 0.8, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      className="relative flex h-7 w-7 items-center justify-center rounded-full bg-[rgba(188,150,95,0.15)] text-[var(--text-primary)]"
                    >
                      <motion.div
                        animate={{ scale: [1, 1.5, 1], opacity: [0.4, 0, 0.4] }}
                        transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
                        className="absolute inset-0 rounded-full bg-[rgba(188,150,95,0.2)]"
                      />
                      {step.icon}
                    </motion.div>
                  ) : (
                    <motion.div
                      key="pending"
                      className="flex h-7 w-7 items-center justify-center rounded-full bg-[rgba(137,114,82,0.06)] text-[var(--text-muted)]"
                    >
                      {step.icon}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Label */}
              <motion.span
                animate={{
                  color: state === "active"
                    ? "var(--text-primary)"
                    : state === "complete"
                      ? "var(--text-secondary)"
                      : "var(--text-muted)",
                  opacity: state === "pending" ? 0.5 : 1,
                }}
                transition={{ duration: 0.3 }}
                className="text-sm font-medium"
              >
                {step.label}
              </motion.span>

              {/* Active indicator dot */}
              {state === "active" && (
                <motion.span
                  initial={{ opacity: 0, scale: 0 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="ml-auto"
                >
                  <motion.span
                    animate={{ opacity: [0.4, 1, 0.4] }}
                    transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
                    className="block h-1.5 w-1.5 rounded-full bg-[rgba(188,150,95,0.7)]"
                  />
                </motion.span>
              )}
            </motion.div>
          );
        })}
      </div>
      {activeStep ? (
        <div className="mt-4 rounded-2xl border border-[rgba(119,100,71,0.08)] bg-[rgba(255,248,235,0.72)] px-4 py-3">
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-[var(--text-muted)]">
            Now
          </p>
          <p className="mt-1 text-sm font-medium text-[var(--text-primary)]">
            {activeStep.label}
          </p>
          <p className="mt-1 text-sm leading-relaxed text-[var(--text-secondary)]">
            {activeStep.description}
          </p>
        </div>
      ) : null}
    </motion.div>
  );
}
