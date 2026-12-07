import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  CalendarDays,
  ChevronRight,
  Clock,
  MapPin,
  Navigation,
  Ticket,
  Undo2,
  Users,
  X,
} from "lucide-react";
import { calculateDistance } from "@/lib/location";
import { useUserInterests } from "@/hooks/use-interests";
import { EVENT_CATEGORY_COLOR, LOCAL_EVENTS, type EventCategory } from "@/lib/data/events";
import {
  clearEventPrefs,
  dismissEvent,
  explainRecommendation,
  hasAnySignal,
  isDismissed,
  loadEventPrefs,
  rankEvents,
  recordEventInteraction,
  topCategories,
  undoDismissEvent,
  type EventPrefs,
} from "@/lib/event-preferences";

const MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function formatEventDate(iso: string) {
  // Use UTC-based formatting so SSR and client output match (avoids hydration mismatch from locale).
  const d = new Date(iso);
  const date = `${MONTHS_SHORT[d.getUTCMonth()]} ${d.getUTCDate()}`;
  const h24 = d.getUTCHours();
  const minutes = d.getUTCMinutes().toString().padStart(2, "0");
  const ampm = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  const time = `${h12}:${minutes} ${ampm}`;
  return { date, time, full: d };
}

export function LocalEventsSection({
  currentLocation,
}: {
  currentLocation: { lat: number; lng: number };
}) {
  const [mounted, setMounted] = useState(false);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [activeCategory, setActiveCategory] = useState<EventCategory | "All">("All");
  const { interests } = useUserInterests();
  const [prefs, setPrefs] = useState<EventPrefs>({ counts: {}, lastUpdated: 0 });
  const [lastDismissed, setLastDismissed] = useState<{
    id: number;
    category: EventCategory;
    title: string;
  } | null>(null);

  // Initialize preferences after mount to keep SSR and CSR initial render identical (prevents hydration mismatch)
  useEffect(() => {
    setMounted(true);
    setPrefs(loadEventPrefs());
  }, []);

  // Re-sync prefs when tab regains focus (so cross-tab interactions reflect)
  useEffect(() => {
    if (!mounted) return;
    const sync = () => setPrefs(loadEventPrefs());
    window.addEventListener("focus", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      window.removeEventListener("focus", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [mounted]);

  const upcoming = useMemo(() => {
    const now = Date.now();
    const list = LOCAL_EVENTS.map((e) => ({
      ...e,
      distanceKm: calculateDistance(currentLocation, { lat: e.lat, lng: e.lng }),
      startsAt: new Date(e.date).getTime(),
    }))
      .filter(
        (e) => (e.endDate ? new Date(e.endDate).getTime() : e.startsAt + 6 * 3600 * 1000) >= now,
      )
      .filter((e) => !isDismissed(prefs, e.id));

    // Resilience: if all static events are in the past, fallback to all non-dismissed events so showcase remains active
    if (list.length === 0) {
      return LOCAL_EVENTS.map((e) => ({
        ...e,
        distanceKm: calculateDistance(currentLocation, { lat: e.lat, lng: e.lng }),
        startsAt: new Date(e.date).getTime(),
      })).filter((e) => !isDismissed(prefs, e.id));
    }

    return list;
  }, [currentLocation.lat, currentLocation.lng, prefs, mounted]);

  const availableCategories = useMemo(() => {
    const set = new Set<EventCategory>();
    upcoming.forEach((e) => set.add(e.category));
    return Array.from(set);
  }, [upcoming]);

  // Reorder chips: surface the user's top categories first.
  const orderedChips = useMemo(() => {
    const top = topCategories(prefs, interests, availableCategories, 3);
    const rest = availableCategories.filter((c) => !top.includes(c));
    return [...top, ...rest];
  }, [prefs, interests, availableCategories]);

  const personalized = useMemo(
    () => rankEvents(upcoming, prefs, interests, Date.now()),
    [upcoming, prefs, interests],
  );

  // Top-3 recommended for the strip (uses the same ranking).
  const recommended = useMemo(() => personalized.slice(0, 3), [personalized]);

  const enriched = useMemo(() => {
    if (activeCategory === "All") return personalized;
    return upcoming
      .filter((e) => e.category === activeCategory)
      .sort((a, b) => a.startsAt - b.startsAt);
  }, [activeCategory, personalized, upcoming]);

  const showRecommended =
    activeCategory === "All" && recommended.length > 0 && hasAnySignal(prefs, interests);
  const hasBehaviorSignal = Object.values(prefs.counts).some((n) => n > 0);

  const trackInteraction = (category: EventCategory, weight: number) => {
    const next = recordEventInteraction(category, weight);
    setPrefs(next);
  };

  const handleDismiss = (ev: { id: number; category: EventCategory; title: string }) => {
    const next = dismissEvent(ev.id, ev.category);
    setPrefs(next);
    setLastDismissed({ id: ev.id, category: ev.category, title: ev.title });
    setExpandedId((cur) => (cur === ev.id ? null : cur));
  };

  const handleUndoDismiss = () => {
    if (!lastDismissed) return;
    const next = undoDismissEvent(lastDismissed.id, lastDismissed.category);
    setPrefs(next);
    setLastDismissed(null);
  };

  if (upcoming.length === 0) return null;

  return (
    <div className="mt-6 mb-2">
      <div className="flex items-center justify-between mb-1">
        <div className="flex items-center gap-2">
          <CalendarDays size={14} className="text-terracotta" />
          <h2 className="text-sm font-bold text-stone-900">Local Festivals & Events Near You</h2>
        </div>
        <span className="text-xs font-semibold text-stone-600">{enriched.length} upcoming</span>
      </div>
      <p className="text-xs text-stone-600 mb-3">
        Jatras, pujas, markets, workshops and community nights happening around you.
      </p>

      {showRecommended && (
        <div className="mb-3 rounded-2xl border border-terracotta/20 bg-terracotta/5 p-3">
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs font-bold uppercase tracking-widest text-terracotta">
              Recommended for you
            </p>
            <p className="text-xs text-stone-600">
              {hasBehaviorSignal ? "Based on what you've tapped" : "Based on your interests"}
            </p>
          </div>
          <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-1 px-1">
            {recommended.map((ev) => {
              const f = formatEventDate(ev.date);
              const why = explainRecommendation(
                { category: ev.category, startsAt: ev.startsAt },
                prefs,
                interests,
              );
              const openCard = () => {
                setActiveCategory("All");
                setExpandedId(ev.id);
                trackInteraction(ev.category, 1);
                requestAnimationFrame(() => {
                  const el = document.getElementById(`event-${ev.id}`);
                  el?.scrollIntoView({
                    behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
                      ? "auto"
                      : "smooth",
                    block: "center",
                  });
                });
              };
              return (
                <div
                  key={`rec-${ev.id}`}
                  className="relative shrink-0 w-[180px] text-left bg-white rounded-xl border border-stone-100 shadow-card overflow-hidden"
                >
                  <button
                    type="button"
                    aria-label={`Not interested in ${ev.title}`}
                    title="Not interested"
                    onClick={() => {
                      handleDismiss({ id: ev.id, category: ev.category, title: ev.title });
                    }}
                    className="absolute top-1 right-1 z-10 grid place-items-center w-10 h-10 rounded-full bg-white/90 text-stone-600 border border-stone-200 shadow-sm hover:bg-white hover:text-stone-900 after:absolute after:-inset-0.5 after:content-['']"
                  >
                    <X size={12} strokeWidth={2.5} />
                  </button>
                  <button
                    type="button"
                    onClick={openCard}
                    aria-label={`View ${ev.title}`}
                    className="block w-full text-left active:scale-[0.98] transition-transform cursor-pointer"
                  >
                    <div className="relative h-16">
                      <Image
                        src={ev.image}
                        alt=""
                        fill
                        sizes="160px"
                        loading="lazy"
                        className="object-cover"
                      />
                      <span
                        className={`absolute top-1 left-1 inline-block rounded-full border px-1.5 py-0 text-xs font-bold ${EVENT_CATEGORY_COLOR[ev.category]}`}
                      >
                        {ev.category}
                      </span>
                    </div>
                    <div className="p-2 pb-1">
                      <p className="text-xs font-bold text-stone-900 leading-tight line-clamp-2">
                        {ev.title}
                      </p>
                      <p className="mt-1 text-xs text-stone-600">
                        {f.date} ·{" "}
                        {ev.distanceKm < 1
                          ? `${Math.round(ev.distanceKm * 1000)} m`
                          : `${ev.distanceKm.toFixed(1)} km`}
                      </p>
                      {why && <p className="mt-1 text-xs font-semibold text-terracotta">{why}</p>}
                    </div>
                  </button>
                  <div className="px-2 pb-2">
                    <button
                      type="button"
                      onClick={() => {
                        handleDismiss({ id: ev.id, category: ev.category, title: ev.title });
                      }}
                      className="inline-flex min-h-11 items-center text-xs font-semibold text-stone-600 hover:text-terracotta hover:underline"
                    >
                      Not interested
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
          {lastDismissed && (
            <div
              role="status"
              className="mt-2 flex items-center justify-between rounded-lg border border-stone-200 bg-white px-2.5 py-1.5"
            >
              <p className="text-xs text-stone-600 truncate pr-2">
                Hidden “{lastDismissed.title}”. We’ll show fewer {lastDismissed.category} events.
              </p>
              <button
                type="button"
                onClick={handleUndoDismiss}
                className="shrink-0 inline-flex min-h-9 items-center gap-1 text-xs font-bold text-terracotta hover:underline"
              >
                <Undo2 size={11} strokeWidth={2.5} /> Undo
              </button>
            </div>
          )}

          <div className="mt-2 flex items-center justify-between gap-3">
            {hasBehaviorSignal ? (
              <button
                type="button"
                onClick={() => {
                  clearEventPrefs();
                  setPrefs({ counts: {}, lastUpdated: Date.now() });
                }}
                className="text-xs font-semibold text-stone-600 hover:text-stone-600 hover:underline"
              >
                Reset preferences
              </button>
            ) : (
              <span />
            )}
            <Link
              href="/preferences"
              className="inline-flex min-h-11 items-center gap-1 px-2 -mr-2 text-xs font-bold text-terracotta hover:underline"
            >
              <span>Manage hidden events</span>
              <ChevronRight size={13} />
            </Link>
          </div>
        </div>
      )}

      <div className="flex gap-1.5 overflow-x-auto no-scrollbar -mx-4 px-4 md:mx-0 md:px-0 pb-3">
        {(["All", ...orderedChips] as const).map((cat) => {
          const active = activeCategory === cat;
          const isTopPick =
            cat !== "All" &&
            orderedChips.slice(0, 3).includes(cat) &&
            hasAnySignal(prefs, interests);
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setActiveCategory(cat as EventCategory | "All")}
              className={`shrink-0 rounded-full border px-3 py-2 min-h-[44px] text-xs font-bold transition-colors ${
                active
                  ? "bg-stone-900 text-white border-stone-900"
                  : isTopPick
                    ? "bg-terracotta/10 text-terracotta border-terracotta/30 hover:border-terracotta/50"
                    : "bg-white text-stone-600 border-stone-200 hover:border-stone-300"
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {enriched.length === 0 && (
        <p className="text-xs text-stone-600 italic py-4 text-center">
          No upcoming {activeCategory.toLowerCase()} events nearby right now.
        </p>
      )}

      <div className="flex gap-3 overflow-x-auto no-scrollbar pb-3 -mx-4 px-4 md:mx-0 md:px-0 md:grid md:grid-cols-2 md:overflow-visible snap-x">
        {enriched.map((ev) => {
          const f = formatEventDate(ev.date);
          const open = expandedId === ev.id;
          const why =
            activeCategory === "All"
              ? explainRecommendation(
                  { category: ev.category, startsAt: ev.startsAt },
                  prefs,
                  interests,
                )
              : null;
          return (
            <article
              key={ev.id}
              id={`event-${ev.id}`}
              className="snap-start min-w-[280px] md:min-w-0 w-[280px] md:w-full bg-white rounded-2xl border border-stone-100 shadow-card overflow-hidden shrink-0"
            >
              <div className="relative h-32">
                <Image
                  src={ev.image}
                  alt={ev.title}
                  fill
                  sizes="280px"
                  loading="lazy"
                  className="object-cover"
                />
                <div className="absolute inset-0 bg-linear-to-t from-stone-900/70 via-transparent to-transparent" />
                <span
                  className={`absolute top-2 left-2 inline-block rounded-full border px-2 py-0.5 text-xs font-bold ${EVENT_CATEGORY_COLOR[ev.category]}`}
                >
                  {ev.category}
                </span>
                <div className="absolute top-2 right-2 bg-white/95 backdrop-blur rounded-lg px-2 py-1 text-center shadow-sm">
                  <p className="text-xs font-bold uppercase text-terracotta leading-none">
                    {f.full.toLocaleString(undefined, { month: "short" })}
                  </p>
                  <p className="text-sm font-bold text-stone-900 leading-tight">
                    {f.full.getDate()}
                  </p>
                </div>
                <div className="absolute bottom-2 right-2 bg-stone-900/70 text-white text-xs font-bold px-2 py-0.5 rounded-full backdrop-blur">
                  {ev.distanceKm < 1
                    ? `${Math.round(ev.distanceKm * 1000)} m`
                    : `${ev.distanceKm.toFixed(1)} km`}
                </div>
              </div>

              <div className="p-3">
                <h3 className="text-sm font-bold text-stone-900 leading-snug line-clamp-2">
                  {ev.title}
                </h3>
                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stone-600">
                  <span className="inline-flex items-center gap-1">
                    <Clock size={10} />
                    {f.date} · {f.time}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin size={10} aria-hidden="true" />
                    {ev.place}
                  </span>
                </div>
                {why && <p className="mt-1 text-xs font-semibold text-terracotta">{why}</p>}

                {open && (
                  <div className="mt-3 space-y-2 border-t border-stone-100 pt-3">
                    <p className="max-w-[65ch] text-sm text-stone-600 leading-relaxed">
                      {ev.description}
                    </p>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="flex items-center gap-1.5 text-stone-600">
                        <Ticket size={12} className="text-terracotta" />
                        <span className="font-semibold">{ev.price}</span>
                      </div>
                      <div className="flex items-center gap-1.5 text-stone-600 truncate">
                        <Users size={12} className="text-pine" />
                        <span className="font-semibold truncate">{ev.organizer}</span>
                      </div>
                    </div>
                    <a
                      href={`https://www.google.com/maps/dir/?api=1&destination=${ev.lat},${ev.lng}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => trackInteraction(ev.category, 3)}
                      className="mt-1 flex items-center justify-center gap-1.5 rounded-xl bg-terracotta text-white py-2 text-xs font-bold hover:bg-terracotta/90 active:scale-[0.98] transition-transform"
                    >
                      <Navigation size={12} /> Get Directions
                    </a>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => {
                    const nextOpen = !open;
                    setExpandedId(nextOpen ? ev.id : null);
                    if (nextOpen) trackInteraction(ev.category, 1);
                  }}
                  className="mt-2 w-full py-2.5 min-h-[44px] text-xs font-bold text-terracotta hover:underline text-center"
                >
                  {open ? "Show less" : "View details"}
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}

// ── Feed Cards ──────────────────────────────────────────────────────────────
