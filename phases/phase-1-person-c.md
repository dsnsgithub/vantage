# Phase 1 — Person C (Chat UI + UX)

**Branch:** `phase-1/person-c`
**Role:** Set up the cream theme, global CSS, layout, and create empty shell components so everyone can import from them in Phase 2.
**Time budget:** ~3 hours

Read `AGENTS.md` at the project root before starting. Follow all coding conventions listed there.

---

## Pre-flight

```bash
git checkout -b phase-1/person-c
```

---

## Task 1: Set up `app/globals.css`

Replace the default Next.js globals.css with the Vantage cream theme foundation. This file is SHARED and will be frozen after Phase 1.

The file should include:
- Tailwind v4 import
- CSS custom properties for the cream palette
- Glassmorphism utility class
- Glow effect utilities (green, amber, red)
- Pulse animation keyframes for the #1 property marker
- Skeleton shimmer animation for loading states
- Base body styling (cream background, warm text, smooth font rendering)

```css
@import "tailwindcss";

:root {
  /* Base palette */
  --bg-primary: #f7f1e6;
  --bg-secondary: #efe5d4;
  --bg-glass: rgba(255, 249, 240, 0.82);
  --border-glass: rgba(137, 114, 82, 0.18);
  --text-primary: #312518;
  --text-secondary: #625340;
  --text-muted: #8d7a63;

  /* Glow colors */
  --glow-green: rgba(115, 139, 108, 0.34);
  --glow-amber: rgba(188, 150, 95, 0.32);
  --glow-red: rgba(181, 118, 97, 0.3);
  --glow-green-soft: rgba(115, 139, 108, 0.16);
  --glow-amber-soft: rgba(188, 150, 95, 0.14);
  --glow-red-soft: rgba(181, 118, 97, 0.12);

  /* Accent */
  --accent: rgba(120, 135, 94, 0.95);
  --accent-soft: rgba(120, 135, 94, 0.12);
}

body {
  background: linear-gradient(180deg, #fcf8f0 0%, var(--bg-primary) 48%, #f1e7d6 100%);
  color: var(--text-primary);
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}

/* Glassmorphism panel */
.glass {
  background: var(--bg-glass);
  backdrop-filter: blur(24px);
  -webkit-backdrop-filter: blur(24px);
  border: 1px solid var(--border-glass);
  border-radius: 1rem;
}

/* Glow effects for property markers and chips */
.glow-green {
  box-shadow: 0 0 20px var(--glow-green), 0 0 60px var(--glow-green-soft);
}
.glow-amber {
  box-shadow: 0 0 20px var(--glow-amber), 0 0 60px var(--glow-amber-soft);
}
.glow-red {
  box-shadow: 0 0 20px var(--glow-red), 0 0 60px var(--glow-red-soft);
}

/* Pulse animation for #1 ranked property marker */
@keyframes pulse-glow {
  0%, 100% { box-shadow: 0 0 20px var(--glow-green), 0 0 60px var(--glow-green-soft); }
  50% { box-shadow: 0 0 30px var(--glow-green), 0 0 80px var(--glow-green-soft); }
}
.pulse-glow {
  animation: pulse-glow 2s ease-in-out infinite;
}

/* Skeleton shimmer for loading states */
@keyframes shimmer {
  0% { background-position: -200% 0; }
  100% { background-position: 200% 0; }
}
.skeleton {
  background: linear-gradient(
    90deg,
    var(--bg-secondary) 25%,
    rgba(255, 255, 255, 0.08) 50%,
    var(--bg-secondary) 75%
  );
  background-size: 200% 100%;
  animation: shimmer 1.5s ease-in-out infinite;
  border-radius: 0.5rem;
}

/* Scrollbar styling for cream theme */
::-webkit-scrollbar {
  width: 6px;
}
::-webkit-scrollbar-track {
  background: transparent;
}
::-webkit-scrollbar-thumb {
  background: rgba(137, 114, 82, 0.24);
  border-radius: 3px;
}
::-webkit-scrollbar-thumb:hover {
  background: rgba(137, 114, 82, 0.34);
}
```

**Files touched:** `app/globals.css`

---

## Task 2: Update `app/layout.tsx`

Replace the default layout with the Vantage root layout. This is SHARED and frozen after Phase 1.

```tsx
import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Vantage — AI Real Estate Assistant",
  description:
    "Find your perfect home with AI-powered neighborhood analysis, safety scoring, and personalized recommendations.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} font-sans antialiased min-h-screen bg-[var(--bg-primary)] text-[var(--text-primary)]`}
      >
        {children}
      </body>
    </html>
  );
}
```

**Files touched:** `app/layout.tsx`

---

## Task 3: Create `app/page.tsx` placeholder

Replace the default Next.js page with a minimal placeholder that shows the app is running. This file is owned by Person C and will be fully built in Phase 2.

```tsx
export default function Home() {
  return (
    <main className="flex min-h-screen items-center justify-center">
      <div className="text-center">
        <h1 className="text-4xl font-bold tracking-tight mb-2">Vantage</h1>
        <p className="text-[var(--text-secondary)]">
          AI-powered real estate assistant
        </p>
      </div>
    </main>
  );
}
```

**Files touched:** `app/page.tsx`

---

## Task 4: Create shell components for `app/components/chat/`

Create these files with minimal valid React components. They must export the named component so that other team members can import them without errors. Each shell should have:
- `"use client"` directive (all chat components will need interactivity)
- Correct props interface (even if empty for now)
- A single `<div>` placeholder with a data attribute for identification

### `app/components/chat/ChatInput.tsx`
```tsx
"use client";

export interface ChatInputProps {
  onSubmit?: (message: string) => void;
  disabled?: boolean;
}

export function ChatInput({ onSubmit, disabled }: ChatInputProps) {
  return <div data-component="ChatInput" />;
}
```

### `app/components/chat/ChatMessage.tsx`
```tsx
"use client";

import type { ChatMessage as ChatMessageType } from "@/lib/types";

export interface ChatMessageProps {
  message: ChatMessageType;
}

export function ChatMessage({ message }: ChatMessageProps) {
  return <div data-component="ChatMessage" />;
}
```

### `app/components/chat/ChatSidebar.tsx`
```tsx
"use client";

import type { ChatMessage, AgentResponse } from "@/lib/types";

export interface ChatSidebarProps {
  messages?: ChatMessage[];
  agentResponse?: AgentResponse | null;
  onSendMessage?: (message: string) => void;
  isLoading?: boolean;
}

export function ChatSidebar({
  messages,
  agentResponse,
  onSendMessage,
  isLoading,
}: ChatSidebarProps) {
  return <div data-component="ChatSidebar" />;
}
```

### `app/components/chat/StatusBar.tsx`
```tsx
"use client";

import type { StreamingStatus } from "@/lib/types";

export interface StatusBarProps {
  status: StreamingStatus | null;
}

export function StatusBar({ status }: StatusBarProps) {
  return <div data-component="StatusBar" />;
}
```

### `app/components/chat/PromptChips.tsx`
```tsx
"use client";

export interface PromptChipsProps {
  onSelect?: (prompt: string) => void;
}

export function PromptChips({ onSelect }: PromptChipsProps) {
  return <div data-component="PromptChips" />;
}
```

**Files touched:** All 5 files in `app/components/chat/`

---

## Task 5: Create shell components for `app/components/map/`

These are owned by Person B but Person C creates the empty shells so imports don't break. Person B will replace the contents in Phase 2.

### `app/components/map/MapView.tsx`
```tsx
"use client";

import type { ScoredProperty, AmenityResult } from "@/lib/types";

export interface MapViewProps {
  properties?: ScoredProperty[];
  selectedPropertyId?: string | null;
  onSelectProperty?: (id: string) => void;
  defaultAmenityOverlays?: AmenityResult[];
}

export function MapView({
  properties,
  selectedPropertyId,
  onSelectProperty,
  defaultAmenityOverlays,
}: MapViewProps) {
  return <div data-component="MapView" className="w-full h-full" />;
}
```

### `app/components/map/PropertyMarker.tsx`
```tsx
"use client";

import type { ScoredProperty } from "@/lib/types";

export interface PropertyMarkerProps {
  property: ScoredProperty;
  rank: number;
  isSelected?: boolean;
  onClick?: () => void;
}

export function PropertyMarker({
  property,
  rank,
  isSelected,
  onClick,
}: PropertyMarkerProps) {
  return <div data-component="PropertyMarker" />;
}
```

### `app/components/map/MapOverlays.tsx`
```tsx
"use client";

import type { AmenityResult, CrimeZone } from "@/lib/types";

export interface MapOverlaysProps {
  amenities?: AmenityResult[];
  crimeZones?: CrimeZone[];
  floodZone?: GeoJSON.Feature | null;
  visibleLayers?: string[];
}

export function MapOverlays({
  amenities,
  crimeZones,
  floodZone,
  visibleLayers,
}: MapOverlaysProps) {
  return <div data-component="MapOverlays" />;
}
```

### `app/components/map/GlowMarker.tsx`
```tsx
"use client";

export interface GlowMarkerProps {
  score: number;
  rank: number;
  isTopPick?: boolean;
  onClick?: () => void;
}

export function GlowMarker({ score, rank, isTopPick, onClick }: GlowMarkerProps) {
  return <div data-component="GlowMarker" />;
}
```

**Files touched:** All 4 files in `app/components/map/`

---

## Task 6: Create shell components for `app/components/detail/`

Also owned by Person B, but Person C creates shells for import safety.

### `app/components/detail/DetailPanel.tsx`
```tsx
"use client";

import type { ScoredProperty } from "@/lib/types";

export interface DetailPanelProps {
  property: ScoredProperty | null;
  onClose?: () => void;
  onToggleOverlay?: (dimension: string) => void;
}

export function DetailPanel({
  property,
  onClose,
  onToggleOverlay,
}: DetailPanelProps) {
  return <div data-component="DetailPanel" />;
}
```

### `app/components/detail/RadarChart.tsx`
```tsx
"use client";

import type { DimensionScores } from "@/lib/types";

export interface RadarChartProps {
  scores: DimensionScores;
  onDimensionClick?: (dimension: string) => void;
}

export function RadarChart({ scores, onDimensionClick }: RadarChartProps) {
  return <div data-component="RadarChart" />;
}
```

### `app/components/detail/StreetViewPhoto.tsx`
```tsx
"use client";

export interface StreetViewPhotoProps {
  imageUrl: string;
  alt?: string;
}

export function StreetViewPhoto({ imageUrl, alt }: StreetViewPhotoProps) {
  return <div data-component="StreetViewPhoto" />;
}
```

**Files touched:** All 3 files in `app/components/detail/`

---

## Task 7: Verify everything compiles

Run:
```bash
pnpm build
```

Fix any TypeScript errors. The build should succeed. The app should show the "Vantage — AI-powered real estate assistant" placeholder when running `pnpm dev`.

Note: If Person A's `lib/types.ts` isn't merged yet, you can temporarily create a minimal `lib/types.ts` with just the interfaces your shell components import. However, the preferred flow is for Person A to merge first. If working in parallel, coordinate.

---

## Completion checklist

- [ ] `app/globals.css` — cream theme CSS variables, glass panels, glow utilities, pulse + shimmer animations, scrollbar styling
- [ ] `app/layout.tsx` — Geist fonts, metadata, cream body styling
- [ ] `app/page.tsx` — minimal placeholder with "Vantage" title
- [ ] `app/components/chat/` — 5 shell components (ChatInput, ChatMessage, ChatSidebar, StatusBar, PromptChips)
- [ ] `app/components/map/` — 4 shell components (MapView, PropertyMarker, MapOverlays, GlowMarker)
- [ ] `app/components/detail/` — 3 shell components (DetailPanel, RadarChart, StreetViewPhoto)
- [ ] All components have correct props interfaces matching the shared types
- [ ] `pnpm build` succeeds with zero errors
- [ ] Commit with: `feat(ui): set up cream theme, layout, and component shells`
