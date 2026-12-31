---
name: react-components
description: How to write React components that stay lean, keep state local, and rerender minimally. Use this skill whenever you are about to write, rewrite, or substantially refactor a React component — including form UI, modals, lists, tables, dashboards, cards, layouts, or any .tsx/.jsx file that returns JSX — even when the user just says "add a component", "build this screen", "make a UI for X", or hands over a design. Also use it when the user reports a React performance problem (too many rerenders, laggy typing, slow lists) or asks where state should live. Default to using it for React work rather than skipping it; the design-first and typecheck steps are easy to forget without it.
---

# Writing React components

The goal is components a reader understands in one pass and React rerenders as little as possible. Those two goals usually pull in the same direction: a component that does one thing has a small state surface, and a small state surface is a small rerender surface.

Work in three phases — **design, then plan, then write** — and typecheck before you call it done. The phases exist because the expensive mistakes in React are structural. Once state lives in the wrong place or a component owns two concerns, fixing it means rewriting it. Deciding those things on paper first costs a minute; discovering them after the code exists costs the whole file.

## Phase 1 — Design first

Before writing implementation code, settle what the thing *looks like* and get the user's agreement.

**Ground it in what already exists.** This is the part that gets skipped and shouldn't be. Read the components that will sit around this one, the design system or UI primitives the project already has (`Button`, `Card`, whatever it calls them), the spacing and color tokens, and one or two components of similar shape. A design invented in a vacuum produces a component that looks foreign and reimplements primitives that were already there. Name what you found, so the user can see the design is anchored: *"Using the existing `Card` + `Stack`, matching the density of `InvoiceRow`."*

**Look for what you can reuse instead of building.** The same pass that grounds the design should be looking for components you don't have to write. Search by shape and behavior, not just by name — a `DataTable` may be the thing you need even if this screen calls it a "list", and a `Popover` may already do what you were about to build as a "dropdown". The cheapest component is the one that already exists and is already debugged.

Three outcomes, and they're worth distinguishing:

- **It fits as-is** — use it, say so, and move on.
- **It fits with a small generalization** — a new prop, a variant, a hardcoded value lifted into a parameter. This is usually the right trade, but it's not yours to make alone: changing a shared component touches every existing caller, and the user knows things you don't about who depends on it and whether it's meant to stay narrow. Describe the component, the change, and who else uses it, then ask.
- **It's a near-match that would need contorting** — say what you found and why you're not using it, then build fresh. Bending a component into a shape it wasn't meant for produces something worse than either alternative: the original grows props that only one caller passes, and the new use site inherits behavior it has to work around.

Then pick the form by complexity, and say which you picked and why:

- **Simple component** (a badge, a single input, a row) — a short textual description of the layout and states is enough. Don't manufacture a mockup for something you can describe in three lines.
- **Non-trivial UI** (anything with multiple states, a layout worth arguing about, or several variants) — build an interactive HTML artifact using the real tokens and the real neighboring component styles, so what the user approves is what they'll get. Include the states that actually matter: empty, loading, error, overflow/long-content, and any variants.

**Then stop and end your turn.** Post the design and the Phase 2 plan together, ask for a go-ahead, and don't edit any files until the user replies. A design that gets rejected after the code exists wasted the code.

This applies to every change that alters what the user sees, including a few lines of JSX added to an existing component. A small change gets a shorter design, not a skipped one: a few lines of text covering layout, states and plan is enough. The original request is not the go-ahead, however clear it is, because it says what to build and not how it should look. Skip the wait only when the user has already approved this design or told you to go straight to code, or when nothing visible changes (a pure refactor or performance fix). If you think the wait isn't worth it in some other case, say so and ask; don't decide it yourself.

## Phase 2 — Plan the structure

Alongside the design, write out — briefly, in prose or a small tree, not a document — the implementation decisions:

1. **Component tree**, with the split points marked.
2. **Props** for each piece, and their types.
3. **Where each piece of state lives**, and why there.
4. **What triggers a rerender** of what.

### Split at rerender boundaries

Split a component when doing so isolates state so a rerender stays local. That is the primary reason; reuse is a welcome secondary one.

Concretely: if one piece of the UI has state that changes often (a text input's value, a hover state, an open/closed disclosure, anything animating) and the rest of the component doesn't care about it, that piece becomes its own component and owns that state. Then typing in the input rerenders the input, not the table below it.

The inverse test is just as useful: if pulling a piece out changes nothing about what rerenders and it isn't reused, you've created a single-use wrapper that costs a file and buys nothing. Leave it inline. Length alone is not a reason to split — a long component that rerenders as one unit and reads top to bottom is fine. A short one holding three unrelated states is not.

**One component per file, always.** A split is a new file, named after the component it holds; never a second component defined further down an existing file, not even a small private helper component "only used here". This is not negotiable on the grounds that the helper is short or unexported — a file with two components makes both harder to find, and the second one is invisible to anyone searching by filename. So the decision to split and the decision to create a file are the same decision: if it isn't worth its own file, it isn't worth splitting, and it stays inline as JSX in the parent.

### Push state as far down as possible

State belongs in the lowest component that needs it. Every level you lift it above that necessity is a subtree that rerenders for a change it doesn't care about.

When two siblings need the same state, the instinct is to lift it to the parent — but check first whether the *sibling relationship* is the real requirement or whether one of them could own it and the other take a callback. When lifting is genuinely right, consider whether the parent can pass `children` through: content passed as `children` is created by the grandparent and keeps its identity across the parent's rerenders, so it doesn't rerender when the parent's state changes. That pattern solves a surprising share of "I had to lift it and now everything rerenders" problems without any memoization.

### Global state to kill prop drilling

Stay agnostic about the library — use whatever the project already has (Zustand, Jotai, Redux, Context, a query cache) and follow its existing patterns; don't introduce a new one.

Reach for it when a value is threaded through components that have no use for it themselves — three or more levels of pass-through is the usual smell. Prop drilling isn't only ugly; every intermediate component rerenders when the value changes even though it only forwards it.

Whatever the store, **subscribe to the narrowest slice**. A selector that returns one field rerenders on that field; one that returns the whole store rerenders on everything. With plain Context there is no selector — the whole consumer tree rerenders on any change — so split providers by update frequency, or keep rarely-changing config in Context and put the churny state elsewhere.

**Moving state into global state is the user's call.** It changes the app's architecture, not just this file. Recommend it with the reason and wait.

## Phase 3 — Write it

**Data fetching lives in a hook, outside the component.** Any component that queries — a data-fetching library's `useQuery`/`useMutation`, a generated client hook, a raw fetch in an effect — gets that wrapped in its own named hook in its own file: `useDocumentList`, `useInvoice(id)`, `useUpdateSettings`. The component calls the hook and renders what comes back.

Follow whatever data layer the project already uses; the rule is about where the call lives, not which library makes it.

This is worth being strict about because the seam it creates pays off in several directions at once. The component becomes a pure function of its data, so reading it tells you what it renders without also teaching you the API. The query key, the select/transform, the stale time, the error shape — the things that are easy to get subtly inconsistent — live in one place, so a second component that needs the same data gets the same behavior for free instead of a near-copy that drifts. And the derivation you'd otherwise scatter through the body (filtering, sorting, shaping the response into what the UI actually wants) belongs in the hook, where it's memoized once and where a change to the response shape has exactly one place to land.

The hook returns what the UI needs, not the raw client object — the data in its final shape, plus the loading and error states the design accounts for. If the component is destructuring deeply or reshaping the result before using it, that work belongs back in the hook.

**Hoist everything that doesn't close over props or state.** Pure helpers, constants, config objects, option arrays, regexes, variant maps, type definitions — these go outside the component, at module scope. Inside the body they're rebuilt on every render for no reason, and a fresh object or array identity passed as a prop defeats every memoization downstream of it. Outside, they cost nothing and the component body shrinks to the part that's actually about this render.

**Use specific imports, not barrel imports.** `import { Button } from '@/ui/button'`, not `import { Button } from '@/ui'`. Barrels make the bundler pull in and evaluate the whole module graph behind the barrel, which slows cold builds, weakens tree-shaking, and creates import cycles that are miserable to untangle. The specific path is no harder to write and the tooling can follow it.

**Memoize on evidence, not reflex.** `useMemo` and `useCallback` are not free — they cost a dependency array to keep correct and a line of noise per use. Use them when there's a reason you can state:

- the computation is genuinely expensive (sorting or filtering a large list, parsing, heavy derivation), or
- the value is a dependency of another hook, or
- the value is a prop to a memoized child, where a fresh identity would defeat the memo.

Wrapping a string concat or a two-item array in `useMemo` is clutter that makes the real ones harder to spot. If you can't say which of the three reasons applies, skip it.

**`React.memo` is the user's call.** When you think a child is worth memoizing — it's expensive to render, or it sits in a list, or it rerenders often on unchanged props — say so, say why, and ask. Don't sprinkle it. `React.memo` only helps when the props are actually stable, so proposing it usually means proposing `useCallback`/`useMemo` on the parent too; that's a real change to the parent's shape and worth a moment of the user's attention.

**Suspense is the user's call too.** If a component's data loading would read better as Suspense + a boundary than as local loading state, raise it — but it depends on the data layer and where the boundary goes, which is an app-level decision. Ask rather than assume.

**Loading performance.** Usually irrelevant, and treating it otherwise adds lazy-loading indirection nobody needed. Mention it only when the component genuinely warrants it: a heavy dependency used on one rare path (a chart library, a rich-text editor, a PDF viewer), or a route-level component far down a navigation path. Otherwise say nothing.

## Before you're done: typecheck

Find the project's typecheck command and run it — check `package.json` scripts for `typecheck`/`type-check`, otherwise `tsc --noEmit` with the right config.

In a monorepo this needs care, and it's where the step usually goes wrong. A root-level typecheck may not cover the workspace you edited, and the app's real config is often a project-referenced file (`tsconfig.app.json`) rather than the `tsconfig.json` that just holds references. Run it for the workspace the component lives in — usually via the package manager's filter (`pnpm --filter <pkg> typecheck`) — and if shared packages are consumed as built output rather than source, they may need building first or your types will be stale.

Fix what it reports before reporting done. If you genuinely can't determine the command, say so explicitly rather than quietly skipping it.

## Wrapping up

Close with what the user needs to decide, not a recap of what you wrote. The open questions from above — reusing-by-generalizing an existing component, memo, Suspense, global state — belong here as concrete recommendations with reasons, along with the typecheck result. Anything you deliberately left out (a memoization you judged unnecessary, a split you decided against) is worth one line if a reader might expect it, so they can disagree.
