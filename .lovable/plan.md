# Bevel-Pilot — Implementation Plan

A desktop-first 3-column AI workspace: command topbar, chat history sidebar (left), AI chat (center), health + schedule dashboard (right). Dark, monochrome, single accent per area. Mock data only — no backend wiring this round.

## Stack

TanStack Start (existing template) + React + TS + Tailwind v4 + shadcn/ui + Recharts + lucide-react + react-markdown. Fonts: Inter, JetBrains Mono, Instrument Serif via Google Fonts in `__root.tsx` head.

## Files to create

```
src/lib/mock.ts                          # typed mock data from spec §5
src/routes/index.tsx                     # replace placeholder, render <Workspace/>
src/components/workspace/Workspace.tsx   # grid shell + responsive rules
src/components/workspace/Topbar.tsx      # command bar + greeting + weather + avatar
src/components/workspace/CommandPalette.tsx  # ⌘K modal (simple)
src/components/workspace/LeftSidebar.tsx # history list, new chat, collapse rail
src/components/chat/ChatPane.tsx         # message list + sticky input + welcome state
src/components/chat/Message.tsx          # user bubble / AI flat with markdown + actions
src/components/chat/ChatInput.tsx        # autogrow textarea + ⌘↵
src/components/dashboard/RightSidebar.tsx
src/components/dashboard/RecoveryCard.tsx     # SVG ring + stats
src/components/dashboard/MetricGrid.tsx       # 2×2 with Recharts sparklines
src/components/dashboard/ScheduleList.tsx     # timeline rows, pulse on current
src/components/dashboard/StreakStrip.tsx
src/hooks/useCountUp.ts                  # rAF number count-up
src/hooks/useStreamText.ts               # token-by-token mock streaming
src/hooks/useReducedMotion.ts
```

Update `src/styles.css` with the Bevel-Pilot dark token palette (override existing tokens in `:root` + force-dark; remove `.dark` variant usage by applying tokens at root) and register accent tokens (`--accent-emerald`, `--accent-amber`, `--accent-red`, `--accent-blue`, `--accent-violet`). Card/border/text tokens map to spec values via `oklch`.

Update `src/routes/__root.tsx` head: add Google Fonts preconnect + Inter/JetBrains Mono/Instrument Serif links; set `<html class="dark">` and update title/description to "Bevel-Pilot".

## Layout shell

CSS Grid on the body wrapper: `grid-template-rows: 56px 1fr` and inner row `grid-template-columns: 240px 1fr 360px`. Page itself does not scroll — only the three inner regions. Breakpoints:

- ≥1280px: full 3-col
- 1024–1279px: left collapses to 48px icon rail
- 640–1023px: left becomes hamburger sheet, right becomes slide-over triggered by recovery chip in topbar
- <640px: stack — chat full, dashboard sections become a horizontal snap-scroll row below

## Component behavior

- **Topbar**: pill input focuses on `⌘K` (global keydown). Opens `CommandPalette` (shadcn Command in Dialog) listing suggestions + chat history.
- **LeftSidebar**: maps `chat_history`; current chat row gets 2px violet left border. Collapse state stored in local component state, derived from viewport.
- **ChatPane**: renders `current_chat_messages` from mock. User messages = `#1F1F1F` bubble right; AI messages = no bubble, leading violet `●`, react-markdown body, hover-revealed action row (Copy / Regenerate / 👍 / 👎). Empty state shows hero + 4 suggestion chips. Submitting input appends user message then mock-streams a canned AI reply via `useStreamText` (split on space, 25ms cadence, respects reduced motion).
- **RecoveryCard**: SVG circle (r=36, stroke-dasharray based on score/100), color picked from `recovery_state`. Big number uses `useCountUp`. Right column has 3 stat lines with arrow + color (RHR lower-is-better → green down arrow).
- **MetricGrid**: 4 cards, each a Recharts `<AreaChart>` 60×24 with gradient fill, no axes/grid/tooltip, single accent. Null values filtered.
- **ScheduleList**: maps `schedule`. Past = 0.35 opacity + line-through. Current = pulse animation on dot (CSS keyframes) + subtle row bg. Footer aggregates deep work / movement from titles (hardcoded summary line OK — spec shows literal text).
- **StreakStrip**: 14 dots row, last 12 emerald, leading 2 dim.

## Motion / a11y

- All mount animations via CSS (`@keyframes fade-up` 200ms) gated by `prefers-reduced-motion`.
- `useStreamText` and `useCountUp` short-circuit to final value when reduced motion is on.
- `<aside>` for sidebars, `<main>` for chat, `<time dateTime>` for schedule times. Recovery ring has `aria-label="Recovery score 87, optimal"`. Arrows accompany color cues.

## Mock data

Single `src/lib/mock.ts` exporting a typed `mock` const matching the JSON in spec §5 verbatim. All components import from there. No fetch, no env vars.

## Explicit non-goals (per spec §9)

No landing/login/settings/footer/light-mode/marketing, no axes on sparklines, no shadows (1px borders only), no gradient avatars, no Lovable badge.

## Verification

After edits, rely on the harness build + open preview to confirm: 3-column at desktop width renders correctly, ⌘K focuses the command bar, sending a message streams a mock reply, ring + sparklines render, and responsive collapse works at 1100px and 800px widths.
