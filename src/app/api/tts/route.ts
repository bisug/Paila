import { checkRateLimit, fetchWithTimeout, getClientKey } from "@/lib/server/guardrails";
import { createAuthenticatedSupabaseClient } from "@/integrations/supabase/auth-middleware";

// Same-origin proxy for Google Translate TTS audio. Browsers block the
// cross-origin endpoint directly (CSP media-src + Chrome ORB on no-cors
// media), while a server-side fetch works and keeps media-src 'self'.
// Free/key-less like the translator itself; used only when the device's
// own speechSynthesis has no usable voice.
export async function GET(request: Request) {
  try {
    await createAuthenticatedSupabaseClient();
  } catch {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!checkRateLimit(getClientKey(request, "tts"), 30, 60_000)) {
    return Response.json({ error: "Too many speech requests." }, { status: 429 });
  }

  const { searchParams } = new URL(request.url);
  const text = searchParams.get("text")?.trim() ?? "";
  const tl = searchParams.get("tl") ?? "";
  if (!text || text.length > 2000 || !/^[a-zA-Z-]{2,10}$/.test(tl)) {
    return Response.json({ error: "Invalid text or language." }, { status: 400 });
  }

  const upstream =
    "https://translate.google.com/translate_tts" +
    `?ie=UTF-8&client=tw-ob&q=${encodeURIComponent(text)}&tl=${encodeURIComponent(tl)}`;

  try {
    const res = await fetchWithTimeout(
      upstream,
      {
        method: "GET",
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36",
        },
      },
      8000,
    );
    if (!res.ok) return Response.json({ error: "Speech unavailable." }, { status: 502 });

    return new Response(await res.arrayBuffer(), {
      headers: {
        "Content-Type": "audio/mpeg",
        "Cache-Control": "private, max-age=300",
      },
    });
  } catch {
    return Response.json({ error: "Speech unavailable." }, { status: 502 });
  }
}
