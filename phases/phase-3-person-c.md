# Phase 3 — Person C (Chat UI + UX)

**Branch:** `phase-3/person-c`
**Role:** Add the animated landing-to-split-view transition (Framer Motion), build sidebar result cards with mini score bars and AI summaries, implement preference chips with hover highlighting, and wire Person B's detail panel into the page.
**Time budget:** ~5-6 hours
**Depends on:** Phase 2 merged (chat UI, map, and SSE client all working)

Read `AGENTS.md` at the project root before starting. Follow all coding conventions listed there.

---

## Pre-flight

```bash
git checkout main && git pull
git checkout -b phase-3/person-c
```

---

## Task 1: Add animated landing-to-split-view transition

Update `app/page.tsx` to use Framer Motion for a smooth transition when the user submits their first query.

### Behavior:
- **Landing state**: Full-screen centered layout with "Vantage" title, chat input, prompt chips
- **Split state**: Sidebar on the left (400px), map on the right
- On first submission, the landing content animates out and the split view animates in
- The chat input slides from center to the sidebar bottom
- The map fades in from the right

### Implementation with `AnimatePresence`:

```tsx
"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import type { ChatMessage, AgentResponse, StreamingStatus } from "@/lib/types";
// ... other imports

export default function Home() {
  const [hasSubmitted, setHasSubmitted] = useState(false);
  // ... other state

  return (
    <AnimatePresence mode="wait">
      {!hasSubmitted ? (
        <motion.main
          key="landing"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, y: -30 }}
          transition={{ duration: 0.4, ease: "easeInOut" }}
          className="flex min-h-screen flex-col items-center justify-center gap-8 px-6"
        >
          {/* Title */}
          <div className="text-center">
            <p className="mb-3 text-xs uppercase tracking-[0.45em] text-[var(--text-muted)]">
              IrvineHacks 2026
            </p>
            <h1 className="mb-2 text-5xl font-semibold tracking-tight">Vantage</h1>
            <p className="text-[var(--text-secondary)]">
              Describe your ideal home and neighborhood
            </p>
          </div>

          {/* Chat input */}
          <div className="w-full max-w-xl">
            <ChatInput onSubmit={handleSubmit} placeholder="Quiet family home near good schools..." />
          </div>

          {/* Prompt chips */}
          <PromptChips onSelect={handleSubmit} />
        </motion.main>
      ) : (
        <motion.div
          key="split"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.5, ease: "easeOut" }}
          className="flex h-screen"
        >
          {/* Sidebar */}
          <motion.div
            initial={{ x: -50, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            transition={{ duration: 0.4, delay: 0.1, ease: "easeOut" }}
            className="flex h-full w-[400px] min-w-[400px] flex-col border-r border-[rgba(119,100,71,0.14)]"
          >
            <ChatSidebar ... />
          </motion.div>

          {/* Map */}
          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, delay: 0.2, ease: "easeOut" }}
            className="relative flex-1"
          >
            <MapView ... />
            {isLoading && currentStatus && (
              <div className="absolute left-1/2 top-4 z-10 -translate-x-1/2">
                <StatusBar status={currentStatus} />
              </div>
            )}
          </motion.div>

          {/* Detail Panel — rendered by Person B's component */}
          <DetailPanel
            property={selectedProperty}
            onClose={() => setSelectedPropertyId(null)}
            onToggleOverlay={(dim) => { /* Phase 4 */ }}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
```

### Helper to find selected property:

```typescript
const selectedProperty = agentResponse?.ranked_properties.find(
  (sp) => sp.property.id === selectedPropertyId
) ?? null;
```

**Files touched:** `app/page.tsx`

---

## Task 2: Build result cards in the sidebar

Create a new component `app/components/chat/ResultCard.tsx` for the property result cards that appear in the sidebar after the agent responds.

### Behavior:
- Displays: address, price, beds/baths/sqft, mini score bar, 1-sentence AI summary
- Clicking a card calls `onSelect(propertyId)` to select it on the map and open the detail panel
- Selected card has a highlighted border/background
- Cards should feel compact but informative

### Props:
```typescript
export interface ResultCardProps {
  property: ScoredProperty;
  rank: number;
  isSelected: boolean;
  onSelect: () => void;
}
```

### Styling:
```tsx
"use client";

import type { ScoredProperty } from "@/lib/types";
import { GLOW_THRESHOLDS } from "@/lib/constants";

export interface ResultCardProps {
  property: ScoredProperty;
  rank: number;
  isSelected: boolean;
  onSelect: () => void;
}

export function ResultCard({ property, rank, isSelected, onSelect }: ResultCardProps) {
  const { property: p, overall_score, ai_summary } = property;

  const scoreColor =
    overall_score >= GLOW_THRESHOLDS.great
      ? "rgb(111,143,108)"
      : overall_score >= GLOW_THRESHOLDS.decent
        ? "rgb(192,145,79)"
        : "rgb(185,114,91)";

  return (
    <button
      onClick={onSelect}
      className={`w-full rounded-xl border px-4 py-3 text-left transition-all ${
        isSelected
          ? "border-[var(--accent)] bg-[var(--accent-soft)]"
          : "border-[rgba(119,100,71,0.1)] bg-[rgba(255,248,235,0.5)] hover:bg-[rgba(255,248,235,0.8)] hover:shadow-[0_8px_24px_rgba(120,96,63,0.08)]"
      }`}
    >
      {/* Top row: rank + address + price */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
            style={{ backgroundColor: scoreColor }}
          >
            {rank}
          </span>
          <span className="text-sm font-medium leading-snug">{p.address.split(",")[0]}</span>
        </div>
        <span className="shrink-0 text-sm font-semibold">${p.price.toLocaleString()}</span>
      </div>

      {/* Details row */}
      <div className="mt-1.5 flex gap-2 text-xs text-[var(--text-muted)]">
        <span>{p.beds}bd / {p.baths}ba</span>
        <span>{p.sqft.toLocaleString()} sqft</span>
        <span>{p.property_type.replace("_", " ")}</span>
      </div>

      {/* Mini score bar */}
      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[rgba(119,100,71,0.08)]">
        <div
          className="h-full rounded-full transition-all"
          style={{
            width: `${(overall_score / 10) * 100}%`,
            backgroundColor: scoreColor,
          }}
        />
      </div>

      {/* AI summary */}
      <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">{ai_summary}</p>
    </button>
  );
}
```

**Files touched:** `app/components/chat/ResultCard.tsx` (new file in your ownership zone)

---

## Task 3: Build preference chips component

Create `app/components/chat/PreferenceChips.tsx` for the user's extracted preference indicators that appear at the top of the sidebar after results load.

### Behavior:
- Receives `chips: PreferenceChip[]` from the `AgentResponse`
- Renders each chip as a small tag with a colored indicator
- `score: "high"` → sage accent, `"medium"` → ochre, `"low"` → terracotta
- Hovering a chip is informational for now (Phase 4 could add highlighting of matching properties on the map)

### Implementation:

```tsx
"use client";

import type { PreferenceChip } from "@/lib/types";

export interface PreferenceChipsProps {
  chips: PreferenceChip[];
}

const SCORE_COLORS = {
  high: "rgb(111,143,108)",
  medium: "rgb(192,145,79)",
  low: "rgb(185,114,91)",
};

export function PreferenceChips({ chips }: PreferenceChipsProps) {
  if (!chips.length) return null;

  return (
    <div className="flex flex-wrap gap-2">
      {chips.map((chip) => (
        <span
          key={chip.label}
          className="inline-flex items-center gap-1.5 rounded-full border border-[rgba(119,100,71,0.12)] bg-[rgba(255,248,235,0.7)] px-3 py-1 text-xs font-medium text-[var(--text-secondary)]"
        >
          <span
            className="h-2 w-2 rounded-full"
            style={{ backgroundColor: SCORE_COLORS[chip.score] }}
          />
          {chip.label}
        </span>
      ))}
    </div>
  );
}
```

**Files touched:** `app/components/chat/PreferenceChips.tsx` (new file)

---

## Task 4: Update `ChatSidebar.tsx` to show results

Enhance the sidebar to show preference chips and result cards when the agent has responded.

### Updated layout (top to bottom):
1. **Header**: "Vantage" text
2. **Preference chips** (if `agentResponse` has them)
3. **Result cards** (if `agentResponse` has ranked properties) — scrollable
4. **Chat messages** — below or interleaved with results
5. **Chat input** — pinned at bottom

### Approach:

The sidebar has two modes:
- **Chat mode** (before results): just messages + input
- **Results mode** (after agent responds): preference chips at top, result cards, then chat messages below a divider, then input

```tsx
{/* After header */}
{agentResponse && (
  <div className="border-b border-[rgba(119,100,71,0.1)] px-4 py-3">
    <PreferenceChips chips={agentResponse.preference_chips} />
  </div>
)}

{/* Scrollable area */}
<div className="flex-1 overflow-y-auto px-4 py-4">
  {/* Result cards */}
  {agentResponse && (
    <div className="mb-4 space-y-2">
      {agentResponse.ranked_properties.map((sp, i) => (
        <ResultCard
          key={sp.property.id}
          property={sp}
          rank={i + 1}
          isSelected={sp.property.id === selectedPropertyId}
          onSelect={() => onSelectProperty?.(sp.property.id)}
        />
      ))}
    </div>
  )}

  {/* Chat messages */}
  <div className="space-y-4">
    {messages.map((msg) => (
      <ChatMessage key={msg.id} message={msg} />
    ))}
    <div ref={bottomRef} />
  </div>
</div>
```

### Updated props:
The sidebar now needs `selectedPropertyId` and `onSelectProperty`:

```typescript
export interface ChatSidebarProps {
  messages?: ChatMessageType[];
  agentResponse?: AgentResponse | null;
  onSendMessage?: (message: string) => void;
  isLoading?: boolean;
  selectedPropertyId?: string | null;
  onSelectProperty?: (id: string) => void;
}
```

**Files touched:** `app/components/chat/ChatSidebar.tsx`

---

## Task 5: Polish the ChatMessage component

Ensure `ChatMessage.tsx` handles both regular text messages and messages that contain an `agent_response`:

- If a message has `agent_response`, don't render the full reasoning in the bubble (it's shown in the result cards). Instead, show a compact note like "Found {N} properties matching your criteria."
- User messages stay right-aligned with accent background
- Assistant text messages stay left-aligned with glass background

```tsx
export function ChatMessage({ message }: ChatMessageProps) {
  const isUser = message.role === "user";

  const content = message.agent_response
    ? `Found ${message.agent_response.ranked_properties.length} properties matching your criteria.`
    : message.content;

  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
          isUser
            ? "rounded-br-sm bg-[var(--accent-soft)] text-[var(--text-primary)]"
            : "glass rounded-bl-sm text-[var(--text-secondary)]"
        }`}
      >
        {content}
      </div>
    </div>
  );
}
```

**Files touched:** `app/components/chat/ChatMessage.tsx`

---

## Task 6: Wire the detail panel into `page.tsx`

Import and render Person B's `DetailPanel` component in the split view:

```tsx
import { DetailPanel } from "@/app/components/detail/DetailPanel";

// Inside the split view layout, after the map div:
<DetailPanel
  property={selectedProperty}
  onClose={() => setSelectedPropertyId(null)}
  onToggleOverlay={(dim) => {
    // Phase 4: toggle map overlays based on dimension
    console.log("Toggle overlay:", dim);
  }}
/>
```

Where `selectedProperty` is derived from state:
```typescript
const selectedProperty = agentResponse?.ranked_properties.find(
  (sp) => sp.property.id === selectedPropertyId
) ?? null;
```

**Files touched:** `app/page.tsx`

---

## Task 7: Test the full flow

1. `pnpm dev` — landing page shows animated title, input, chips
2. Click a prompt chip or type a query
3. Landing animates out, split view animates in (sidebar slides from left, map fades in)
4. Status bar appears over the map during processing
5. Results load: preference chips appear at top of sidebar, result cards populate with scores and summaries
6. Click a result card → map highlights that marker, detail panel slides in from right
7. Click X on detail panel → panel slides out, marker deselects
8. Type a follow-up message in the sidebar → chat flow continues
9. No console errors, all animations feel smooth

---

## Completion checklist

- [ ] `app/page.tsx` — Framer Motion landing→split transition, detail panel wired in
- [ ] `app/components/chat/ResultCard.tsx` — property cards with rank, address, price, score bar, AI summary
- [ ] `app/components/chat/PreferenceChips.tsx` — colored preference indicator tags
- [ ] `app/components/chat/ChatSidebar.tsx` — shows preference chips + result cards + messages with selection state
- [ ] `app/components/chat/ChatMessage.tsx` — handles agent_response messages compactly
- [ ] Landing→split animation is smooth and polished
- [ ] Detail panel opens/closes from sidebar card clicks
- [ ] All styling matches cream/parchment theme
- [ ] `pnpm build` succeeds
- [ ] Commit with: `feat(chat): add animated transitions, result cards, preference chips, and detail panel wiring`
