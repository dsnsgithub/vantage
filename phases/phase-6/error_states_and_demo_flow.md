# Phase 6 — Person C (Chat UI + UX + Integration Flow)

**Branch:** `phase-6/person-c`
**Role:** Finish the end-to-end demo flow. Handle user-visible errors cleanly, tighten loading and transition UX, and make the app presentation reliable for judges on both desktop and mobile.
**Time budget:** ~4-5 hours
**Depends on:** Phase 5 page flow already exists in `app/page.tsx`, with related chat components under `app/components/chat/`.

Read `AGENTS.md` at the project root before starting. Follow all coding conventions listed there.

---

## Pre-flight

```bash
git checkout main && git pull
git checkout -b phase-6/person-c
```

---

## Context: The UX has the shape, now it needs polish under failure and repetition

By Phase 5, the app already includes:

- splash and landing animation
- prompt chips
- always-mounted map
- immersive loading state
- `AgentProgress`
- sidebar and message flow
- detail-panel integration

That is enough for a strong demo. Phase 6 should make the experience robust when things go wrong and smooth when the team rehearses the same flow over and over.

Do **not** change shared contracts in `lib/types.ts` or shared constants in `lib/constants.ts` from this branch. Keep the work in Person C owned files only.

---

## Task 1: Formalize the happy-path demo flow in `app/page.tsx`

The main page currently contains the end-to-end orchestration. Use Phase 6 to make the full flow intentional and easy to demo.

### The target sequence

1. splash
2. landing
3. prompt submission
4. immersive loading
5. results state
6. follow-up question
7. property deep dive
8. reset or rerun

### Requirements

- Remove awkward state jumps between splash, landing, and split view.
- Make sure the user always has one obvious next action.
- Keep the first-query journey readable even if backend latency spikes.
- Preserve prior useful context instead of aggressively clearing state during every transition.

### Files touched

- `app/page.tsx`

### Suggested commit checkpoint

```bash
git add app/page.tsx
git commit -m "feat(chat): finalize responsive demo flow"
```

---

## Task 2: Build robust user-visible error and empty states

Use owned chat/page files only:

- `app/page.tsx`
- `app/components/chat/ChatSidebar.tsx`
- `app/components/chat/StatusBar.tsx`
- `app/components/chat/AgentProgress.tsx`

### States to design explicitly

1. transient API failure
2. no results found
3. partial response or local fallback response
4. retry flow
5. disabled or guarded submit state while loading
6. follow-up failure while prior results already exist

### UX rules

- A failure should never leave the user wondering whether the app is still working.
- If a follow-up fails, preserve the prior successful results and let the user retry.
- Error copy should be calm and actionable, not technical.
- “No results” is not the same state as “request failed.” Treat them differently.

### Suggested behaviors

- keep the last successful map/detail state visible when a new follow-up fails
- show an inline retry affordance instead of forcing a full app reset
- prevent duplicate submit while a request is already in flight
- make fallback-mode responses feel intentional rather than broken

### Suggested commit checkpoint

```bash
git add app/page.tsx app/components/chat
git commit -m "feat(chat): add robust error and empty states"
```

---

## Task 3: Tighten loading-state messaging and perceived responsiveness

The loading UI already exists, but it should feel clearer and more polished in a judged demo.

### In scope

- `app/components/chat/AgentProgress.tsx`
- `app/components/chat/StatusBar.tsx`
- loading-related orchestration in `app/page.tsx`

### Goals

1. Keep the existing backend status values intact.
2. Improve copy and sequencing so the user understands the work without backend jargon.
3. Make the interface feel alive even if latency stretches.
4. Keep the messaging aligned with the cream, calm, map-table visual direction.

### Implementation guidance

- Use human-readable verbs and short phrases.
- Avoid copy that sounds like internal infrastructure.
- Keep visual progress moving even when the backend is between emitted statuses.
- Make sure the loading state does not visually compete with the map or the detail surfaces.

### Example tone

- "Searching Irvine listings"
- "Checking neighborhood safety"
- "Looking for schools, parks, and daily essentials"
- "Comparing home values"

### Suggested commit checkpoint

```bash
git add app/page.tsx app/components/chat/AgentProgress.tsx app/components/chat/StatusBar.tsx
git commit -m "fix(chat): polish loading and retry flow"
```

---

## Task 4: Final responsive and demo-presentation pass

This is the last chance to make the interface reliable on the devices the team will actually use.

### Explicitly test and polish

- desktop split view
- tablet widths
- mobile layout when sidebar and detail panel compete for space
- readable spacing and typography during the live demo
- keyboard usability
- pointer usability during repeated rehearsals

### Things to watch

- stacked panels fighting for height
- chat input getting trapped off-screen
- detail panel feeling detached from the selected property
- excessive motion on smaller screens
- loading and error surfaces covering critical controls

If there is a tradeoff between animation complexity and demo clarity, choose clarity.

---

## Task 5: Add a practical demo rehearsal script

This section should help the person driving the demo, not just the engineer implementing the UI.

### Include a recommended rehearsal flow

1. Opening prompt to use first
2. Which map/detail interaction to show second
3. Which follow-up question to use next
4. How to show one resilience story without derailing the demo
5. How to recover if the first request fails
6. How to reset between runs without refreshing the whole app if possible

### Recommended first prompt

Use one prompt that predictably surfaces multiple strengths:

> Quiet family home near good schools in Irvine under $800k

Then show:

1. top-ranked result on the map
2. detail panel
3. listing popover
4. one follow-up refinement

Keep the live flow under two minutes.

---

## Testing

Before opening a PR, verify all of the following:

- `pnpm lint` passes
- `pnpm build` passes
- first-query happy path works from landing to ranked results
- follow-up refinement returns new structured results cleanly in the UI
- plain-text comparison or explanation follow-up displays cleanly
- temporary backend failure shows a recoverable error state
- previous successful results remain visible when a follow-up fails
- desktop and mobile layouts both remain usable
- the demo can be repeated without refreshing after every run

---

## Completion Checklist

- [ ] `app/page.tsx` presents a clean, intentional happy-path flow
- [ ] transient failure, no-results, and fallback states are distinct and understandable
- [ ] retry affordances exist where they materially help
- [ ] loading messaging is human-readable and feels alive under latency
- [ ] duplicate submit is guarded while requests are in flight
- [ ] desktop, tablet, and mobile layouts all remain demo-usable
- [ ] a practical rehearsal script is documented for the presenter
- [ ] no shared contracts or shared constants were changed
- [ ] `pnpm lint` passes
- [ ] `pnpm build` passes
- [ ] branch contains multiple small commits rather than one large dump
