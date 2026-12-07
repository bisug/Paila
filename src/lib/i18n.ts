import i18n from "i18next";
import { initReactI18next } from "react-i18next";

import enUS from "@/locales/en-US/common.json";

// Only the fallback locale ships in the initial bundle. Every other locale is
// fetched as its own chunk the first time it is selected.
const localeLoaders: Record<string, () => Promise<{ default: Record<string, unknown> }>> = {
  "en-GB": () => import("@/locales/en-GB/common.json"),
  ne: () => import("@/locales/ne/common.json"),
  hi: () => import("@/locales/hi/common.json"),
  mai: () => import("@/locales/mai/common.json"),
  bho: () => import("@/locales/bho/common.json"),
  new: () => import("@/locales/new/common.json"),
  thl: () => import("@/locales/thl/common.json"),
  bo: () => import("@/locales/bo/common.json"),
  bn: () => import("@/locales/bn/common.json"),
  ta: () => import("@/locales/ta/common.json"),
  ur: () => import("@/locales/ur/common.json"),
  "zh-CN": () => import("@/locales/zh-CN/common.json"),
  ja: () => import("@/locales/ja/common.json"),
  ko: () => import("@/locales/ko/common.json"),
  th: () => import("@/locales/th/common.json"),
  id: () => import("@/locales/id/common.json"),
  vi: () => import("@/locales/vi/common.json"),
  ar: () => import("@/locales/ar/common.json"),
  es: () => import("@/locales/es/common.json"),
  "pt-BR": () => import("@/locales/pt-BR/common.json"),
  fr: () => import("@/locales/fr/common.json"),
  it: () => import("@/locales/it/common.json"),
  de: () => import("@/locales/de/common.json"),
  ru: () => import("@/locales/ru/common.json"),
};

const loadedLocales = new Set<string>(["en-US"]);

async function loadLocale(code: string): Promise<void> {
  if (loadedLocales.has(code)) return;
  const loader = localeLoaders[code];
  if (!loader) return;
  loadedLocales.add(code);
  try {
    const mod = await loader();
    i18n.addResourceBundle(code, "common", mod.default, true, true);
  } catch {
    loadedLocales.delete(code);
  }
}

export const LANGUAGES = [
  { code: "en-US", label: "English (US)", flag: "🇺🇸", rtl: false },
  { code: "en-GB", label: "English (UK)", flag: "🇬🇧", rtl: false },
  { code: "ne", label: "नेपाली", flag: "🇳🇵", rtl: false },
  { code: "hi", label: "हिन्दी", flag: "🇮🇳", rtl: false },
  { code: "mai", label: "मैथिली", flag: "🇳🇵", rtl: false },
  { code: "bho", label: "भोजपुरी", flag: "🇳🇵", rtl: false },
  { code: "new", label: "नेवारी", flag: "🇳🇵", rtl: false },
  { code: "thl", label: "थारू", flag: "🇳🇵", rtl: false },
  { code: "bo", label: "བོད་ཡིག", flag: "🇨🇳", rtl: false },
  { code: "bn", label: "বাংলা", flag: "🇧🇩", rtl: false },
  { code: "ta", label: "தமிழ்", flag: "🇮🇳", rtl: false },
  { code: "ur", label: "اردو", flag: "🇵🇰", rtl: true },
  { code: "zh-CN", label: "中文", flag: "🇨🇳", rtl: false },
  { code: "ja", label: "日本語", flag: "🇯🇵", rtl: false },
  { code: "ko", label: "한국어", flag: "🇰🇷", rtl: false },
  { code: "th", label: "ไทย", flag: "🇹🇭", rtl: false },
  { code: "id", label: "Bahasa Indonesia", flag: "🇮🇩", rtl: false },
  { code: "vi", label: "Tiếng Việt", flag: "🇻🇳", rtl: false },
  { code: "ar", label: "العربية", flag: "🇸🇦", rtl: true },
  { code: "es", label: "Español", flag: "🇪🇸", rtl: false },
  { code: "pt-BR", label: "Português (BR)", flag: "🇧🇷", rtl: false },
  { code: "fr", label: "Français", flag: "🇫🇷", rtl: false },
  { code: "it", label: "Italiano", flag: "🇮🇹", rtl: false },
  { code: "de", label: "Deutsch", flag: "🇩🇪", rtl: false },
  { code: "ru", label: "Русский", flag: "🇷🇺", rtl: false },
] as const;

export type LangCode = (typeof LANGUAGES)[number]["code"];

const STORAGE_KEY = "paila.lang";

function detectInitialLang(): string {
  if (typeof window === "undefined") return "en-US";
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && LANGUAGES.some((l) => l.code === saved)) return saved;
    const nav = navigator.language;
    const match =
      LANGUAGES.find((l) => l.code === nav) ??
      LANGUAGES.find((l) => l.code.split("-")[0] === nav.split("-")[0]);
    if (match) return match.code;
  } catch {
    // Ignore unavailable browser storage/language APIs.
  }
  return "en-US";
}

if (!i18n.isInitialized) {
  i18n.use(initReactI18next).init({
    resources: {
      "en-US": { common: enUS },
    },
    lng: "en-US",
    fallbackLng: "en-US",
    defaultNS: "common",
    ns: ["common"],
    interpolation: { escapeValue: false },
    react: { useSuspense: false },
  });
}

const initialLang = detectInitialLang();
if (initialLang !== "en-US") {
  void loadLocale(initialLang).then(() => void i18n.changeLanguage(initialLang));
}

export function setLanguage(code: LangCode) {
  void loadLocale(code).then(() => void i18n.changeLanguage(code));
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(STORAGE_KEY, code);
    } catch {
      // Language persistence is best-effort.
    }
    const lang = LANGUAGES.find((l) => l.code === code);
    document.documentElement.lang = code;
    document.documentElement.dir = lang?.rtl ? "rtl" : "ltr";
  }
}

export default i18n;
