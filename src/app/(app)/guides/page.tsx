"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  Compass,
  MapPin,
  BadgeCheck,
  Loader2,
  Bookmark,
  BookmarkCheck,
  ChevronRight,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { guides as mockGuides } from "@/lib/data/guides";
import { useGuideBookmarks } from "@/hooks/use-guide-bookmarks";
import { PageFrame, PageHeader, Surface } from "@/components/ui/page-primitives";

type GuideRow = {
  id: string;
  full_name: string;
  place: string;
};

function BookmarkButton({
  active,
  onClick,
  label,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
}) {
  const [pulse, setPulse] = useState(false);
  const Icon = active ? BookmarkCheck : Bookmark;
  const handleClick = () => {
    setPulse(true);
    window.setTimeout(() => setPulse(false), 240);
    onClick();
  };
  return (
    <button
      type="button"
      onClick={handleClick}
      aria-pressed={active}
      aria-label={
        active
          ? `Saved. Remove ${label} from your saved guides`
          : `Not saved. Save ${label} to your saved guides`
      }
      title={active ? "Remove from saved" : "Save for later"}
      className={`h-10 w-10 rounded-full flex items-center justify-center transition-all shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta focus-visible:ring-offset-2 relative after:absolute after:-inset-1 after:content-[''] ${
        active
          ? "bg-terracotta/10 text-terracotta hover:bg-terracotta/20"
          : "bg-stone-100 text-stone-600 hover:bg-stone-200 hover:text-stone-600"
      } ${pulse ? "scale-125" : "scale-100"}`}
    >
      <Icon size={16} strokeWidth={active ? 2.5 : 2} />
    </button>
  );
}

export default function GuidesIndex() {
  const [guides, setGuides] = useState<GuideRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showSavedOnly, setShowSavedOnly] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const { isBookmarked, toggleBookmark, count } = useGuideBookmarks();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data, error } = await supabase
        .from("guide_verifications")
        .select("id,full_name,place,status")
        .eq("status", "approved")
        .order("updated_at", { ascending: false });
      if (cancelled) return;
      if (error) setError(error.message);
      else setGuides((data ?? []) as GuideRow[]);
    })();
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const visibleMock = useMemo(() => {
    const base = mockGuides.slice(0, 6);
    return showSavedOnly ? base.filter((g) => isBookmarked(g.id)) : base;
  }, [showSavedOnly, isBookmarked]);

  const visibleVerified = useMemo(() => {
    if (!guides) return [];
    return showSavedOnly ? guides.filter((g) => isBookmarked(g.id)) : guides;
  }, [guides, showSavedOnly, isBookmarked]);

  const verifiedIds = useMemo(() => new Set((guides ?? []).map((g) => g.id)), [guides]);
  const verifiedKeys = useMemo(
    () =>
      new Set(
        (guides ?? []).map(
          (g) => `${g.full_name.trim().toLowerCase()}|${g.place.trim().toLowerCase()}`,
        ),
      ),
    [guides],
  );
  const visibleMockMerged = useMemo(
    () =>
      visibleMock.filter(
        (g) =>
          !verifiedIds.has(g.id) &&
          !verifiedKeys.has(`${g.name.trim().toLowerCase()}|${g.place.trim().toLowerCase()}`),
      ),
    [visibleMock, verifiedIds, verifiedKeys],
  );
  const emptyOnSavedFilter =
    showSavedOnly &&
    guides !== null &&
    visibleVerified.length === 0 &&
    visibleMockMerged.length === 0;

  return (
    <PageFrame className="md:px-6">
      <PageHeader
        title="Verified Guides"
        description="Licensed local guides ready to take you off the beaten path."
        icon={<Compass size={18} />}
        action={
          count > 0 ? (
            <span
              className="inline-flex items-center gap-1 rounded-full bg-terracotta/10 text-terracotta px-2.5 py-1 text-xs font-bold"
              aria-label={`${count} saved guide${count === 1 ? "" : "s"}`}
            >
              <BookmarkCheck size={12} />
              {count} saved
            </span>
          ) : null
        }
      />

      <div role="status" aria-live="polite" className="sr-only">
        {count === 0 ? "No guides saved" : `${count} guide${count === 1 ? "" : "s"} saved`}
      </div>

      <Surface tone="brand" className="mb-5 flex items-start gap-3">
        <BadgeCheck size={18} className="text-terracotta shrink-0 mt-0.5" />
        <div className="text-sm">
          <p className="font-semibold text-stone-900">Are you a licensed guide?</p>
          <p className="text-stone-600 mb-2">Submit your guide ID to appear here.</p>
          <Link
            href="/guide/verify"
            className="inline-flex items-center gap-1 min-h-[44px] text-xs font-bold text-terracotta hover:underline"
          >
            <span>Get verified</span>
            <ChevronRight size={13} />
          </Link>
        </div>
      </Surface>

      <div className="mb-4 inline-flex rounded-xl border border-stone-200 bg-white p-1 text-xs font-semibold">
        <button
          type="button"
          onClick={() => setShowSavedOnly(false)}
          aria-pressed={!showSavedOnly}
          className={`px-4 py-2.5 min-h-[44px] rounded-lg transition-colors ${
            !showSavedOnly ? "bg-stone-900 text-white" : "text-stone-600 hover:text-stone-900"
          }`}
        >
          All
        </button>
        <button
          type="button"
          onClick={() => setShowSavedOnly(true)}
          aria-pressed={showSavedOnly}
          className={`px-3 py-2.5 min-h-[44px] rounded-lg transition-colors inline-flex items-center gap-1.5 ${
            showSavedOnly ? "bg-stone-900 text-white" : "text-stone-600 hover:text-stone-900"
          }`}
        >
          <BookmarkCheck size={12} />
          Saved
          <span
            className={`px-1.5 py-0.5 rounded-md text-xs ${
              showSavedOnly ? "bg-white/20" : "bg-stone-100 text-stone-600"
            }`}
          >
            {count}
          </span>
        </button>
      </div>

      {guides === null && !error && (
        <div className="flex items-center justify-center py-12 text-stone-600">
          <Loader2 size={20} className="animate-spin" />
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <p>Couldn't load verified guides: {error}</p>
          <p className="mt-1 text-xs">Showing the local guide catalogue below.</p>
          <button
            type="button"
            onClick={() => {
              setError(null);
              setGuides(null);
              setReloadKey((k) => k + 1);
            }}
            className="mt-3 inline-flex min-h-11 items-center rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700"
          >
            Retry
          </button>
        </div>
      )}

      {emptyOnSavedFilter && (
        <div className="rounded-2xl border border-dashed border-stone-200 bg-stone-50 p-6 text-center">
          <Bookmark size={20} className="mx-auto text-stone-600 mb-2" />
          <p className="text-sm font-semibold text-stone-700">No saved guides yet</p>
          <p className="text-xs text-stone-600 mt-1">
            Tap the bookmark on any guide to save it for later.
          </p>
        </div>
      )}

      {(guides !== null || error !== null) && visibleMockMerged.length > 0 && (
        <ul className="space-y-3">
          {visibleMockMerged.map((g) => {
            const saved = isBookmarked(g.id);
            return (
              <li
                key={g.id}
                className="rounded-2xl border border-stone-200 bg-white p-4 flex items-center gap-3 hover:border-terracotta/40 hover:shadow-card-md transition-all"
              >
                <Link
                  href={`/guides/${g.id}`}
                  className="flex items-center gap-3 min-w-0 flex-1 group"
                  aria-label={`View ${g.name}'s profile`}
                >
                  <img
                    src={g.image}
                    alt={g.name}
                    loading="lazy"
                    className="h-11 w-11 rounded-full object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold leading-snug text-stone-900 group-hover:text-terracotta transition-colors">
                      {g.name}
                    </p>
                    <p className="text-xs text-stone-600 flex items-center gap-1">
                      <MapPin size={11} aria-hidden="true" />
                      {g.place}
                    </p>
                    <p className="text-xs text-stone-600 truncate mt-0.5">{g.specialty}</p>
                  </div>
                </Link>
                <div className="flex flex-col items-end gap-1 shrink-0">
                  {g.verified && (
                    <span className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider px-2 py-1 rounded-full bg-pine-tint text-pine border border-pine/20">
                      <BadgeCheck size={10} />
                      Verified
                    </span>
                  )}
                  <span
                    className={`inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider px-2 py-1 rounded-full border ${
                      g.available
                        ? "bg-pine-tint text-pine border-pine/20"
                        : "bg-stone-100 text-stone-600 border-stone-200"
                    }`}
                    title={g.available ? "Available now" : "Currently unavailable"}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        g.available ? "bg-pine animate-pulse" : "bg-stone-400"
                      }`}
                    />
                    {g.available ? "Available" : "Busy"}
                  </span>
                </div>
                <BookmarkButton
                  active={saved}
                  onClick={() => toggleBookmark(g.id)}
                  label={g.name}
                />
              </li>
            );
          })}
        </ul>
      )}

      {guides !== null && guides.length > 0 && visibleVerified.length > 0 && (
        <ul className="space-y-3 mt-3">
          {visibleVerified.map((g) => {
            const saved = isBookmarked(g.id);
            return (
              <li
                key={g.id}
                className="rounded-2xl border border-stone-200 bg-white p-4 flex items-center gap-3 hover:border-terracotta/40 hover:shadow-card-md transition-all"
              >
                <Link
                  href={`/guides/${g.id}`}
                  className="flex items-center gap-3 min-w-0 flex-1 group"
                  aria-label={`View ${g.full_name}'s profile`}
                >
                  <div className="h-11 w-11 rounded-full bg-gradient-to-br from-terracotta to-amber-500 text-white font-bold flex items-center justify-center">
                    {g.full_name?.[0]?.toUpperCase() ?? "G"}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold leading-snug text-stone-900 group-hover:text-terracotta transition-colors">
                      {g.full_name}
                    </p>
                    <p className="text-xs text-stone-600 flex items-center gap-1">
                      <MapPin size={11} aria-hidden="true" />
                      {g.place}
                    </p>
                  </div>
                </Link>
                <span className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider px-2 py-1 rounded-full bg-pine-tint text-pine border border-pine/20">
                  <BadgeCheck size={10} />
                  Verified
                </span>
                <BookmarkButton
                  active={saved}
                  onClick={() => toggleBookmark(g.id)}
                  label={g.full_name}
                />
              </li>
            );
          })}
        </ul>
      )}
    </PageFrame>
  );
}
