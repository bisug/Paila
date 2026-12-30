# Paila — Agent Instructions

Next.js 16 / React 19 / TypeScript 7 / Tailwind v4 / Supabase / Bun. Repo root is this nested `Paila/` folder. Agents only;
humans: `README.md`, `docs/CONTRIBUTING.md`. On conflict, `package.json` and code/config
outrank docs — fix stale docs you relied on, in the same change.

## Decisions

- Reuse first: grep for an existing helper/component/pattern and follow neighbouring
  code. For library APIs, trust the installed version's docs (`node_modules/next/dist/docs/`
  for Next/React) or current official docs — not memory of older releases.
- Challenge overengineering: a new dependency, abstraction, cache, global store, or
  config option for a hypothetical need gets one short pushback — simpler option,
  tradeoff, recommendation. Stop and confirm before irreversible work, schema or
  auth/security changes, major upgrades, breaking APIs, costly ambiguity. If confirmed
  after challenge, proceed and note the risk once. Do not block trivial reversible work.
- Smallest correct change, in order: existing code > framework/platform feature >
  standard library > installed dependency > minimal new code. Abstract only at the
  second real use; deletion beats addition. No new dependency without saying why the
  options above fail. Bun only — never npm/yarn/pnpm/npx. Use `bun`/`bun x` and Bun built-ins (`bun check`, `bun fmt`, `bun lint`, `bun test`) where they fit; run `bun audit` after any dependency change.

## Project traps

- No env vars = demo mode (in-memory Supabase stand-in, dev only). Never ship demo
  flags (`ENABLE_DEMO_SCAN`) to production.
- `src/proxy.ts` is the Next 16 proxy (not `middleware.ts`): session refresh + route
  guard only. Authorization lives in the server action (`requireAdmin()`) and RLS.
- Supabase clients differ by import: `integrations/supabase/client.ts` is the demo
  stand-in, `server.ts` the real SSR client, `client.server.ts` service-role. Check
  which surface a module uses before touching it. Demo client warns on unseeded tables.
- Locations: routes `src/app/<group>/`, views `src/components/views/`, primitives
  `src/components/ui/` (extend shadcn/Radix variants, never fork), server actions
  `src/lib/actions/`, server-only helpers `src/lib/server/`, hooks `src/hooks/`, `@/*`
  alias. Server Components by default; `"use client"` only for interaction/browser APIs.
  Server state uses the tiny cache in `src/lib/query-cache.ts` via `src/hooks/use-query.ts`
  (`useQuery`/`useMutation`) — no global client store for it. New routes: thin
  server `page.tsx` (metadata/data) → `components/views/<Feature>View`; no title-only
  layouts; split giant views by job when touched (logic→`lib/`+test, state→`hooks/`).
  New features may colocate under `src/features/<domain>/`; actions stay in `lib/actions/`.
- Validate input server-side (actions/route handlers) before DB/external calls; reuse
  `src/lib/server/guardrails.ts` (rate limit/timeout/fetch). Never trust client-supplied
  ids, roles, prices, ownership. No `dangerouslySetInnerHTML` without sanitization.
- Migrations: append a new timestamped file in `supabase/migrations/`; never edit an
  applied one. New tables get RLS (owner/admin policies); test the deny case
  (other user / unauthenticated), not only allow. After schema changes run
  `bun run db:types` to regenerate DB types.
- Secrets server-only: only `NEXT_PUBLIC_*` reaches the client; service-role key never
  in client code/bundle. New server env reads belong in `src/lib/server/`,
  `src/integrations/supabase/`, or route handlers; document new vars in `.env.example`
  (no real values);
  never commit `.env*`. Auth redirects via `getSafeRedirectPath` only.
- New external origin → narrow allow-list in `next.config.ts` (CSP/`remotePatterns`).
  Never loosen production CSP (wildcards, `'unsafe-eval'`) to make a change pass;
  restart dev server after `next.config.ts` changes.

## Frontend

- Tailwind v4 tokens in `src/styles.css`; semantic token utilities only, no raw hex
  (lint enforces). Lucide icons only.
- No hardcoded user strings: i18n keys in `src/locales/<locale>/common.json`, all 25
  locales. Maps: MapLibre GL, keyless services (`src/lib/maps.ts`,
  `src/lib/server/osm.ts`) — never a Mapbox token (README is stale here).
- Labelled controls, visible focus, keyboard-operable, mobile-first, no h-overflow.
  No nested interactive elements (no button/link inside button/link).

## Verify

- Read `docs/CHANGELOG.md` and relevant `docs/` before changing code; every change adds
  an Unreleased changelog entry (Added/Changed/Fixed) and fixes docs it makes stale.
- Non-trivial logic → colocated `*.test.ts` (`bun test`); user flows → Playwright in
  `e2e/` (reuses a server on :3000 — kill stray dev servers if e2e acts oddly). Smallest
  diff fixing the request incl. affected callers; no unrelated refactors.
- Before claiming done, run the CI mirror and report actual results (never claim an
  unrun gate; never delete/skip tests for green): `bun run format:check`,
  `bun run typecheck`, `bun run lint`, `bun test`, `bun run build`,
  `bun scripts/check-perf-budgets.mjs`, `bun run test:e2e`.
- Update `README.md`/`docs`/`.env.example` in the same change when setup, behaviour,
  or config changes. Conventional commits, small and focused.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
