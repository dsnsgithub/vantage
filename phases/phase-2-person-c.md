# Phase 2 — Person C (Chat UI + UX)

**Branch:** `phase-2/person-c`
**Role:** Build the chat landing page, sidebar, status bar, and SSE client that talks to Person A's API. Wire up Person B's map component into the split view.
**Time budget:** ~5-6 hours
**Depends on:** Phase 1 merged (types, constants, component shells available)

Read `AGENTS.md` at the project root before starting. Follow all coding conventions listed there.

---

## Pre-flight

```bash
git checkout main && git pull
git checkout -b phase-2/person-c
```

---

## Task 1: Build the chat landing page — `app/page.tsx`

Replace the Phase 1 placeholder. This is the app's entry point — a full-screen landing page with a centered chat input and prompt suggestion chips.

### Layout:
- Full viewport height, centered content
- Cream, map-inspired background (already set by `globals.css`)
- "Vantage" title with subtle editorial contrast, not a neon glow
- Subtitle: "Describe your ideal home and neighborhood"
- Chat input field: large, rounded, warm translucent panel style, with a send button
- Prompt chips below the input (using the `PromptChips` component)
- When the user submits a message (either typing or clicking a chip), transition to the split view

### State management:

`page.tsx` is the top-level state owner. It manages:
- `messages: ChatMessage[]` — chat history
- `agentResponse: AgentResponse | null` — latest agent response
- `isLoading: boolean` — whether the agent is processing
- `currentStatus: StreamingStatus | null` — current streaming status
- `selectedPropertyId: string | null` — which property is selected on the map
- `hasSubmitted: boolean` — controls whether to show landing vs split view

### Submission handler:

```typescript
const handleSubmit = async (message: string) => {
  // 1. Add user message to messages array
  // 2. Set hasSubmitted = true, isLoading = true
  // 3. Call fetchAgentResponse(message) — see Task 5
};
```

### Conditional rendering:

```tsx
if (!hasSubmitted) {
  return <LandingView onSubmit={handleSubmit} />;
}

return <SplitView
  messages={messages}
  agentResponse={agentResponse}
  isLoading={isLoading}
  currentStatus={currentStatus}
  selectedPropertyId={selectedPropertyId}
  onSelectProperty={setSelectedPropertyId}
  onSendMessage={handleSubmit}
/>;
```

You can either define `LandingView` and `SplitView` as inline components in `page.tsx` or extract them. Keep `page.tsx` under 300 lines — extract if needed.

### The split view layout:

```tsx
<div className="flex h-screen">
  {/* Left sidebar: ~400px wide */}
  <div className="w-[400px] min-w-[400px] h-full flex flex-col border-r border-[rgba(119,100,71,0.14)]">
    <ChatSidebar
      messages={messages}
      agentResponse={agentResponse}
      onSendMessage={handleSubmit}
      isLoading={isLoading}
    />
  </div>

  {/* Right side: map fills remaining space */}
  <div className="flex-1 h-full relative">
    <MapView
      properties={agentResponse?.ranked_properties}
      selectedPropertyId={selectedPropertyId}
      onSelectProperty={setSelectedPropertyId}
    />

    {/* Status bar overlay — positioned over the map */}
    {isLoading && currentStatus && (
      <div className="absolute top-4 left-1/2 -translate-x-1/2 z-10">
        <StatusBar status={currentStatus} />
      </div>
    )}
  </div>
</div>
```

**Files touched:** `app/page.tsx`

---

## Task 2: Implement `app/components/chat/ChatInput.tsx`

Replace the Phase 1 shell. A sleek, warm translucent text input with a send button.

### Behavior:
- Controlled text input with local state
- On Enter key or send button click, call `onSubmit(text)` and clear input
- Disabled state when `disabled` prop is true (grays out, no interaction)
- Placeholder text: "Describe your ideal home..."
- Send button: an arrow or send icon, gains a soft warm highlight on hover

### Styling:
- Panel background: `bg-[rgba(255,248,235,0.78)] backdrop-blur-xl border border-[rgba(119,100,71,0.16)] rounded-2xl`
- Input text uses `var(--text-primary)`, placeholder is `text-[var(--text-muted)]`
- Focus ring in accent color
- Minimum height ~48px, padding for comfortable typing
- Send button as an icon on the right side

### Example structure:
```tsx
"use client";

import { useState, KeyboardEvent } from "react";

export interface ChatInputProps {
  onSubmit?: (message: string) => void;
  disabled?: boolean;
  placeholder?: string;
}

export function ChatInput({ onSubmit, disabled, placeholder }: ChatInputProps) {
  const [text, setText] = useState("");

  const handleSend = () => {
    const trimmed = text.trim();
    if (!trimmed || disabled) return;
    onSubmit?.(trimmed);
    setText("");
  };

  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="glass flex items-center gap-2 px-4 py-3">
      <input
        type="text"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={handleKeyDown}
        disabled={disabled}
        placeholder={placeholder ?? "Describe your ideal home..."}
        className="flex-1 bg-transparent text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none text-base"
      />
      <button
        onClick={handleSend}
        disabled={disabled || !text.trim()}
        className="rounded-xl bg-[var(--accent-soft)] p-2 text-[var(--accent)] transition-colors hover:bg-[rgba(106,124,84,0.22)] disabled:opacity-30"
      >
        {/* Arrow/send icon — use an SVG or Unicode arrow */}
        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <line x1="22" y1="2" x2="11" y2="13" />
          <polygon points="22 2 15 22 11 13 2 9 22 2" />
        </svg>
      </button>
    </div>
  );
}
```

**Files touched:** `app/components/chat/ChatInput.tsx`

---

## Task 3: Implement `app/components/chat/ChatMessage.tsx`

Replace the Phase 1 shell. Renders a single chat message bubble.

### Behavior:
- User messages: right-aligned, slight accent background
- Assistant messages: left-aligned, glass background
- Show the message content as text
- If the message has an `agent_response`, do NOT render it here — the sidebar and map handle that. Just show the `content` text.

### Styling:
- User: `bg-[var(--accent-soft)] rounded-2xl rounded-br-sm px-4 py-3 max-w-[85%] ml-auto`
- Assistant: `glass rounded-2xl rounded-bl-sm px-4 py-3 max-w-[85%]`
- Text: `text-sm leading-relaxed`

**Files touched:** `app/components/chat/ChatMessage.tsx`

---

## Task 4: Implement `app/components/chat/ChatSidebar.tsx`

Replace the Phase 1 shell. The left sidebar that contains the chat history and input.

### Layout (top to bottom):
1. **Header**: "Vantage" logo/text, small
2. **Messages area**: scrollable, takes up remaining space, shows `ChatMessage` for each message
3. **Chat input**: pinned at the bottom

### Behavior:
- Auto-scroll to bottom when new messages arrive (use a `useEffect` with a `scrollIntoView` ref)
- Pass `onSendMessage` down to `ChatInput`
- Show `isLoading` state (disable input while loading)

### Structure:
```tsx
"use client";

import { useRef, useEffect } from "react";
import type { ChatMessage as ChatMessageType, AgentResponse } from "@/lib/types";
import { ChatMessage } from "./ChatMessage";
import { ChatInput } from "./ChatInput";

export interface ChatSidebarProps {
  messages?: ChatMessageType[];
  agentResponse?: AgentResponse | null;
  onSendMessage?: (message: string) => void;
  isLoading?: boolean;
}

export function ChatSidebar({
  messages = [],
  agentResponse,
  onSendMessage,
  isLoading,
}: ChatSidebarProps) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  return (
    <div className="flex flex-col h-full bg-[rgba(255,248,235,0.64)]">
      {/* Header */}
      <div className="px-4 py-3 border-b border-[rgba(119,100,71,0.14)]">
        <h1 className="text-lg font-semibold tracking-tight">Vantage</h1>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
        {messages.map((msg) => (
          <ChatMessage key={msg.id} message={msg} />
        ))}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="p-4 border-t border-[rgba(119,100,71,0.14)]">
        <ChatInput onSubmit={onSendMessage} disabled={isLoading} />
      </div>
    </div>
  );
}
```

**Files touched:** `app/components/chat/ChatSidebar.tsx`

---

## Task 5: Implement `app/components/chat/StatusBar.tsx`

Replace the Phase 1 shell. A floating status indicator that shows what the agent is currently doing.

### Behavior:
- Receives `status: StreamingStatus | null`
- Maps the status key to a display label using `STATUS_LABELS` from `@/lib/constants`
- Shows an animated dot or spinner next to the text
- Warm translucent styling, compact, floats over the map (positioning handled by parent)

### Styling:
- `glass px-4 py-2 rounded-full text-sm flex items-center gap-2`
- Animated pulsing dot: a small sage circle that fades in/out
- Text in `var(--text-secondary)`

### Example:
```tsx
"use client";

import type { StreamingStatus } from "@/lib/types";
import { STATUS_LABELS } from "@/lib/constants";

export interface StatusBarProps {
  status: StreamingStatus | null;
}

export function StatusBar({ status }: StatusBarProps) {
  if (!status) return null;

  const label = STATUS_LABELS[status] ?? "Processing...";

  return (
    <div className="glass px-4 py-2 rounded-full text-sm flex items-center gap-2">
      <span className="relative flex h-2.5 w-2.5">
        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[var(--accent)] opacity-30" />
        <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[var(--accent)]" />
      </span>
      <span className="text-[var(--text-secondary)]">{label}</span>
    </div>
  );
}
```

**Files touched:** `app/components/chat/StatusBar.tsx`

---

## Task 6: Implement `app/components/chat/PromptChips.tsx`

Replace the Phase 1 shell. Clickable suggestion chips shown on the landing page.

### Behavior:
- Import `PROMPT_SUGGESTIONS` from `@/lib/constants`
- Render each suggestion as a clickable chip
- On click, call `onSelect(prompt)` with the full prompt text
- Chips have warm translucent styling with soft hover emphasis

### Styling:
- Container: `flex flex-wrap gap-3 justify-center`
- Each chip: `glass px-4 py-2 rounded-full text-sm cursor-pointer transition-all`
- On hover, add a subtle warm lift: `hover:bg-[rgba(255,255,255,0.5)] hover:shadow-[0_12px_30px_rgba(120,96,63,0.12)]`

```tsx
"use client";

import { PROMPT_SUGGESTIONS } from "@/lib/constants";

export interface PromptChipsProps {
  onSelect?: (prompt: string) => void;
}

export function PromptChips({ onSelect }: PromptChipsProps) {
  return (
    <div className="flex flex-wrap gap-3 justify-center max-w-2xl">
      {PROMPT_SUGGESTIONS.map((prompt) => (
        <button
          key={prompt}
          onClick={() => onSelect?.(prompt)}
          className="glass cursor-pointer rounded-full px-4 py-2 text-sm text-[var(--text-secondary)] transition-all hover:bg-[rgba(255,255,255,0.5)] hover:text-[var(--text-primary)] hover:shadow-[0_12px_30px_rgba(120,96,63,0.12)]"
        >
          {prompt}
        </button>
      ))}
    </div>
  );
}
```

**Files touched:** `app/components/chat/PromptChips.tsx`

---

## Task 7: Build the SSE client — fetching and parsing the stream

Create a helper function (in `page.tsx` or a separate `lib/chat-client.ts` file inside your ownership zone — `app/components/chat/use-chat.ts` works) that:

1. POSTs to `/api/chat` with the messages array
2. Reads the SSE stream
3. For each `data:` line, parses the JSON
4. Routes events by `type`:
   - `"status"` → calls an `onStatus(status)` callback
   - `"result"` → calls an `onResult(agentResponse)` callback
   - `"text"` → calls an `onText(content)` callback
   - `"error"` → calls an `onError(message)` callback

### Implementation:

```typescript
import type { AgentResponse, StreamingStatus } from "@/lib/types";

interface StreamCallbacks {
  onStatus: (status: StreamingStatus) => void;
  onResult: (data: AgentResponse) => void;
  onText: (content: string) => void;
  onError: (message: string) => void;
}

export async function streamChat(
  messages: { role: string; content: string }[],
  callbacks: StreamCallbacks
): Promise<void> {
  const res = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ messages }),
  });

  if (!res.ok || !res.body) {
    callbacks.onError("Failed to connect to the agent.");
    return;
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith("data: ")) continue;

      try {
        const json = JSON.parse(trimmed.slice(6));
        switch (json.type) {
          case "status":
            callbacks.onStatus(json.status);
            break;
          case "result":
            callbacks.onResult(json.data);
            break;
          case "text":
            callbacks.onText(json.content);
            break;
          case "error":
            callbacks.onError(json.message);
            break;
        }
      } catch {
        // Ignore malformed lines
      }
    }
  }
}
```

### Wiring into page.tsx:

```typescript
const handleSubmit = async (message: string) => {
  const userMsg: ChatMessage = {
    id: crypto.randomUUID(),
    role: "user",
    content: message,
    timestamp: Date.now(),
  };

  setMessages((prev) => [...prev, userMsg]);
  setHasSubmitted(true);
  setIsLoading(true);
  setCurrentStatus("searching_properties");

  const allMessages = [...messages, userMsg].map(({ role, content }) => ({
    role,
    content,
  }));

  await streamChat(allMessages, {
    onStatus: (status) => setCurrentStatus(status),
    onResult: (data) => {
      setAgentResponse(data);
      setIsLoading(false);
      setCurrentStatus(null);

      const assistantMsg: ChatMessage = {
        id: crypto.randomUUID(),
        role: "assistant",
        content: data.reasoning,
        agent_response: data,
        timestamp: Date.now(),
      };
      setMessages((prev) => [...prev, assistantMsg]);
    },
    onText: (content) => {
      const assistantMsg: ChatMessage = {
        id: crypto.randomUUID(),
        role: "assistant",
        content,
        timestamp: Date.now(),
      };
      setMessages((prev) => [...prev, assistantMsg]);
      setIsLoading(false);
      setCurrentStatus(null);
    },
    onError: (errorMsg) => {
      console.error("[chat] Agent error:", errorMsg);
      setIsLoading(false);
      setCurrentStatus(null);
    },
  });
};
```

**Files touched:** `app/components/chat/use-chat.ts` (or inline in `page.tsx`)

---

## Task 8: Test the full UI flow

Before the merge, test as much as you can:

### Without the backend (Person A not merged yet):
1. `pnpm dev` — landing page renders with title, input, and prompt chips
2. Clicking a chip fills the input and submits
3. View transitions to split layout (sidebar + empty map area)
4. Chat messages appear in the sidebar
5. Status bar shows (you can mock the status with `setTimeout` for testing)
6. Chat input at the bottom works, auto-scroll works

### With the backend (after Person A merges):
1. Submit a real query
2. Status events stream and status bar updates
3. Agent response arrives, map shows markers
4. Clicking a marker updates `selectedPropertyId`
5. Chat history shows user and assistant messages

### Verify:
- No console errors
- Landing page looks clean and polished on the cream map-inspired background
- Warm translucent panels are visible and styled correctly
- Split view has correct proportions (sidebar ~400px, map fills rest)

---

## Completion checklist

- [ ] `app/page.tsx` — full state management, landing view, split view, submission handler, SSE wiring
- [ ] `app/components/chat/ChatInput.tsx` — warm translucent input with send button, Enter key handling, disabled state
- [ ] `app/components/chat/ChatMessage.tsx` — user/assistant message bubbles with correct alignment and styling
- [ ] `app/components/chat/ChatSidebar.tsx` — scrollable messages, pinned input, auto-scroll
- [ ] `app/components/chat/StatusBar.tsx` — floating translucent pill with animated dot and status label
- [ ] `app/components/chat/PromptChips.tsx` — clickable chips with warm hover emphasis
- [ ] SSE stream client — parses status, result, text, error events
- [ ] Landing → split view transition works
- [ ] `pnpm build` succeeds
- [ ] Commit with: `feat(chat): build landing page, chat sidebar, status bar, and SSE stream client`
