import { checkRateLimit, getClientKey } from "@/lib/server/guardrails";
import { translateText } from "@/lib/server/translate";
import { TRANSLATOR_LANGUAGES, type TranslatorLangKey } from "@/lib/translator";
import { createAuthenticatedSupabaseClient } from "@/integrations/supabase/auth-middleware";

type TranslatePayload = {
  sourceText: string;
  sourceLang: string;
  targetLang: string;
};

function parsePayload(json: unknown): TranslatePayload {
  if (!json || typeof json !== "object") {
    throw new Error("Invalid payload");
  }
  const { sourceText, sourceLang, targetLang } = json as Record<string, unknown>;
  if (
    typeof sourceText !== "string" ||
    sourceText.length === 0 ||
    sourceText.length > 2000 ||
    typeof sourceLang !== "string" ||
    sourceLang.length === 0 ||
    sourceLang.length > 10 ||
    typeof targetLang !== "string" ||
    targetLang.length === 0 ||
    targetLang.length > 10
  ) {
    throw new Error("Invalid payload");
  }
  return { sourceText, sourceLang, targetLang };
}

// Dialects without a free machine-translation engine bridge to Nepali.
const DIALECT_BRIDGE: Record<string, string> = {
  mai: "ne",
  bho: "ne",
  new: "ne",
  thl: "ne",
};

function googleCode(key: string): string {
  const lang = TRANSLATOR_LANGUAGES[key as TranslatorLangKey];
  if (!lang) return key;
  return DIALECT_BRIDGE[key] ?? lang.tlCode;
}

function labelFor(key: string): string {
  return TRANSLATOR_LANGUAGES[key as TranslatorLangKey]?.label ?? key;
}

export async function POST(request: Request) {
  // Verified session when a real project is wired (see /api/scan for demo-mode note).
  try {
    await createAuthenticatedSupabaseClient();
  } catch {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!checkRateLimit(getClientKey(request, "translate"), 20, 60_000)) {
    return Response.json({ error: "Too many translation requests." }, { status: 429 });
  }

  let parsed: TranslatePayload;
  try {
    parsed = parsePayload(await request.json());
  } catch {
    return Response.json({ error: "Invalid payload" }, { status: 400 });
  }
  const { sourceText, sourceLang, targetLang } = parsed;

  const translated = await translate(sourceText, sourceLang, targetLang);
  if (translated) {
    return Response.json({ translatedText: translated });
  }

  // Graceful fallback: surface the source so the UI never goes blank.
  return Response.json({
    translatedText: `[${labelFor(targetLang)}]: ${sourceText}`,
    mock: true,
  });
}

async function translate(
  text: string,
  sourceKey: string,
  targetKey: string,
): Promise<string | null> {
  // Free key-less machine translation (Google GTX, then MyMemory), cached
  // server-side in translateText. No AI provider involved.
  return translateText(googleCode(sourceKey), googleCode(targetKey), text);
}
