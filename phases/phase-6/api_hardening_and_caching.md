# Phase 6 — Person A (Backend + AI Agent)

**Branch:** `phase-6/person-a`
**Role:** Harden the `/api/chat` streaming path and agent loop for demo reliability. Add practical caching, timeout handling, graceful fallback behavior, and an explicit validation/rehearsal checklist.
**Time budget:** ~4-5 hours
**Depends on:** Phase 5 merged enough that `app/api/chat/route.ts`, `lib/agent.ts`, and the tool files are already working end-to-end.

Read `AGENTS.md` at the project root before starting. Follow all coding conventions listed there.

---

## Pre-flight

```bash
git checkout main && git pull
git checkout -b phase-6/person-a
```

---

## Context: Phase 6 is hardening, not new product scope

By Phase 5, the backend already streams SSE from `app/api/chat/route.ts`, the agent loop in `lib/agent.ts` can produce either structured `AgentResponse` data or plain-text follow-ups, and the six tools are functional enough to power the UI.

What is still weak for a live demo:

- request validation is minimal
- the SSE stream has no heartbeat, so long calls can feel frozen
- there is no explicit abort/disconnect handling on the stream
- the agent loop in `lib/agent.ts` still relies on a single hardcoded Gemini path
- repeated demo prompts pay the full tool cost every time
- tool failures are survivable in some places but not systematically hardened

Phase 6 should make the backend dependable under repeated demo usage. Do **not** invent new shared contracts, status enums, or API response shapes in this phase. Preserve the existing `POST /api/chat` contract, `AgentResponse`, and `StreamingStatus` values from `lib/types.ts`.

---

## Task 1: Harden `POST /api/chat` SSE behavior

Update `app/api/chat/route.ts` without changing the public event contract already consumed by Person C.

### Requirements

1. Validate both `messages` and `previousResponse`.
2. Preserve the existing event shapes:
   - `{"type":"status","status":"..."}`
   - `{"type":"result","data":<AgentResponse>}`
   - `{"type":"text","content":"..."}`
   - `{"type":"error","message":"..."}`
3. Add heartbeat events often enough that the client never looks dead during slow tool calls.
4. Stop writing to the stream after disconnect or abort.
5. Guarantee that every failure path closes the controller cleanly.

### Implementation guidance

- Keep request-body parsing inside the top-level `try/catch`.
- Add a narrow validator for `previousResponse` instead of trusting arbitrary JSON.
- Use `request.signal` to detect aborts.
- Wrap `controller.enqueue` in a small `sendEvent()` helper that checks whether the stream is still writable.
- Add a heartbeat interval that sends a lightweight SSE event such as:

```ts
data: {"type":"heartbeat"}
```

This heartbeat is implementation-only for resiliency. It must not replace or alter the existing frontend-visible status/result/text events.

- Clear the heartbeat timer in every exit path.
- Ensure the stream cannot double-close if the request aborts during agent execution.

### Files touched

- `app/api/chat/route.ts`

### Suggested commit checkpoint

```bash
git add app/api/chat/route.ts
git commit -m "feat(agent): harden sse stream handling"
```

---

## Task 2: Make `lib/agent.ts` resilient under demo conditions

The current `lib/agent.ts` still uses a single hardcoded Gemini model path and flattens the entire conversation into a prompt string. That is good enough for an MVP, but fragile for repeated demo runs.

### Goals

1. Replace the single-model path with a rate-limit-aware cascade.
2. Prefer Gemini Flash first, then Gemini Pro, then the local deterministic fallback.
3. Preserve the current return type:
   - `Promise<AgentResponse | string>`
4. Keep status emission compatible with the current UI.
5. Improve logging so rate-limit or timeout failures are easy to identify during rehearsal.

### Implementation guidance

- Extract model selection into a small helper module if needed, but keep ownership inside Person A files only.
- Handle rate limits, quota errors, and timeouts as fallback-worthy failures.
- Keep the existing multi-turn rules and JSON-vs-plain-text behavior.
- If the Vercel AI SDK path cleanly supports it, stop flattening everything into a single `prompt` string and pass role-preserving messages instead.
- If proper message-mode would cause risk late in the hackathon, keep the current prompt format and document that decision in the PR. Reliability matters more than purity.

### Logging expectations

Use stable prefixes so the team can understand what failed during rehearsal:

```ts
console.log("[agent] Trying Gemini 2.5 Flash");
console.warn("[agent] Flash rate-limited, falling back to Pro");
console.error("[agent] All hosted models failed, using fallback", error);
```

### Files touched

- `lib/agent.ts`
- optional helper owned by Person A such as `lib/model.ts`

### Suggested commit checkpoint

```bash
git add lib/agent.ts lib/model.ts .env.local.example
git commit -m "feat(agent): add model fallback and timeout handling"
```

---

## Task 3: Add lightweight in-memory caching in the tool layer

Repeated demo prompts should not repeat identical expensive work when the inputs are unchanged. Add best-effort in-memory caching in Person A owned tool files under `lib/tools/`.

### Tools to cache

- `analyze-streetscape.ts`
- `get-crime-stats.ts`
- `get-climate-risk.ts`
- `get-amenities.ts`
- `get-valuation.ts`

`search-properties.ts` can stay uncached unless profiling shows repeat filtering is expensive enough to matter.

### Cache rules

1. Use module-scope `Map` objects.
2. Use deterministic keys derived from normalized inputs.
3. Use short demo-appropriate TTLs.
4. Treat caches as process-local and disposable.
5. Never let cache logic become a new source of crashes.

### Recommended TTL defaults

- streetscape: 30-60 minutes
- crime: 60 minutes
- climate: 60 minutes
- amenities: 10-15 minutes
- valuation: 15-30 minutes

These are not product guarantees. They only need to improve repeated demo responsiveness.

### Implementation shape

```ts
interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const cache = new Map<string, CacheEntry<Result>>();
```

Add helpers like:

- `getCacheKey(...)`
- `readCached(...)`
- `writeCached(...)`

Log cache hits with low-noise prefixes:

```ts
console.log("[get-amenities] cache hit", cacheKey);
```

### Files touched

- `lib/tools/analyze-streetscape.ts`
- `lib/tools/get-crime-stats.ts`
- `lib/tools/get-climate-risk.ts`
- `lib/tools/get-amenities.ts`
- `lib/tools/get-valuation.ts`

### Suggested commit checkpoint

```bash
git add lib/tools
git commit -m "feat(tools): add demo-safe in-memory caching"
```

---

## Task 4: Standardize timeout and fallback behavior across external calls

Phase 6 should finish the resilience expectations already implied in `AGENTS.md`.

### Every external dependency path should have

- `try/catch`
- bounded timeout behavior
- console logging with `[tool-name]` prefixes
- partial-result fallback instead of throwing whenever feasible

### Concretely

- Street View analysis should still return a usable placeholder result if the image or vision path fails.
- FEMA lookups should degrade to a conservative climate message instead of crashing the request.
- Overpass amenity lookups should return an empty array, not a hard failure.
- Crime and valuation tools should prefer a neutral, documented fallback result if a lookup unexpectedly misses.

### Important constraint

Do **not** change `lib/types.ts` or invent new result shapes just to represent internal failure metadata. Keep all resilience behavior inside the owned implementation.

---

## Task 5: Add a backend rehearsal matrix

The backend phase is complete only when it is proven stable during repeated demo-style usage.

### Required commands

```bash
pnpm lint
pnpm build
```

### Manual verification matrix

1. First-query happy path from landing to ranked results.
2. Repeat the same prompt twice and confirm caching improves repeat responsiveness.
3. Missing `GOOGLE_GENERATIVE_AI_API_KEY` path still produces a usable fallback result.
4. Hosted-model rate-limit or timeout path cleanly falls through the cascade.
5. Follow-up explanation/comparison returns plain text only.
6. Follow-up refinement returns a new structured `AgentResponse`.
7. Temporary tool failure still yields a response rather than a broken SSE stream.

Capture anything flaky in the PR description so the team can rehearse around it before demo day.

---

## Testing

Before opening a PR, verify all of the following:

- `pnpm lint` passes
- `pnpm build` passes
- the SSE stream closes cleanly on success
- the SSE stream closes cleanly on error
- repeated prompts benefit from cache hits
- the UI still receives statuses in the existing enum shape
- plain-text follow-ups still stream correctly
- structured results still parse correctly on the frontend

---

## Completion Checklist

- [ ] `app/api/chat/route.ts` has validation, heartbeat support, and safe close behavior
- [ ] `lib/agent.ts` uses a hosted-model cascade before falling back locally
- [ ] status emission remains compatible with the current frontend
- [ ] owned tools use short-lived in-memory caching where it materially helps
- [ ] external API failures degrade gracefully instead of crashing the chat route
- [ ] no shared contracts or shared constants were changed
- [ ] `pnpm lint` passes
- [ ] `pnpm build` passes
- [ ] branch contains multiple small commits rather than one large dump
