# Changelog

All notable changes to Paila. Format follows [Keep a Changelog](https://keepachangelog.com/); dates are ISO.

## [Unreleased]

### Added

- Full account settings page (`/profile/settings`) with profile editing, photo upload/remove, email and password changes (current-password verification), preferences (notifications, time zone, language, app version), billing/booking receipts, data export, global sign-out, support contact, and permanent account deletion (password + confirmation).
- Settings server action (`src/lib/actions/settings.ts`) for authenticated account deletion.
- Reusable dialog UI primitive (`src/components/ui/dialog.tsx`).
- Forgot-password reset flow: login reset link, `/update-password` page via existing auth callback.
- E2E guard suite (`e2e/audit-guards.e2e.ts`): per-route overflow/h1/main/images/console asserts plus axe WCAG 2.2 AA on key routes.
- Lazy locale chunks: only `en-US` ships initially; other locales load on first selection.
- Mobile bottom nav uses stable route tabs (Home, Map, Stays, Talk, Profile) for one-tap access to core travel tasks.
- Himalayan altitude safety and acclimatization engine (`src/lib/altitude-safety.ts`) implementing UIAA/WMS clinical guidelines, ascent velocity calculations, and effective oxygen modeling.
- Altitude advisory badge `AltitudeAdvisoryBadge` (`src/components/safety/AltitudeAdvisoryBadge.tsx`) embedded in transit and trek views (`TransportView.tsx`) with direct launcher into the Lake Louise AMS self-assessment test.
- High-altitude Everest Trailhead flight option to Lukla (2,860m) in `src/lib/data/transport.ts`.
- Cryptographic trekking permit engine in `src/lib/permits.ts` with offline HMAC-SHA256 digital signature validation, checkpoint passage logging, and pre-seeded ACAP/TIMS permits.
- Checkpoint verification flow in `src/components/views/ScannerView.tsx` validating scanned permit QR codes completely offline with instant authentic/expired/tampered status and passage logging.
- Digital permit pass modal `PermitQrModal` (`src/components/modals/PermitQrModal.tsx`) and pure SVG QR generator (`src/components/ui/QrCodeSvg.tsx`) for high-contrast offline presentation at trail checkpoints.
- Role-adaptive interface hook `useUserRoles` in `src/hooks/use-user-roles.ts` supporting reactive multi-role evaluation (`admin`, `host`, `guide`, `verifier`, `traveller`) with pending count aggregates.
- Role badge component `RoleBadge` in `src/components/layout/RoleBadge.tsx` with distinct iconographies and semantic color tokens for each platform role.
- Interactive role perspective switcher `RoleSwitcher` in `src/components/layout/RoleSwitcher.tsx` to preview and test the UI across multiple user roles.
- Bilateral bookings interface in `src/app/(app)/profile/bookings/page.tsx` featuring segmented views for "My Trips" (traveler) and "Host Reservations" (lodge host) with pending requests counter, status filtering, and one-click "Accept" / "Decline" booking actions.
- Role-specific management sections in `ProfileMenu` (`src/app/(app)/profile/page.tsx`) for Host Reservations, Guide Center & Credentials, Checkpoint Permit Scanner, and Platform Administration.
- Role indicators in `DesktopSidebar` and `MobileDrawer` navigation footers with Host Reservations navigation shortcuts.
- Migration `20261028094000_auth_rbac_and_bilateral_bookings.sql`: expanded `app_role` enum to support `'admin'`, `'host'`, `'guide'`, and `'verifier'`.
- Bilateral booking ownership: added `host_user_id`, `listing_id`, and `listing_type` to `public.bookings` with two-sided RLS policies for traveler, host, and admin operational visibility.
- Host and merchant booking actions (`listHostBookings`, `respondToBooking`) in `src/lib/actions/bookings.ts` with host-ownership and status transition guards.
- PostgreSQL trigger `sync_user_roles_to_jwt()` to automatically synchronize `user_roles` into `auth.users.raw_app_meta_data.roles` for zero-roundtrip edge claims.
- Mobile filter reset button in header and actionable recovery in `HotelsList` empty state.
- Actionable "Clear search" recovery button in `HomeFeed` empty search state.
- Mobile sticky booking dock in `HotelDetail` for quick access to nightly totals and booking requests without scrolling.
- Direct `Impact` navigation item in desktop sidebar, mobile drawer, and active title resolution in `AppShell`.
- Quick phrase category tabs in `TranslatorView` with horizontal scrolling and pill controls.
- Viewfinder standby visual state in `ScannerView` with clear camera permission and upload actions.
- Collapse/expand indicator buttons for the desktop sidebar in `AppShellNavigation`.
- Locale parity test (`src/locales/locales.test.ts`) failing CI on missing/extra/empty keys across all 25 locales.
- Booking stay validation extracted to `src/lib/booking-validation.ts` with unit tests; SOS logic tests (`src/lib/sos.test.ts`).
- Demo Supabase client warns on queries to unseeded tables instead of silently returning empty results.
- `bun run db:types` script (regenerates `src/integrations/supabase/types.ts`) and `bun run perf` alias for performance budgets.

### Changed

- Replaced Oxc (`oxfmt`/`oxlint`) with Bun built-ins: `bun fmt` for formatting, `bun lint` for linting, `bun check` for typecheck; removed `oxfmt`/`oxlint` deps and Oxc config files, updated scripts/CI/docs.
- Updated dependencies to latest and bumped `packageManager` to `bun@1.5.0`.
- Brand terracotta darkened to `#ac3f2e` and small `text-stone-500` moved to `text-stone-600` so text passes WCAG AA on tinted surfaces.
- Images migrated to `next/image` with responsive sizes; modals dynamic-imported; events section server-rendered (home CLS 0.18 -> 0.04).
- Updated all dependencies to latest: `next` 16.4.6 (clears the build-time security advisory), `i18next` 27.2.10, `react-i18next` 18.0.3, `maplibre-gl` 6.20.0, `tailwindcss` 4.3.5, `@tanstack/react-query` 5.108.4, plus remaining direct and transitive bumps. `bun audit` reports no vulnerabilities.
- Pinned Bun to `1.4.5` in `package.json` and CI.
- Connected Lake Louise AMS diagnostic sheet in `SosPanel.tsx` with global high-altitude advisory dispatchers and `AppShell`.
- Integrated interactive digital permit QR passes into `HomeFeed.tsx` and `ProfileMenu` (`src/app/(app)/profile/page.tsx`).
- Refactored `useGuideNav` in `src/hooks/use-guide-nav.ts` and `SidebarGuidesGroup` in `src/components/layout/SidebarGuidesGroup.tsx` to synchronize with unified `useUserRoles`.
- Updated `AccountClient` in `src/components/views/AccountClient.tsx` to surface assigned system roles and verified permission badges.
- Optimized edge middleware in `src/proxy.ts` with zero-DB-roundtrip fast-path verifying admin access from JWT `app_metadata.roles` with database query fallback.
- Updated Supabase TypeScript definitions in `src/integrations/supabase/types.ts` and in-memory demo mock client (`src/integrations/supabase/client.ts`) with bilateral booking fields and multi-role claims.
- Modernized typography system in `src/styles.css` with balanced system and Devanagari font fallbacks, `-webkit-font-smoothing: antialiased`, `text-rendering: optimizeLegibility`, and calibrated letter-spacing tracking for body (`-0.011em`) and headings (`-0.02em`).
- Applied `tabular-nums` across numeric elements (experience prices, hotel pricing and nightly totals, currency exchange rates, elevation, weather metrics, transit distances, and impact statistics) to prevent number jitter and ensure consistent vertical tabular alignment.
- Refined `PageHeader`, `SectionHeader`, and `Surface` in `page-primitives.tsx` to adopt semantic theme tokens (`text-foreground`, `text-muted-foreground`, `bg-card`, `border-border`) and balanced eyebrow tracking.
- Replaced raw arrow characters (`→`) with styled Lucide `ChevronRight` and `ExternalLink` icons across `GuidesSection`, `TransportView`, `HomeFeed`, and admin verification views.
- Replaced decorative emojis in `HomeFeed` empty search state and `BookingModal` passport stamp with styled Lucide icons (`Search`, `Award`).
- Corrected stale "Leaflet" map tile descriptor and heading semantics in `OfflineSyncModal`.
- Modernized mobile header breadcrumb context (`Paila / <Title>`) and bottom navigation with tactile pill indicators and safe-area padding.
- Modernized `WeatherWidget` with Himalayan trail design, consistent contrast, and stone/alpine palette.
- Modernized `EssentialsSection` with Lucide `ChevronDown`, authentic digital pass design for TIMS and ACAP permits, and currency converter inputs.
- Refined `TransportView` with segmented mode tabs, clear departure tags, route corridor badges, and responsive card styling.
- Polished `ImpactDashboard` metric cards and unlocked achievement stamps with accessible contrast.
- Polished `HotelsList` and `HotelCard` with brand terracotta pricing and responsive filters.
- Replaced browser `alert()` in `HomeFeed` with Sonner `toast.error()`.
- Adjusted floating map and voice controls in `FootprintMap` and `TranslatorView` to prevent overlap with mobile bottom navigation and the SOS FAB.
- Agent guide consolidated into root `AGENTS.md` as the single tracked guide (`.agent/` copy removed; root no longer gitignored).
- CI split into parallel checks/build/e2e jobs (e2e matrixed per browser project) with a shared Bun setup composite action, Bun package caching, conditional Playwright browser installs, per-job timeouts, and PR-only run cancellation.
- Dependency audit: replaced `sonner` with an in-house toast (`src/lib/toast.ts` + `components/ui/sonner.tsx` Toaster, same `toast.success/error` API at all call sites); no other dead dependencies found.
- Replaced `@tanstack/react-query` with an in-house query cache + hooks (`src/lib/query-cache.ts`, `src/hooks/use-query.ts`) powering the map subtree's queries and checkpoint mutations; `QueryClientProvider` removed.
- Hotel catalog moved into the `src/lib/data` barrel (`@/lib/hotels` → `@/lib/data`); thin routes (hotels, talk, transport, scan, impact) converted to server pages carrying their own metadata, removing title-only `layout.tsx` files; hotel detail pages set per-hotel titles.

- Added role view switching for signed-in multi-role users, with a role list and a confirmation dialog that explains what each role view includes before switching.
- Limited role switching to roles assigned to the account (plus Traveller/All access), and made role views role-aware so navigation shows only sections relevant to the selected role.
- Moved Profile to the top-right header (beside Notifications), moved language into Profile/Settings, and replaced the sidebar SOS control with a moveable floating SOS button (bottom-right by default).
- Unified navigation around a shared nav model: desktop sidebar groups are Explore/Tools/Workspace, landscape rail uses a compact quick-access set plus a full navigation sheet, and mobile uses route tabs instead of a drawer toggle.
- Renamed the Hotels nav label to Stays and aligned nav naming for Transport, Scan permits, Host bookings, Guide verification, and Review guide submissions.
- Moved role view controls into the Profile page and desktop sidebar (replacing the floating role switcher).
- Renamed the Profile page heading to Profile and reorganized it into role view, workspace, trip, explore/tools, account, and safety sections.

### Fixed

- Restricted guide-review navigation/actions to admins (verifier role is checkpoint-only) and hid the Scan tool from non-verifier role views.
- Limited Host Reservations tab/loading to host users (not admins who are not hosts) and removed the duplicate profile role switcher in favor of the global role switcher.
- Sidebar footer: removed the duplicate role row and compacted footer controls; role view switching now lives in the Profile page and desktop sidebar.
- Sidebar brand: removed the redundant "Nepal" subtitle under the Paila wordmark.
- Mobile navigation: bottom nav now uses route-only tabs (no Menu drawer toggle), and active state only reflects the current route.
- Desktop sidebar: collapsed brand stacks cleanly, nav groups stay scanable (Explore/Tools/Workspace), and workspace items are grouped consistently.
- Navigation labels and destinations now share one model across bottom nav, sidebar, and landscape rail (including Guide verification and host/admin workspace items).
- Map page: compact location-permission banner, hide redundant "Start exploring" when checkpoints exist, and taller mobile map viewport.
- Hotels: filters collapse by default on mobile with an active-filter indicator.
- Home: alert chip max width clamped to avoid oversized chips.
- `nav.hotels` added to all 24 non-en-US locales (previously missing everywhere, falling back to English).
- Docs: stale Mapbox/Zod references replaced with MapLibre/keyless services and the actual server-boundary validation approach (README, docs/02, 04, 05, 07, 09); CONTRIBUTING env/typecheck references corrected.

- Full-site UX/UI/responsiveness pass (Playwright crawl at 360/768/1024/1440/1920 + axe WCAG 2.2 AA):
  - Contrast: SOS/AMS/check-in banners, sidebar SOS, destructive buttons, scanner eyebrow, hotel review count and impact badge darkened to pass AA.
  - Touch targets raised to 44px across sidebar nav/buttons, sync pill, login fields, guide bookmarks, map checkpoint rows and booking actions; mobile bottom-nav labels wrap and hyphenate instead of truncating.
  - `aria-current` on every nav variant, `aria-pressed` on filter/tab toggles, accordion `aria-expanded`/`aria-controls`, labelled currency converter, SOS note as live region, language menu opens upward in footers and returns focus on Tab.
  - Layout: hotel booking column moves to `lg` (no more 768px squeeze), impact metrics at `lg`, drawer uses `dvh` + safe-area footer, landscape dock offsets cleared, toasts sit above the mobile nav, fluid `text-h2`/`text-h3` tokens and `65ch` description caps.
  - Login "Browse without account" no longer loops back to login (home is public in the proxy guard; server actions still enforce auth).
  - Interests Skip no longer wipes saved interests when editing; scanner sheet only restarts the camera after camera scans; transport no longer claims an issued ticket/QR after a prototype reservation.
  - Sample TIMS/ACAP permits are labelled as prototype samples (home essentials, profile, permit modal).
  - Admin approve/reject now confirm with the guide named; admin email save shows saving/success/error feedback; guides list keeps the catalogue visible with a Retry on load error.
  - Profile save updates the displayed name, age and avatar immediately; bookings tab follows the `?tab=` URL in both directions.
  - Hotel booking dates seed after mount in local time, removing the SSR hydration mismatch; guide-verify loading state now has a heading.
- Per-route document titles (`title.template` in root layout + segment layouts) so each page names itself.
- Performance: MapLibre code-split off `/map` and `/transport` initial bundles (lazy worker setup in `src/lib/maps.ts`), `LOCAL_EVENTS` moved to `src/lib/data/events.ts` so `/preferences` and the map panel stop importing all of `HomeFeed`, one shared cached fetch behind `useUserRoles`, redundant initial auth refresh skipped, unused geolocation path state dropped, event ranking memo no longer invalidated every render.
- E2E: language-menu keyboard test retries past hydration instead of racing it.
- Translator API failure no longer presents source text as the translation; shows error with retry.
- Onboarding account-type now routes to interests; signed-out profile shows sign-in prompt; hotel booking preserves return path through login.
- `/guides` merges verified DB guides with the catalogue (deduped by id and name+place) and wraps names instead of truncating.
- Removed floating SOS button that covered primary CTAs; fixed offline-state hydration mismatch in the shell badge.
- Prevented narrow-viewport clipping and overlap: the translator cards shrink below 320px, the voice bar no longer wraps into a tall overlay, and long guide, transit, map, hotel, and language labels wrap instead of truncating.
- Added `src/app/icon.svg` from the existing brand mark so browsers stop logging a 404 for `/favicon.ico`.
- Labeled the home search field, translator phrase field, and scanner file upload for assistive technology; login validation errors now use `role="alert"`.
- Raised undersized tap targets on `Back to Menu` links and the admin `View ID card` link; named the icon-only admin back link.
- Replaced the two custom permit-card `div`s with native buttons so Enter and Space open the offline QR pass reliably.
- Regenerated `public/maplibre-gl-worker.mjs` from MapLibre GL 6.20.0 so the local worker matches the upgraded runtime.
- Added graceful transient tile error handling to `FootprintMap` (`FootprintMap.tsx`):
  - Handled transient vector tile network hiccups, aborted requests during rapid map zooming/panning, and status 0 network drops via `onError`, eliminating uncaught `AJAXError` terminal traces while preserving automatic MapLibre retry behavior.
- Fixed MapLibre GL background web worker resolution in Next.js Turbopack (`src/lib/maps.ts`, `next.config.ts`):
  - Resolved `[browser] Error: Worker failed to load. Check that the worker URL is correct.` on `/map` by placing `maplibre-gl-worker.mjs` into `public/` and configuring `setWorkerUrl("/maplibre-gl-worker.mjs")`.
  - Added `worker-src 'self' blob:` to the Content Security Policy in `next.config.ts` to authorize local web worker script execution.
- Fixed landscape navigation breakdown across mobile and compact viewports (`AppShellNavigation.tsx`, `AppShell.tsx`, `styles.css`):
  - Resolved dual-sidebar collision on mobile landscape: added `.landscape-hide` to `DesktopSidebar` so the 256px desktop sidebar is suppressed on short landscape screens (height <= 550px) where Tailwind's `md:` breakpoint (width >= 768px) previously caused both `DesktopSidebar` and `LandscapeRail` to render simultaneously and overlap page content.
  - Expanded landscape media query breakpoint in `styles.css` from `max-width: 900px` to `max-width: 1080px`, ensuring modern large landscape phones (iPhone 14/15/16 Pro Max at 932px, Galaxy Ultra at 915px) properly activate landscape mode rather than breaking into desktop layout.
  - Added full navigation parity to `LandscapeRail`: added `Hotels` (`/hotels`), `Impact` (`/impact`), and `Profile` (`/profile`) routes alongside `SidebarGuidesGroup` and the emergency SOS button.
  - Wrapped `LandscapeRail` top brand icon in a home link and added `no-scrollbar` with smooth overflow scrolling for compact landscape devices.
  - Fixed duplicate branding and header alignment in `MobileHeader` during landscape orientation: hid duplicate logo and breadcrumbs when the rail is active, showing the clean page title and compact online status badge on the left, and preserving drawer menu access on the right.
  - Integrated safe-area insets (`env(safe-area-inset-left)`, `env(safe-area-inset-right)`, `env(safe-area-inset-bottom)`) into `LandscapeRail` and content offset for phones with display notches and dynamic islands.
- Resolved mobile layout and fixed-element collisions between the SOS FAB, bottom navigation, and action docks:
  - Elevated `MobileSosFab` above the sticky booking dock on `/hotels/[slug]` to prevent obstructing "Request Booking".
  - Docked the `HotelDetail` mobile booking bar above `MobileBottomNav` with `pb-40` content padding to ensure all information and actions are reachable.
  - Positioned `VoiceBar` on `/talk` above `MobileSosFab` and `MobileBottomNav` with `pb-44` scroll clearance, eliminating speech text and microphone tap overlaps.
  - Added bottom padding `pb-36` to `ImpactDashboard` and `pb-32` to `ScannerView` so cards and camera controls never tuck under the mobile navigation dock.
- Fixed desktop sidebar header overflow and clipped collapse toggle button:
  - Removed duplicate notification bell from the desktop sidebar (already present in the top desktop header).
  - Ensured `PanelLeftClose` toggle button fits comfortably with full visibility and zero border clipping.
- Fixed network status button touch target accessibility:
  - Enlarged `NetworkStatusButton` to `h-10 w-10` (40x40px touch box) meeting WCAG 2.5.5 / 2.5.8 touch target standards on mobile while maintaining the sleek 10px status dot.
- Fixed itinerary label formatting and elevation lookup:
  - Cleaned internal `(Return)` milestone suffix from `Pokhara Lakeside`, fixing the hero heading typography ("Plan the next step around Pokhara Lakeside") and weather widget elevation lookup (`822 m`).
- Fixed mobile horizontal clipping in `TransportView` mode tabs:
  - Replaced rigid `inline-flex` with responsive smooth-scrolling `flex no-scrollbar` container so all travel mode tabs (including "Trek" and "Shared") remain fully legible.
- Added smooth horizontal gradient edge fade to `HomeFeed` local alerts marquee.
- Replaced duplicate "6 stays" count badge in `HotelsList` with an active "Reset filters" action button.
- Fixed Next.js client hydration mismatch on `HomeFeed` (`LocalEventsSection` returning `null` during hydration vs SSR render due to direct `localStorage` read in `useState` and past event timestamps):
  - Deferred `localStorage` event preferences reading to post-hydration mount in `useEffect`.
  - Added `mounted` hydration guard to keep SSR and CSR initial render trees completely aligned.
  - Added `empty:hidden` to the events grid container so empty states don't introduce phantom layout gaps.
  - Updated mock dates in `LOCAL_EVENTS` to late 2026 and 2027 so demo events remain active and upcoming across all categories.
  - Added fallback resilience so expired demo events gracefully remain visible rather than disappearing.
  - Fixed matching hydration risk on `PreferencesPage` (`/preferences`).
- Removed invalid HTML markup (`<button>` inside `<p>`) in `ScannerView` standby state.
- Removed unused imports and variables across views (`FootprintMap`, `HomeFeed`, `AccountClient`, `SidebarGuidesGroup`, `hotels/[slug]`).
- Cleaned up redundant spread fallbacks in `src/lib/event-preferences.ts`.

### Changed

- Updated development workflows and package scripts: formatting uses `bun fmt`, typechecking uses `bun check`, and linting uses `oxlint`.
- Bumped `next` 16.3.2 → 16.3.5 and `sharp` → 0.35.4 (`bun audit` was failing with 2 critical Next.js RCE advisories and 1 high sharp/libheif advisory; now clean).
- API routes (`/api/scan`, `/api/translate`) now verify sessions with `supabase.auth.getUser()` instead of `getSession()`, per Supabase guidance (cookie session data is not re-validated server-side).
- `createSupabaseServerClient()` (auth callback route) and `supabaseAdmin` (admin guide verifications) now build real Supabase clients when env vars are configured instead of always returning the demo mock — production auth-code exchange and signed ID-card URLs would previously have hit the mock.
- Rate limiter buckets are capped (10k entries, expired windows pruned) so spoofed client IPs cannot grow the map unboundedly. Still per-instance in-memory; a multi-instance deployment needs a shared store.
- Moved `@types/pngjs` from dependencies to devDependencies.

- Deduplicated shared logic: hardened `getSafeRedirectPath` (login page + auth callback) now lives in `src/lib/redirect.ts`; API routes reuse `createAuthenticatedSupabaseClient()` instead of hand-rolled cookie clients; Mapbox fetchers share one URL builder.

### Removed

- Unreachable `.dark` palette and `dark:` variants (app is light-only explicit), `MobileSosFab`, unused `useGuideNav` hook, dead exports/CSS classes, and language `flag` fields.
- Map demo menu gated to development builds; dead disabled Message button on guide profiles.
- Removed the unused ESLint stack (`eslint`, `@eslint/js`, `eslint-plugin-react-hooks`, `eslint-plugin-react-refresh`, `globals`, `eslint.config.js`); `bun run lint` already uses Oxlint.
- Removed `prettier`, `eslint-config-prettier`, `eslint-plugin-prettier`, `.prettierrc`, and `.prettierignore` in favor of native `bun fmt`.
- Dead modules with no importers: `src/lib/error-capture.ts` and `src/lib/error-page.ts` (leftovers from a pre-Next h3 scaffold), `src/lib/config.server.ts` (empty placeholder).

### Fixed

- `format:check` no longer fails on `.agent/AGENTS.md` and `docs/CHANGELOG.md` (now prettier-formatted).

### Changed

- Updated all dependencies to latest: `@supabase/ssr` 0.12.5, `@supabase/supabase-js` 2.112.4, `lucide-react` 1.34.0, plus transitive bumps (browserslist data, eslint tooling, babel 7.x). `bun outdated` and `bun audit` clean.
- `.agent/AGENTS.md`: added mandatory Security section (secrets, auth/RLS, CSP, input validation, `bun audit` on dep changes, demo-mode guards).

### Fixed

- `bun audit` clean: bumped transitive `brace-expansion` 5.0.7 → 5.0.9 (2 high DoS advisories, via eslint/minimatch).

### Changed

- Moved AI agent guide to `.agent/AGENTS.md` (tracked in git); root `AGENTS.md`/`CLAUDE.md` stubs stay gitignored.
- Moved `CHANGELOG.md` and `CONTRIBUTING.md` into `docs/`; AI agents must read and update docs with every change (rule in `.agent/AGENTS.md`).
- CI hardened: bun pinned via `packageManager`, concurrency group, `format:check` step, chromium-only Playwright install, failure artifact upload.

## 2026-08-24

### Changed

- Migrated fully to **Bun** as the package manager (`bun.lock`, `packageManager: bun@1.4.0`, CI via `oven-sh/setup-bun`). npm removed.
- Restructured `src/lib`: server actions live in `src/lib/actions/`, static data split from one 677-line file into `src/lib/data/` modules behind a barrel.
- Renamed `src/components/ui/page.tsx` → `page-primitives.tsx`.

### Removed

- Auxiliary markdown docs (`AGENTS.md`, `CLAUDE.md`, `UI_UX_DESIGN_SYSTEM.md`, `audit/`); only `README.md` remains. `AGENTS.md`/`CLAUDE.md` gitignored (regenerated by `next dev`).
- Dead `SOSModal`, `CurrencyModal`, `PermitModal` components from `HomeFeed`.

## 2026-08-23

### Added

- Session guard for `(app)` routes in `src/proxy.ts`.
- Notifications bell in mobile header with unread-count badge (head-only count query).
- Floating SOS button on mobile (replaces header entry).

### Changed

- Mobile drawer moved from left to right.
- Online sync indicator replaced with a simple dot.
- CSP: `'unsafe-eval'` only in development; Mapbox domains replace Google Maps.
- Booking success page shows an empty state instead of an infinite spinner when the booking is missing.
- Recommendation cards: flattened nested interactive elements for valid a11y.
- Added `notifications` key to all 25 locale files.

## 2026-08-22

### Added

- Responsiveness pass across all routes; verified with Playwright (desktop + mobile Pixel 5), 38 e2e smoke tests green.
