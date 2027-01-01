"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { useEffect, useRef, useState } from "react";
import { ArrowRightLeft, Copy, Loader2, Mic, Volume2, X } from "lucide-react";
import { toast } from "@/lib/toast";
import { useTranslation } from "react-i18next";
import {
  cleanLookupWord,
  detectTranslatorLang,
  getLocalTranslation,
  isSynthesizedDialect,
  PHRASE_CATEGORIES,
  TARGET_LANG_STORAGE_KEY,
  TRANSLATOR_LANGUAGES,
  type TranslatorLangKey,
} from "@/lib/translator";

type SpeechRecognitionAlternativeLike = { transcript: string };

type SpeechRecognitionResultLike = {
  isFinal: boolean;
  length: number;
  0: SpeechRecognitionAlternativeLike;
};

type SpeechRecognitionResultListLike = {
  length: number;
  [index: number]: SpeechRecognitionResultLike;
};

type SpeechRecognitionResultEventLike = {
  resultIndex: number;
  results: SpeechRecognitionResultListLike;
};

type SpeechRecognitionLike = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  onresult: ((event: SpeechRecognitionResultEventLike) => void) | null;
  start: () => void;
  stop: () => void;
};

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

type SpeechWindow = Window & {
  SpeechRecognition?: SpeechRecognitionConstructor;
  webkitSpeechRecognition?: SpeechRecognitionConstructor;
  AudioContext?: typeof AudioContext;
  webkitAudioContext?: typeof AudioContext;
};

const DEFAULT_SOURCE_LANG: TranslatorLangKey = "en";
const DEFAULT_TARGET_LANG: TranslatorLangKey = "ne";

export function TranslatorView() {
  const { i18n } = useTranslation();
  const [sourceLang, setSourceLang] = useState<TranslatorLangKey>(DEFAULT_SOURCE_LANG);
  const [targetLang, setTargetLang] = useState<TranslatorLangKey>(DEFAULT_TARGET_LANG);
  const [sourceText, setSourceText] = useState("");
  const [targetText, setTargetText] = useState("");
  const [translateFailed, setTranslateFailed] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [isTranslating, setIsTranslating] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [interimText, setInterimText] = useState("");
  const [speechSupported, setSpeechSupported] = useState(true);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [selectedWord, setSelectedWord] = useState<string | null>(null);
  const [wordMeaning, setWordMeaning] = useState<string | null>(null);
  const [isFetchingMeaning, setIsFetchingMeaning] = useState(false);
  const [activeCategoryIndex, setActiveCategoryIndex] = useState(0);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const lastSpokenRef = useRef("");
  const userPickedTarget = useRef(false);

  useEffect(() => {
    const SpeechRecognition =
      (window as SpeechWindow).SpeechRecognition ??
      (window as SpeechWindow).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setSpeechSupported(false);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.onerror = (event) => {
      console.warn("Speech recognition error", event.error);
      setIsListening(false);
      setInterimText("");
    };
    recognition.onend = () => {
      setIsListening(false);
      setInterimText("");
    };
    recognitionRef.current = recognition;

    return () => {
      recognition.stop();
      recognitionRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (userPickedTarget.current) return;

    window.queueMicrotask(() => {
      const nextLang = detectTranslatorLang();
      setTargetLang(nextLang === "en" ? DEFAULT_TARGET_LANG : nextLang);
    });
  }, [i18n.language]);

  useEffect(() => {
    const text = sourceText.trim();

    if (!text) {
      lastSpokenRef.current = "";
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setIsTranslating(true);

      const localTranslation = getLocalTranslation(targetLang, text);
      if (localTranslation) {
        setTranslateFailed(false);
        setTargetText(localTranslation);
        setIsTranslating(false);
        return;
      }

      try {
        const response = await fetch("/api/translate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            sourceText: text,
            sourceLang,
            targetLang,
          }),
        });

        if (!response.ok) throw new Error("Translation API failed");

        const data: { translatedText?: string } = await response.json();
        if (!data.translatedText) throw new Error("Empty translation response");
        setTranslateFailed(false);
        setTargetText(data.translatedText);
      } catch (error) {
        if (controller.signal.aborted) return;
        console.warn("Translation error", error);
        setTranslateFailed(true);
        setTargetText("");
      } finally {
        if (!controller.signal.aborted) setIsTranslating(false);
      }
    }, 500);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [sourceLang, sourceText, targetLang, retryCount]);

  useEffect(() => {
    if (!autoSpeak || !targetText || isTranslating) return;
    if (lastSpokenRef.current === targetText) return;

    lastSpokenRef.current = targetText;
    speakText(targetText, targetLang);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- speakText/playback helpers are render-local but behavior-stable
  }, [autoSpeak, isTranslating, targetLang, targetText]);

  function handleTargetLangChange(nextLang: TranslatorLangKey) {
    userPickedTarget.current = true;
    setTargetLang(nextLang);

    try {
      localStorage.setItem(TARGET_LANG_STORAGE_KEY, nextLang);
    } catch {
      // Stored language preference is best-effort.
    }
  }

  function handleSourceTextChange(nextText: string) {
    setSourceText(nextText);

    if (!nextText.trim()) {
      setTargetText("");
      setIsTranslating(false);
      lastSpokenRef.current = "";
    }
  }

  function handleSwap() {
    setSourceLang(targetLang);
    setTargetLang(sourceLang);
    setSourceText(targetText);
    setTargetText(sourceText);
  }

  function toggleListen() {
    const recognition = recognitionRef.current;

    if (isListening) {
      recognition?.stop();
      setIsListening(false);
      setInterimText("");
      return;
    }

    if (!recognition) {
      toast.error("Speech recognition isn't supported in this browser.");
      return;
    }

    recognition.lang = TRANSLATOR_LANGUAGES[sourceLang].code;
    recognition.onresult = (event) => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const transcript = result?.[0]?.transcript ?? "";
        if (result?.isFinal) {
          setSourceText((current) => (current ? `${current} ${transcript}`.trim() : transcript));
        } else {
          interim += transcript;
        }
      }
      setInterimText(interim);
    };

    try {
      recognition.start();
      setIsListening(true);
      setInterimText("");
    } catch (error) {
      console.warn("Could not start speech recognition", error);
    }
  }

  async function handleWordClick(rawWord: string, lang: TranslatorLangKey) {
    const word = cleanLookupWord(rawWord);
    if (!word) return;

    setSelectedWord(word);
    setWordMeaning(null);
    setIsFetchingMeaning(true);

    try {
      if (lang === "en") {
        // High-reliability, free definition lookup via Datamuse with Wiktionary fallback
        try {
          const res = await fetch(
            `https://api.datamuse.com/words?sp=${encodeURIComponent(word.toLowerCase())}&md=d&max=1`,
          );
          if (res.ok) {
            const data = await res.json();
            const rawDef = data?.[0]?.defs?.[0];
            if (rawDef) {
              const cleanDef = rawDef.replace(/^[a-z]+\t/, "").trim();
              if (cleanDef) {
                setWordMeaning(cleanDef.charAt(0).toUpperCase() + cleanDef.slice(1));
                return;
              }
            }
          }
        } catch {
          // Fallback to Wiktionary
        }

        const wikRes = await fetch(
          `https://en.wiktionary.org/api/rest_v1/page/definition/${encodeURIComponent(word.toLowerCase())}`,
        );
        if (wikRes.ok) {
          const data = (await wikRes.json()) as Record<
            string,
            Array<{ definitions?: Array<{ definition?: string }> }>
          >;
          const firstSection = data?.en?.[0] ?? Object.values(data)?.[0]?.[0];
          const rawHtml = firstSection?.definitions?.[0]?.definition;
          if (rawHtml) {
            const plainText = rawHtml.replace(/<[^>]+>/g, "").trim();
            if (plainText) {
              setWordMeaning(plainText);
              return;
            }
          }
        }

        setWordMeaning("No definition found.");
        return;
      }

      const response = await fetch("/api/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourceText: word,
          sourceLang: TRANSLATOR_LANGUAGES[lang].tlCode,
          targetLang: "en",
        }),
      });
      if (response.ok) {
        const data = await response.json();
        setWordMeaning(
          data?.translatedText
            ? `Translates to: "${data.translatedText}"`
            : "Could not translate word.",
        );
      } else {
        setWordMeaning("Could not translate word.");
      }
    } catch {
      setWordMeaning(lang === "en" ? "Could not load definition." : "Translation error.");
    } finally {
      setIsFetchingMeaning(false);
    }
  }

  function speakText(text: string, langKey: TranslatorLangKey) {
    if (!text) return;

    const isDialect = isSynthesizedDialect(langKey);
    let spoken = text;
    let ttsLang = TRANSLATOR_LANGUAGES[langKey].tlCode;

    // Dialects have no free speech engine; speak the romanized pronunciation.
    if (isDialect) {
      const roman = text.match(/\(([^)]+)\)/)?.[1];
      spoken = roman ? roman.trim() : text.replace(/[^\p{L}\p{N}\s]/gu, "");
      ttsLang = "en";
    }

    const voiceCode = isDialect ? "en-US" : TRANSLATOR_LANGUAGES[langKey].code;

    // Prioritize native Web Speech API (zero-latency, 100% offline, hardware TTS)
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      speakWithSynthesis(spoken, voiceCode, ttsLang);
    } else {
      playGoogleTts(spoken, ttsLang);
    }
  }

  function speakWithSynthesis(text: string, voiceCode: string, fallbackTtsLang: string) {
    if (!window.speechSynthesis) {
      playGoogleTts(text, fallbackTtsLang);
      return;
    }

    const speakNow = () => {
      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = voiceCode;
        utterance.rate = 0.95;

        const voices = window.speechSynthesis.getVoices() ?? [];
        const matchedVoice =
          voices.find((v) => v.lang.toLowerCase() === voiceCode.toLowerCase()) ||
          voices.find((v) =>
            v.lang.toLowerCase().startsWith(voiceCode.split("-")[0].toLowerCase()),
          );

        if (matchedVoice) {
          utterance.voice = matchedVoice;
        }

        utterance.onerror = (e) => {
          // cancel() before a new utterance fires 'interrupted' on the old
          // one — that is not a failure and must not trigger the fallback.
          if (e.error === "interrupted" || e.error === "canceled") return;
          console.warn("Speech synthesis error, falling back", e);
          playGoogleTts(text, fallbackTtsLang);
        };

        window.speechSynthesis.speak(utterance);
      } catch (error) {
        console.warn("Speech synthesis failed, falling back", error);
        playGoogleTts(text, fallbackTtsLang);
      }
    };

    // Chrome populates getVoices() asynchronously; speaking before voices
    // load errors out. Wait once for voiceschanged (bounded), then speak or
    // fall straight through to Google TTS if no voices exist at all.
    if (window.speechSynthesis.getVoices().length > 0) {
      speakNow();
      return;
    }
    let settled = false;
    const trySpeak = () => {
      if (settled) return;
      settled = true;
      window.speechSynthesis.removeEventListener("voiceschanged", trySpeak);
      if (window.speechSynthesis.getVoices().length > 0) {
        speakNow();
      } else {
        playGoogleTts(text, fallbackTtsLang);
      }
    };
    window.speechSynthesis.addEventListener("voiceschanged", trySpeak);
    setTimeout(trySpeak, 800);
  }

  // Fallback speech via Google TTS audio endpoint with graceful phonetic tone degradation
  function playGoogleTts(text: string, ttsLang: string) {
    if (!text) {
      playPhoneticTones(text);
      return;
    }

    try {
      audioRef.current?.pause();
      // Same-origin /api/tts proxy: direct cross-origin Google TTS audio is
      // blocked in browsers by CSP media-src and Chrome ORB.
      const url = `/api/tts?text=${encodeURIComponent(text)}&tl=${encodeURIComponent(ttsLang)}`;
      const audio = new Audio(url);
      audioRef.current = audio;
      audio.play().catch((err) => {
        console.warn("Google TTS audio blocked or unavailable", err);
        playPhoneticTones(text);
      });
    } catch {
      playPhoneticTones(text);
    }
  }

  return (
    <div className="flex min-h-dvh flex-col bg-stone-50 pb-72 md:pb-28">
      <section className="border-b border-stone-200 bg-white px-4 py-5 md:px-8 md:py-7">
        <div className="max-w-3xl">
          <h1 className="text-h1 font-bold tracking-tight text-stone-950">
            Translate, listen, and learn useful words on the road
          </h1>
          <p className="mt-2 max-w-2xl text-base leading-relaxed text-stone-600">
            Use quick phrases, voice input, and word lookup for common travel conversations.
          </p>
        </div>
      </section>

      <section className="sticky top-14 z-20 border-b border-stone-200 bg-white/95 px-4 py-3 backdrop-blur md:top-16 md:px-8">
        <div className="grid grid-cols-[minmax(0,1fr)_44px_minmax(0,1fr)] items-end gap-2.5 md:max-w-3xl">
          <LanguageSelect
            label="From"
            value={sourceLang}
            onChange={setSourceLang}
            tone="terracotta"
          />
          <button
            type="button"
            onClick={handleSwap}
            className="grid h-11 w-11 place-items-center rounded-xl border border-stone-200 bg-stone-50 text-stone-600 shadow-xs transition-all hover:bg-stone-100 hover:text-stone-900 active:scale-95"
            aria-label="Swap languages"
          >
            <ArrowRightLeft size={16} />
          </button>
          <LanguageSelect
            label="To"
            value={targetLang}
            onChange={handleTargetLangChange}
            tone="pine"
          />
        </div>
      </section>

      <div className="grid flex-1 gap-5 px-4 py-5 md:grid-cols-2 md:px-8 md:py-6 pb-28 md:pb-24">
        <section className="flex min-h-[300px] min-w-0 flex-col rounded-card border border-stone-200 bg-white p-4 md:p-5 shadow-card transition-shadow hover:shadow-card-md">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-terracotta">
                Translate from {TRANSLATOR_LANGUAGES[sourceLang].label}
              </p>
              <p className="mt-0.5 text-xs text-stone-600">Type or select a quick travel phrase.</p>
            </div>
            {sourceText && (
              <button
                type="button"
                onClick={() => handleSourceTextChange("")}
                className="grid h-11 w-11 place-items-center rounded-lg text-stone-600 transition-colors hover:bg-stone-100 hover:text-stone-700"
                aria-label="Clear source text"
              >
                <X size={16} />
              </button>
            )}
          </div>

          <textarea
            aria-label="Phrase to translate"
            value={sourceText}
            onChange={(event) => handleSourceTextChange(event.target.value)}
            placeholder="Type a phrase to translate..."
            className="min-h-32 flex-1 resize-none rounded-xl border border-stone-200 bg-stone-50/70 p-3.5 text-lg font-semibold leading-snug text-stone-900 outline-none transition-colors placeholder:text-stone-600 focus:border-terracotta focus:bg-white focus:ring-2 focus:ring-terracotta/15 md:text-xl"
          />

          {isListening && interimText && (
            <p aria-live="polite" className="mt-2 text-sm italic text-terracotta animate-pulse">
              {interimText}
            </p>
          )}

          <div className="mt-4 pt-3.5 border-t border-stone-100">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-2 mb-2.5">
              {PHRASE_CATEGORIES.map((category, idx) => (
                <button
                  key={category.label}
                  type="button"
                  aria-pressed={activeCategoryIndex === idx}
                  onClick={() => setActiveCategoryIndex(idx)}
                  className={`min-h-11 px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all ${
                    activeCategoryIndex === idx
                      ? "bg-terracotta text-white shadow-xs"
                      : "bg-stone-100 text-stone-600 hover:bg-stone-200/80"
                  }`}
                >
                  {category.label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto no-scrollbar pr-1">
              {PHRASE_CATEGORIES[activeCategoryIndex]?.phrases.map((phrase) => (
                <button
                  key={phrase}
                  type="button"
                  onClick={() => handleSourceTextChange(phrase)}
                  className="min-h-11 rounded-full border border-stone-200 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 shadow-xs transition-all hover:border-terracotta/40 hover:bg-terracotta/5 hover:text-terracotta active:scale-95"
                >
                  {phrase}
                </button>
              ))}
            </div>
          </div>
        </section>

        <section className="flex min-h-[300px] min-w-0 flex-col rounded-card border border-stone-200 bg-white p-4 md:p-5 shadow-card transition-shadow hover:shadow-card-md">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-pine">
                Translation in {TRANSLATOR_LANGUAGES[targetLang].label}
              </p>
              <p className="mt-0.5 text-xs text-stone-600">
                Tap any translated word to see its meaning.
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard
                    ?.writeText(targetText)
                    .then(() => toast.success("Translation copied"))
                    .catch(() => toast.error("Could not copy"));
                }}
                disabled={!targetText}
                className="grid h-11 w-11 place-items-center rounded-xl bg-stone-100 text-stone-700 transition-colors hover:bg-stone-200 disabled:cursor-not-allowed disabled:text-stone-300"
                aria-label="Copy translation"
                title="Copy"
              >
                <Copy size={16} />
              </button>
              <button
                type="button"
                onClick={() => speakText(targetText, targetLang)}
                disabled={!targetText}
                className="grid h-11 w-11 place-items-center rounded-xl bg-stone-100 text-stone-700 transition-colors hover:bg-stone-200 disabled:cursor-not-allowed disabled:text-stone-300"
                aria-label="Play translation"
                title="Pronounce"
              >
                <Volume2 size={16} />
              </button>
            </div>
          </div>

          <div className="min-h-32 flex-1 rounded-xl border border-stone-200 bg-stone-50/70 p-3.5">
            {targetText ? (
              <p
                aria-live="polite"
                className="flex flex-wrap gap-x-2 gap-y-1.5 text-lg font-semibold leading-snug text-stone-900 md:text-xl"
              >
                {targetText.split(" ").map((word, index) => (
                  <button
                    key={`${word}-${index}`}
                    type="button"
                    onClick={() => handleWordClick(word, targetLang)}
                    className="rounded-lg px-1.5 py-2 text-left border border-transparent hover:border-pine/30 hover:bg-pine/10 hover:text-pine transition-all cursor-pointer"
                    title="Tap for definition"
                  >
                    {word}
                  </button>
                ))}
              </p>
            ) : (
              <p className="text-lg font-semibold leading-snug text-stone-600 md:text-xl">
                Translation will appear here...
              </p>
            )}

            {isTranslating && (
              <div
                aria-live="polite"
                className="mt-4 flex items-center gap-2 text-xs font-semibold text-terracotta"
              >
                <Loader2 size={15} className="animate-spin" />
                Translating...
              </div>
            )}
            {translateFailed && !isTranslating && (
              <div
                role="alert"
                className="mt-4 flex flex-wrap items-center gap-3 text-sm font-semibold text-terracotta"
              >
                <span>Translation failed. Check your connection and try again.</span>
                <button
                  type="button"
                  onClick={() => setRetryCount((c) => c + 1)}
                  className="min-h-11 rounded-lg border border-terracotta/40 px-3 font-semibold text-terracotta transition-colors hover:bg-terracotta/10"
                >
                  Retry
                </button>
              </div>
            )}
          </div>
        </section>
      </div>

      <VoiceBar
        autoSpeak={autoSpeak}
        isListening={isListening}
        speechSupported={speechSupported}
        onToggleAutoSpeak={() => setAutoSpeak((current) => !current)}
        onToggleListen={toggleListen}
      />

      {selectedWord && (
        <WordMeaningModal
          isLoading={isFetchingMeaning}
          meaning={wordMeaning}
          onClose={() => setSelectedWord(null)}
          word={selectedWord}
        />
      )}
    </div>
  );
}

function LanguageSelect({
  label,
  onChange,
  tone,
  value,
}: {
  label: string;
  onChange: (value: TranslatorLangKey) => void;
  tone: "terracotta" | "pine";
  value: TranslatorLangKey;
}) {
  const focusClass =
    tone === "terracotta"
      ? "focus:border-terracotta focus:ring-terracotta/15"
      : "focus:border-pine focus:ring-pine/15";

  return (
    <label className="min-w-0">
      <span className="mb-1 block text-xs font-bold uppercase tracking-wider text-stone-600">
        {label}
      </span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value as TranslatorLangKey)}
        className={`h-11 w-full appearance-none rounded-xl border border-stone-200 bg-stone-50 px-3 text-sm font-semibold text-stone-800 outline-none transition-colors focus:bg-white focus:ring-2 ${focusClass}`}
      >
        {Object.entries(TRANSLATOR_LANGUAGES).map(([key, lang]) => (
          <option key={key} value={key}>
            {lang.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function VoiceBar({
  autoSpeak,
  isListening,
  speechSupported,
  onToggleAutoSpeak,
  onToggleListen,
}: {
  autoSpeak: boolean;
  isListening: boolean;
  speechSupported: boolean;
  onToggleAutoSpeak: () => void;
  onToggleListen: () => void;
}) {
  return (
    <div className="landscape-dock fixed bottom-[calc(8.75rem+max(0px,env(safe-area-inset-bottom)))] md:bottom-8 left-1/2 -translate-x-1/2 z-30 flex items-center gap-3 rounded-full border border-stone-200/90 bg-white/95 px-4 py-2 shadow-float backdrop-blur-md max-w-[calc(100vw-2rem)] w-auto">
      <button
        type="button"
        onClick={onToggleAutoSpeak}
        aria-pressed={autoSpeak}
        className={`inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-xs font-bold transition-colors ${
          autoSpeak
            ? "border-pine/30 bg-pine/10 text-pine"
            : "border-stone-200 bg-stone-50 text-stone-600 hover:bg-stone-100"
        }`}
      >
        <Volume2 size={12} />
        Auto {autoSpeak ? "on" : "off"}
      </button>

      <button
        type="button"
        onClick={onToggleListen}
        disabled={!speechSupported}
        aria-label={
          isListening
            ? "Stop listening"
            : speechSupported
              ? "Tap and speak to translate"
              : "Speech input not supported in this browser"
        }
        className={`relative grid h-12 w-12 shrink-0 place-items-center rounded-full shadow-md transition-all active:scale-95 disabled:cursor-not-allowed disabled:bg-stone-300 disabled:shadow-none ${
          isListening
            ? "bg-red-500 ring-4 ring-red-500/30 animate-mic-ring text-white"
            : "bg-terracotta text-white hover:bg-terracotta/90"
        }`}
      >
        <Mic size={20} className="text-white" />
      </button>

      <p
        aria-live="polite"
        className="hidden min-w-0 flex-1 whitespace-nowrap text-xs font-semibold text-stone-700 sm:block"
      >
        {isListening
          ? "Listening... tap mic to stop"
          : speechSupported
            ? "Tap mic to speak"
            : "Voice needs Chrome or Safari"}
      </p>
    </div>
  );
}

function WordMeaningModal({
  isLoading,
  meaning,
  onClose,
  word,
}: {
  isLoading: boolean;
  meaning: string | null;
  onClose: () => void;
  word: string;
}) {
  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-stone-900/40 backdrop-blur-sm animate-fade-in" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-modal bg-white p-6 shadow-tactile"
        >
          <Dialog.Title className="sr-only">Word meaning</Dialog.Title>
          <div className="mb-4 flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="mb-1 text-xs font-bold uppercase tracking-widest text-terracotta">
                Word meaning
              </p>
              <h3 className="break-words text-2xl font-bold text-stone-900">{word}</h3>
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-stone-100 text-stone-600 transition-colors hover:bg-stone-200"
                aria-label="Close word meaning"
              >
                <X size={16} />
              </button>
            </Dialog.Close>
          </div>

          <div className="flex min-h-[72px] items-center rounded-2xl border border-stone-100 bg-stone-50 p-4">
            {isLoading ? (
              <div
                className="flex items-center gap-2 text-sm font-semibold text-stone-600"
                role="status"
              >
                <Loader2 size={16} className="animate-spin" />
                Fetching meaning...
              </div>
            ) : (
              <p className="text-base font-medium leading-relaxed text-stone-700">
                {meaning ?? "No meaning available."}
              </p>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function playPhoneticTones(text: string) {
  try {
    const AudioContextClass =
      (window as SpeechWindow).AudioContext ?? (window as SpeechWindow).webkitAudioContext;
    if (!AudioContextClass) return;

    const context = new AudioContextClass();
    const bracketMatch = text.match(/\(([^)]+)\)/);
    const cleanText = (bracketMatch?.[1] ?? text).replace(/[.,!?()[\]{}"']/g, "").trim();
    if (!cleanText) return;

    let time = context.currentTime + 0.05;
    const notes = [220.0, 261.63, 293.66, 329.63, 392.0, 440.0];

    cleanText.split(/\s+/).forEach((word, wordIndex) => {
      const vowels = word.match(/[aeiouy]/gi);
      const syllableCount = vowels ? Math.max(1, vowels.length) : 2;

      for (let i = 0; i < syllableCount; i++) {
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        const charCode = word.toLowerCase().charCodeAt(i % word.length) || 97;
        const noteIndex = (charCode + i + wordIndex) % notes.length;
        const duration = 0.1 + word.length * 0.008;

        oscillator.connect(gain);
        gain.connect(context.destination);
        oscillator.type = "triangle";
        oscillator.frequency.setValueAtTime(notes[noteIndex], time);
        gain.gain.setValueAtTime(0, time);
        gain.gain.linearRampToValueAtTime(0.12, time + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, time + duration);
        oscillator.start(time);
        oscillator.stop(time + duration + 0.02);

        time += duration + 0.05;
      }

      time += 0.08;
    });
  } catch (error) {
    console.warn("Web Audio playback failed", error);
  }
}
