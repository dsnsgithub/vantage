# Phase 5 — Person A (Backend + AI Agent)

**Branch:** `phase-5/person-a`
**Role:** Replace the single Gemini 3.1 Pro model with a rate-limit-resilient cascade (2.5 Flash -> 2.5 Pro -> local fallback). Add env-var control for model selection. Optimize token usage so the cascade stays within free-tier limits even under heavy demo usage.
**Time budget:** ~4-5 hours
**Depends on:** Phase 4 merged (multi-turn, error handling, refactored fallback all working)

Read `AGENTS.md` at the project root before starting. Follow all coding conventions listed there.

---

## Pre-flight

```bash
git checkout main && git pull
git checkout -b phase-5/person-a
```

---

## Context: Why we need a model cascade

The current `lib/agent.ts` uses `gemini-3.1-pro-preview` exclusively. This preview model has extremely tight free-tier rate limits (~2-5 RPM, ~50 RPD). During development and demo rehearsal, we consistently hit 429 errors.

Current free-tier landscape (Feb 2026):

| Model | RPM | RPD | TPM |
|---|---|---|---|
| Gemini 2.5 Flash | 10 | 500 | 250K |
| Gemini 2.5 Pro | 5 | 100 | 250K |
| Gemini 3.1 Pro (preview) | ~2-5 | ~50 | ? |

The cascade tries faster/cheaper models first and falls back on error, ensuring the demo never fails.

---

## Task 1: Create `lib/model.ts` — model cascade logic

Create a new file that exports model configuration and cascade utilities.

### Implementation:

```typescript
import { google } from "@ai-sdk/google";
import type { LanguageModelV1 } from "ai";

export type ModelPreference = "auto" | "flash" | "pro";

interface ModelConfig {
  id: string;
  label: string;
  create: () => LanguageModelV1;
}

const MODELS: ModelConfig[] = [
  {
    id: "flash",
    label: "Gemini 2.5 Flash",
    create: () => google("gemini-2.5-flash"),
  },
  {
    id: "pro",
    label: "Gemini 2.5 Pro",
    create: () => google("gemini-2.5-pro"),
  },
];

export function getModelPreference(): ModelPreference {
  const pref = process.env.VANTAGE_MODEL_PREFERENCE?.toLowerCase();
  if (pref === "flash" || pref === "pro") return pref;
  return "auto";
}

export function getModelsForPreference(preference: ModelPreference): ModelConfig[] {
  switch (preference) {
    case "flash":
      return MODELS.filter((m) => m.id === "flash");
    case "pro":
      return MODELS.filter((m) => m.id === "pro");
    case "auto":
    default:
      return [...MODELS];
  }
}

function isRateLimitError(error: unknown): boolean {
  if (error instanceof Error) {
    const msg = error.message.toLowerCase();
    return (
      msg.includes("429") ||
      msg.includes("rate limit") ||
      msg.includes("quota") ||
      msg.includes("resource_exhausted")
    );
  }
  return false;
}

function isTimeoutError(error: unknown): boolean {
  if (error instanceof Error) {
    return (
      error.name === "AbortError" ||
      error.message.toLowerCase().includes("timeout")
    );
  }
  return false;
}

export function shouldFallback(error: unknown): boolean {
  return isRateLimitError(error) || isTimeoutError(error);
}
```

**Files touched:** `lib/model.ts` (new)

---

## Task 2: Update `lib/agent.ts` to use the cascade

Replace the single `google("gemini-3.1-pro-preview")` call with a loop over the cascade models.

### Key changes:

1. Import from `lib/model.ts`:

```typescript
import { getModelPreference, getModelsForPreference, shouldFallback } from "@/lib/model";
```

2. Replace the `try` block in `runAgent()` with a cascade loop:

```typescript
const preference = getModelPreference();
const models = getModelsForPreference(preference);

for (let i = 0; i < models.length; i++) {
  const modelConfig = models[i];
  try {
    console.log(`[agent] Trying ${modelConfig.label}...`);

    const result = await generateText({
      model: modelConfig.create(),
      system: systemPrompt,
      prompt: toPrompt(messages, previousResponse),
      tools,
      stopWhen: stepCountIs(10),
      providerOptions: {
        google: {
          thinkingConfig: {
            thinkingLevel: "medium",
          },
        },
      },
      experimental_onToolCallStart: async ({ toolCall }) => {
        const status = mapToolToStatus(toolCall.toolName);
        if (status) emitOnce(status);
      },
      onStepFinish: async ({ toolCalls }) => {
        if (toolCalls.length === 0) emitOnce("generating_response");
      },
    });

    const text = result.text;
    const hasJson = /```json\s*[\s\S]*?```/i.test(text);

    if (hasJson) {
      return extractJson(text);
    }
    return text.trim();
  } catch (error) {
    console.error(`[agent] ${modelConfig.label} failed:`, error);

    if (shouldFallback(error) && i < models.length - 1) {
      console.log(`[agent] Rate limited or timed out, trying next model...`);
      continue;
    }

    // Last model in cascade failed — use local fallback
    break;
  }
}

console.log("[agent] All models exhausted, using local fallback");
return runFallbackAgent(messages, onStatus);
```

3. Remove the hardcoded `google("gemini-3.1-pro-preview")` line entirely.

4. Remove the `if (!apiKey)` early-return — the cascade handles missing keys by catching errors and falling through.

**Files touched:** `lib/agent.ts`

---

## Task 3: Add `VANTAGE_MODEL_PREFERENCE` env var support

### Update `.env.local.example`:

Add the new variable:

```
VANTAGE_MODEL_PREFERENCE=auto          # auto | flash | pro
```

### Log the active preference on startup:

At the top of `runAgent()`, log which mode is active:

```typescript
const preference = getModelPreference();
console.log(`[agent] Model preference: ${preference}`);
```

This helps with debugging during development.

**Files touched:** `.env.local.example`

---

## Task 4: Switch from `prompt` string to `messages` array format

The current `toPrompt()` function concatenates all messages into a single flat string passed via the `prompt` parameter. This loses role information and makes multi-turn less effective.

### Update `runAgent` to use the `messages` parameter instead:

Replace `prompt: toPrompt(messages, previousResponse)` with a proper messages array:

```typescript
function toMessages(
  messages: Array<Pick<ChatMessage, "role" | "content">>,
  previousResponse?: AgentResponse | null,
): Array<{ role: "user" | "assistant"; content: string }> {
  const formatted = messages.map((msg) => ({
    role: msg.role as "user" | "assistant",
    content: msg.content,
  }));

  if (previousResponse && previousResponse.ranked_properties.length > 0) {
    const summary = previousResponse.ranked_properties
      .map((sp, i) => {
        const p = sp.property;
        const ds = sp.dimension_scores;
        return `#${i + 1} ${p.address} — $${p.price.toLocaleString()}, score ${sp.overall_score}/10 (safety:${ds.safety} schools:${ds.schools} transit:${ds.transit} noise:${ds.noise} greenness:${ds.greenness} walkability:${ds.walkability} financial:${ds.financial_health} climate:${ds.climate_risk})`;
      })
      .join("\n");

    formatted.push({
      role: "assistant",
      content: `[Previous results for context]\n${summary}`,
    });
  }

  return formatted;
}
```

Then in the `generateText` call, use `messages` instead of `prompt`:

```typescript
const result = await generateText({
  model: modelConfig.create(),
  system: systemPrompt,
  messages: toMessages(messages, previousResponse),
  // ... rest stays the same
});
```

**Files touched:** `lib/agent.ts`

---

## Task 5: Optimize token usage

Free-tier models cap at 250K TPM. With 6 tool calls and large tool results, we can approach this limit. Optimize:

### 5a. Truncate tool results

In each tool's `execute` wrapper, truncate large arrays before returning to the model. For example, `get_amenities` can return dozens of amenities — the model only needs the top 8:

The tools already handle this (they return sliced results), but double-check:
- `search-properties.ts`: returns at most ~20 properties. OK.
- `get-amenities.ts`: already slices to reasonable count. OK.
- `get-valuation.ts`: returns at most 5 comps. OK.

### 5b. Reduce system prompt tokens

The current system prompt in `lib/agent.ts` is ~400 tokens. It can be tightened by removing the full JSON shape example and replacing it with a shorter reference:

Replace the detailed JSON shape in the system prompt with:

```
Return a final JSON object matching the AgentResponse type: ranked_properties (array of ScoredProperty with property, overall_score 1-10, dimension_scores, streetscape, crime, climate, nearby_amenities, valuation, ai_summary), preference_chips (array with label, score, dimension), default_amenity_overlays (1-3 strings), reasoning (string).
```

This saves ~200 tokens per request while keeping the instruction clear.

### 5c. Add request-level timeout

Add an `AbortController` with a 45-second timeout to prevent hanging requests from blocking the cascade:

```typescript
const controller = new AbortController();
const timeout = setTimeout(() => controller.abort(), 45_000);

try {
  const result = await generateText({
    // ...
    abortSignal: controller.signal,
  });
  clearTimeout(timeout);
  // ...
} catch (error) {
  clearTimeout(timeout);
  // ... cascade logic
}
```

**Files touched:** `lib/agent.ts`

---

## Task 6: Update constants for new map style

Person B will switch the map to Mapbox Standard style with dawn lighting. Update `lib/constants.ts` with the new map constants so they're defined in one place:

```typescript
export const MAP_STYLE = "mapbox://styles/mapbox/standard";
export const MAP_LIGHT_PRESET = "dawn" as const;
export const MAP_PITCH = 60;
export const MAP_BEARING = -30;
```

Remove the old `MAP_STYLE = "mapbox://styles/mapbox/streets-v12"`.

**Note:** This is a shared file — coordinate with the team. Person B depends on these constants.

**Files touched:** `lib/constants.ts` (shared — coordinate)

---

## Task 7: Test the cascade

1. Run `pnpm dev`
2. Set `VANTAGE_MODEL_PREFERENCE=flash` — verify queries use Flash
3. Set `VANTAGE_MODEL_PREFERENCE=pro` — verify queries use Pro
4. Set `VANTAGE_MODEL_PREFERENCE=auto` — verify cascade behavior
5. Temporarily set an invalid API key — verify it falls through all models to the local fallback
6. Submit multiple queries in quick succession — verify 429s are caught and cascade to the next model
7. Verify multi-turn still works (follow-up queries with previous context)
8. Check console logs for `[agent] Trying...`, `[agent] Rate limited...`, `[agent] Model preference:` messages
9. Run `pnpm build` — must succeed

---

## Completion checklist

- [ ] `lib/model.ts` — model config, cascade utilities, 429/timeout detection
- [ ] `lib/agent.ts` — cascade loop replaces single model call
- [ ] `VANTAGE_MODEL_PREFERENCE` env var controls model selection (auto/flash/pro)
- [ ] `toMessages()` replaces `toPrompt()` — proper messages array for multi-turn
- [ ] System prompt optimized for fewer tokens
- [ ] 45-second timeout per model attempt
- [ ] `lib/constants.ts` updated with Standard style + dawn lighting constants
- [ ] `.env.local.example` updated
- [ ] Cascade works: Flash -> Pro -> local fallback
- [ ] `pnpm build` succeeds
- [ ] Commit with: `feat(agent): add model cascade with Flash/Pro/local fallback and token optimization`
