# Phase 4 — Person A (Backend + AI Agent)

**Branch:** `phase-4/person-a`
**Role:** Add multi-turn conversation handling so the agent can respond to follow-up queries (re-score, re-filter, compare, explain). Fix medium-priority bugs from the Phase 3 audit. Refactor agent-fallback.ts to stay under the 300-line limit.
**Time budget:** ~5-6 hours
**Depends on:** Phase 3 merged (caching, error handling, structured output all working)

Read `AGENTS.md` at the project root before starting. Follow all coding conventions listed there.

---

## Pre-flight

```bash
git checkout main && git pull
git checkout -b phase-4/person-a
```

---

## Task 1: Add multi-turn conversation support to the system prompt

Currently `lib/agent.ts` has a system prompt that only handles first-time queries. The agent needs to understand when the user is refining, comparing, or asking about previous results.

### Update the system prompt in `lib/agent.ts`:

Append these paragraphs to the existing `systemPrompt` string (before the final JSON instruction):

```typescript
// Add after the scoring calibration paragraph, before "Return a final JSON object..."

`
## Multi-turn conversation handling

When the user sends a follow-up message after results have already been returned:

1. **Refinement requests** ("show me quieter options", "something closer to UCI"):
   - Re-run the relevant tools with adjusted parameters or re-score existing results with different weights.
   - Return a full AgentResponse JSON with the updated ranked_properties.

2. **Comparison requests** ("compare #1 and #3 side by side"):
   - Do NOT return a new AgentResponse JSON. Instead, write a plain-text comparison paragraph.
   - Reference properties by their address and highlight where each one is stronger or weaker.

3. **Explanation requests** ("why is #2 rated low for safety?"):
   - Do NOT return a new AgentResponse JSON. Instead, write a plain-text explanation.
   - Reference the specific tool data (streetscape safety_feel, crime grade, etc.) that drove the score.

4. **Additional criteria** ("I also care about restaurants nearby"):
   - Call get_amenities with the new types for the existing top properties.
   - Return a full AgentResponse JSON with the updated nearby_amenities and re-scored results.

If you return a full AgentResponse, always wrap it in \`\`\`json fences.
If you return a plain-text response (comparison or explanation), do NOT wrap it in json fences — just write the text directly.
`
```

This tells Gemini when to produce structured JSON vs. conversational text.

**Files touched:** `lib/agent.ts`

---

## Task 2: Include previous AgentResponse context in follow-up messages

The current `toPrompt()` function in `lib/agent.ts` converts messages to a flat string but discards `agent_response` data. For multi-turn to work, the agent needs to see its own previous results.

### Update `toPrompt()` in `lib/agent.ts`:

Replace the current implementation (line 136-138):

```typescript
function toPrompt(messages: Array<Pick<ChatMessage, "role" | "content">>): string {
  return messages.map((message) => `${message.role}: ${message.content}`).join("\n\n");
}
```

With a version that accepts optional agent response context:

```typescript
function toPrompt(
  messages: Array<Pick<ChatMessage, "role" | "content">>,
  previousResponse?: AgentResponse | null,
): string {
  let prompt = messages.map((message) => `${message.role}: ${message.content}`).join("\n\n");

  if (previousResponse && previousResponse.ranked_properties.length > 0) {
    const summary = previousResponse.ranked_properties
      .map((sp, i) => {
        const p = sp.property;
        const ds = sp.dimension_scores;
        return `#${i + 1} ${p.address} — $${p.price.toLocaleString()}, ${p.beds}bd/${p.baths}ba, score ${sp.overall_score}/10 (safety:${ds.safety} schools:${ds.schools} transit:${ds.transit} noise:${ds.noise} greenness:${ds.greenness} walkability:${ds.walkability} financial:${ds.financial_health} climate:${ds.climate_risk})`;
      })
      .join("\n");

    prompt += `\n\n[Previous results for context — the user can refer to these by number or address]\n${summary}`;
  }

  return prompt;
}
```

### Update the `runAgent()` call site:

Update the function signature to accept the optional previous response:

```typescript
export async function runAgent(
  messages: Array<Pick<ChatMessage, "role" | "content">>,
  onStatus: (status: StreamingStatus) => void,
  previousResponse?: AgentResponse | null,
): Promise<AgentResponse | string> {
```

Pass it through to `toPrompt`:

```typescript
prompt: toPrompt(messages, previousResponse),
```

### Update return type handling:

After `generateText` returns, check whether the response contains a JSON block or is plain text:

```typescript
const text = result.text;
const hasJson = /```json\s*[\s\S]*?```/i.test(text);

if (hasJson) {
  return extractJson(text);
}

// Plain-text response (comparison, explanation, etc.)
return text.trim();
```

**Files touched:** `lib/agent.ts`

---

## Task 3: Update the API route for text-only responses

The API route (`app/api/chat/route.ts`) needs to handle `runAgent` returning either an `AgentResponse` object or a plain string.

### Update `app/api/chat/route.ts`:

Update the request body type to accept an optional `previousResponse`:

```typescript
const body = (await request.json()) as {
  messages?: Array<Pick<ChatMessage, "role" | "content">>;
  previousResponse?: AgentResponse | null;
};
```

Update the agent call and response handling inside the stream's `start` function:

```typescript
try {
  const result = await runAgent(messages, (status) => {
    sendEvent({ type: "status", status });
  }, body.previousResponse);

  if (typeof result === "string") {
    sendEvent({ type: "text", content: result });
  } else {
    sendEvent({ type: "result", data: result });
  }
} catch (error) {
  console.error("[api/chat] Agent error:", error);
  sendEvent({
    type: "error",
    message: "Something went wrong. Please try again.",
  });
}
```

This enables the SSE `text` event type that `chat-client.ts` already handles (line 63-64 of `chat-client.ts`).

**Files touched:** `app/api/chat/route.ts`

---

## Task 4: Update the SSE client to pass previous response

Person C's `chat-client.ts` already handles `text` events. However, `page.tsx` needs to send the previous `AgentResponse` with follow-up messages so the backend can include context.

Update the `streamChat` function signature in `app/components/chat/chat-client.ts` to accept the previous response:

```typescript
export async function streamChat(
  messages: Array<{ role: string; content: string }>,
  callbacks: StreamCallbacks,
  previousResponse?: AgentResponse | null,
): Promise<void> {
  const response = await fetch("/api/chat", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ messages, previousResponse }),
  });
```

Import `AgentResponse` is already present on line 3.

**Note:** Coordinate with Person C — they will need to pass `agentResponse` from `page.tsx` state into this call. Mention this dependency clearly.

**Files touched:** `app/components/chat/chat-client.ts`

---

## Task 5: Refactor `lib/agent-fallback.ts` (383 lines → under 300)

The fallback agent exceeds the 300-line file limit. Split it into focused modules.

### Create `lib/fallback/parse-intent.ts` (~100 lines):

Move these functions from `agent-fallback.ts`:
- `SearchIntent` interface
- `clampScore()`
- `parsePrice()`
- `parseBeds()`
- `inferLocation()`
- `inferAmenityTypes()`
- `inferPropertyType()`
- `inferPreferenceChips()`
- `buildIntent()`

Export `SearchIntent` and `buildIntent` (and `clampScore` since scoring needs it).

### Create `lib/fallback/score-property.ts` (~100 lines):

Move these functions:
- `scoreSafety()`
- `scoreClimate()`
- `scoreFinancialHealth()`
- `getDimensionScores()`
- `getOverallScore()`
- `buildAiSummary()`
- `buildReasoning()`

Export `getDimensionScores`, `getOverallScore`, `buildAiSummary`, `buildReasoning`.

### Slim down `lib/agent-fallback.ts` (~120 lines):

Keep only the `runFallbackAgent()` function and its imports. It imports from the two new modules:

```typescript
import { buildIntent } from "@/lib/fallback/parse-intent";
import {
  getDimensionScores,
  getOverallScore,
  buildAiSummary,
  buildReasoning,
} from "@/lib/fallback/score-property";
```

The function body stays the same — it orchestrates tool calls and assembles the response.

**Files touched:** `lib/agent-fallback.ts` (edit), `lib/fallback/parse-intent.ts` (new), `lib/fallback/score-property.ts` (new)

---

## Task 6: Fix division-by-zero guard in `get-valuation.ts`

Line 103 of `lib/tools/get-valuation.ts` divides by `property.sqft` without a zero guard:

```typescript
const askingPricePerSqft = property.price / property.sqft;
```

Also line 104-105 divides `sale.sold_price / sale.sqft` for each comparable:

```typescript
const compPricePerSqft = compPool.map(
  ({ sale }) => sale.sold_price / sale.sqft,
);
```

### Fix:

Add guards after finding the property (after line 72):

```typescript
if (property.sqft === 0) {
  console.error(`[get-valuation] Property ${propertyId} has 0 sqft`);
  return {
    asking_price_per_sqft: 0,
    area_median_per_sqft: 0,
    percentile: 50,
    comparable_sales: [],
    assessment: "Unable to compute valuation — property square footage is zero.",
  };
}
```

And filter out zero-sqft comparables:

```typescript
const compPricePerSqft = compPool
  .filter(({ sale }) => sale.sqft > 0)
  .map(({ sale }) => sale.sold_price / sale.sqft);
```

**Files touched:** `lib/tools/get-valuation.ts`

---

## Task 7: Add `images.remotePatterns` to `next.config.ts`

`app/components/detail/StreetViewPhoto.tsx` uses Next.js `Image` to render Street View photos from `maps.googleapis.com`. The current `next.config.ts` has no image configuration, which may cause images to fail.

### Update `next.config.ts`:

```typescript
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "maps.googleapis.com",
        pathname: "/maps/api/streetview/**",
      },
    ],
  },
};

export default nextConfig;
```

**Files touched:** `next.config.ts`

---

## Task 8: Test multi-turn conversations

1. Run `pnpm dev`
2. Submit an initial query — verify full AgentResponse with ranked properties
3. Type a follow-up: **"show me quieter options"** — verify the agent returns a new AgentResponse with re-ranked results that prioritize noise scores
4. Type: **"compare #1 and #3"** — verify the agent returns a text response (not JSON) with a comparison paragraph
5. Type: **"why is #2 rated low for safety?"** — verify the agent returns a text explanation referencing streetscape and crime data
6. Type: **"I also care about restaurants"** — verify the agent re-runs get_amenities with restaurant types and returns updated results
7. Verify that status events stream correctly during follow-ups
8. Verify that the fallback agent still works when the Gemini API key is missing
9. Run `pnpm build` — must succeed

---

## Completion checklist

- [ ] System prompt handles refinement, comparison, explanation, and additional criteria follow-ups
- [ ] `toPrompt()` includes previous AgentResponse context for multi-turn
- [ ] `runAgent()` returns `AgentResponse | string` — text for conversational responses, JSON for result updates
- [ ] API route emits `text` events for plain-text responses
- [ ] `streamChat()` passes `previousResponse` to the API
- [ ] `agent-fallback.ts` split into `lib/fallback/parse-intent.ts` and `lib/fallback/score-property.ts` — all files under 300 lines
- [ ] `get-valuation.ts` handles `sqft === 0` gracefully
- [ ] `next.config.ts` has `images.remotePatterns` for `maps.googleapis.com`
- [ ] Multi-turn conversations work end-to-end (re-score, compare, explain, add criteria)
- [ ] `pnpm build` succeeds
- [ ] Commit with: `feat(agent): add multi-turn conversation support and refactor fallback agent`
