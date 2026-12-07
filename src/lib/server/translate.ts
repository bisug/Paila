import { fetchWithTimeout } from "@/lib/server/guardrails";
import { createTtlCache } from "@/lib/server/cache";

// Free, key-less machine translation (no AI provider):
// 1. Google Translate endpoint (gtx) — fast and the most reliable free option.
// 2. MyMemory translation memory — official free API, rate-limited when anonymous.
// Results are cached server-side: translations are stable and upstream
// endpoints rate-limit, so repeat requests should not re-hit them.
const translationCache = createTtlCache<string>({
  maxEntries: 2000,
  ttlMs: 24 * 60 * 60 * 1000,
});

export async function translateText(
  sourceLang: string,
  targetLang: string,
  text: string,
): Promise<string | null> {
  const trimmed = text.trim();
  if (!trimmed) return "";

  const cacheKey = `${sourceLang}|${targetLang}|${trimmed}`;
  const cached = translationCache.get(cacheKey);
  if (cached !== undefined) return cached;

  const translated =
    (await translateViaGoogleGtx(sourceLang, targetLang, trimmed)) ??
    (await translateViaMyMemory(sourceLang, targetLang, trimmed));

  if (translated) translationCache.set(cacheKey, translated);
  return translated;
}

async function translateViaGoogleGtx(
  sourceLang: string,
  targetLang: string,
  text: string,
): Promise<string | null> {
  const url =
    "https://translate.googleapis.com/translate_a/single" +
    `?client=gtx&sl=${encodeURIComponent(sourceLang)}&tl=${encodeURIComponent(targetLang)}&dt=t&q=${encodeURIComponent(text)}`;

  try {
    const res = await fetchWithTimeout(
      url,
      {
        method: "GET",
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36",
        },
      },
      5000,
    );
    if (!res.ok) return null;
    return extractTranslation(await res.json()) || null;
  } catch {
    return null;
  }
}

async function translateViaMyMemory(
  sourceLang: string,
  targetLang: string,
  text: string,
): Promise<string | null> {
  const pair = `${sourceLang}|${targetLang}`;
  const myMemoryUrl = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${encodeURIComponent(pair)}`;
  try {
    const res = await fetchWithTimeout(myMemoryUrl, { method: "GET" }, 4000);
    if (!res.ok) return null;
    const data = (await res.json()) as {
      responseData?: { translatedText?: string };
    };
    const translated = data?.responseData?.translatedText;
    if (
      translated &&
      !translated.startsWith("MYMEMORY WARNING:") &&
      translated.trim() !== text
    ) {
      return translated;
    }
    return null;
  } catch {
    return null;
  }
}

/** Pull the joined translated sentence out of the gtx response shape. */
function extractTranslation(data: unknown): string {
  const segments = (data as Array<unknown> | null)?.[0];
  if (!Array.isArray(segments)) return "";

  return segments
    .map((segment) => (Array.isArray(segment) ? ((segment[0] as string) ?? "") : ""))
    .join("");
}
