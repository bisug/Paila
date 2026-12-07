"use server";

import { createTtlCache } from "@/lib/server/cache";
import { getClimateSummary, getElevationMeters, getWikipediaIntro } from "@/lib/server/osm";
import { assertLatLng, enforceMapRateLimit, sanitizePlaceName } from "@/lib/server/maps-guardrails";

type PlaceContext = {
  elevationMeters: number | null;
  topography: string;
  climate: string;
  culture: string;
  languages: string[];
  food: string[];
  funFact: string;
};

// Free-source place context (no AI): Wikipedia intro + Open-Meteo elevation
// and climate normals, fetched in parallel and cached 24h server-side —
// the same facts would cost an AI call per user/place before.
const contextCache = createTtlCache<PlaceContext>({
  maxEntries: 500,
  ttlMs: 24 * 60 * 60 * 1000,
});

function splitSentences(text: string): string[] {
  return text
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

// Strip parentheticals like "(Nepali: घान्द्रुक pronounced [ɡʱandɾuk])"
// that Wikipedia intros lead with.
function stripParentheticals(sentence: string): string {
  return sentence
    .replace(/\s*\([^)]*\)/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

const CULTURE_RE =
  /cultur|tradition|people|ethnic|festival|heritage|historic|community|settlement|village life/i;
const FUNFACT_RE = /known for|famous|renowned|best known|popular/i;

export async function getPlaceContext({
  data,
}: {
  data: { lat: number; lng: number; name: string };
}): Promise<{ context: PlaceContext | null; error: string | null }> {
  await enforceMapRateLimit("maps:place-context", 20, 60_000);

  const coords = assertLatLng(data);
  const name = sanitizePlaceName(data.name);

  const cacheKey = `${coords.lat.toFixed(2)},${coords.lng.toFixed(2)}|${name.toLowerCase()}`;
  const cached = contextCache.get(cacheKey);
  if (cached) return { context: cached, error: null };

  const [elevationMeters, wiki, climate] = await Promise.all([
    getElevationMeters(coords.lat, coords.lng),
    getWikipediaIntro(name).catch(() => null),
    getClimateSummary(coords.lat, coords.lng).catch(() => null),
  ]);

  const sentences = wiki ? splitSentences(wiki) : [];
  const lead = sentences.slice(0, 2).map(stripParentheticals).join(" ");
  const topography =
    lead ||
    (elevationMeters !== null
      ? `${name} sits at ${elevationMeters} m.`
      : "No detailed description available for this place yet.");

  const cultureSentences = sentences
    .slice(2)
    .filter((s) => CULTURE_RE.test(s))
    .slice(0, 2);
  const culture =
    (cultureSentences.length ? cultureSentences.join(" ") : sentences[2]) ??
    "Local history and customs for this place are still being documented.";

  const funFact =
    sentences.find((s, i) => i >= 2 && FUNFACT_RE.test(s) && !cultureSentences.includes(s)) ?? "";

  const context: PlaceContext = {
    elevationMeters,
    topography,
    climate: climate ?? "Climate averages unavailable for this spot right now.",
    culture,
    languages: [],
    food: [],
    funFact,
  };

  // Only cache substantive results; a transient upstream outage must not
  // pin an empty context for 24h.
  if (wiki || climate) contextCache.set(cacheKey, context);

  return { context, error: null };
}
