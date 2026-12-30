// Free OpenStreetMap services replace the Mapbox REST APIs:
//   geocoding  → Nominatim (nominatim.openstreetmap.org)
//   routing    → OSRM public instances (routing.openstreetmap.de, FOSSGIS)
//   POI search → Overpass (overpass-api.de)
//   elevation  → Open-Meteo elevation API
// Nominatim usage policy requires a identifying User-Agent and no hard
// hammering — the map actions already rate-limit via enforceMapRateLimit.
import { fetchWithTimeout } from "@/lib/server/guardrails";

const USER_AGENT = "Paila/1.0 (https://github.com/bisug/Paila; prototype)";

export async function fetchJson<T>(url: string, timeoutMs = 10_000): Promise<T> {
  const res = await fetchWithTimeout(url, { headers: { "User-Agent": USER_AGENT } }, timeoutMs);
  if (!res.ok) throw new Error(`OSM service ${res.status}`);
  return (await res.json()) as T;
}

// Wikipedia introduction extract for a place name (free, no key). Tries the
// exact title first, then a Wikipedia search top hit. Returns plain text.
export async function getWikipediaIntro(name: string): Promise<string | null> {
  const extractForTitle = async (title: string): Promise<string | null> => {
    const url =
      "https://en.wikipedia.org/w/api.php?action=query&format=json&prop=extracts" +
      `&explaintext=1&exintro=1&redirects=1&titles=${encodeURIComponent(title)}`;
    const json = await fetchJson<{
      query?: { pages?: Record<string, { extract?: string; missing?: boolean }> };
    }>(url, 6_000);
    const pages = Object.values(json.query?.pages ?? {});
    const page = pages.find((p) => !p.missing && p.extract?.trim());
    return page?.extract?.trim() ? page.extract.trim() : null;
  };

  try {
    const direct = await extractForTitle(name);
    if (direct) return direct;

    const searchUrl =
      "https://en.wikipedia.org/w/api.php?action=query&format=json&list=search" +
      `&srsearch=${encodeURIComponent(name)}&srlimit=1`;
    const search = await fetchJson<{
      query?: { search?: Array<{ title?: string }> };
    }>(searchUrl, 6_000);
    const title = search.query?.search?.[0]?.title;
    if (!title || title === name) return null;
    return extractForTitle(title);
  } catch {
    return null;
  }
}

const MONTH_NAMES = [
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
] as const;

// Decade climate normals from Open-Meteo (ERA5): temperatures from the
// climate API, rainfall from the archive API (the climate API has no
// precipitation for era5_land). Reduced to one plain sentence.
export async function getClimateSummary(lat: number, lng: number): Promise<string | null> {
  try {
    type Daily = {
      time?: string[];
      temperature_2m_max?: Array<number | null>;
      temperature_2m_min?: Array<number | null>;
      precipitation_sum?: Array<number | null>;
    };
    const [tempJson, rainJson] = await Promise.all([
      fetchJson<{ daily?: Daily }>(
        "https://climate-api.open-meteo.com/v1/climate" +
          `?latitude=${lat}&longitude=${lng}&start_date=2011-01-01&end_date=2020-12-31&models=era5_land` +
          "&daily=temperature_2m_max,temperature_2m_min",
        10_000,
      ),
      fetchJson<{ daily?: Daily }>(
        "https://archive-api.open-meteo.com/v1/archive" +
          `?latitude=${lat}&longitude=${lng}&start_date=2011-01-01&end_date=2020-12-31` +
          "&daily=precipitation_sum&timezone=Asia%2FKathmandu",
        10_000,
      ).catch(() => ({}) as { daily?: Daily }),
    ]);

    const daily = tempJson.daily;
    const times = daily?.time ?? [];
    const maxes = daily?.temperature_2m_max ?? [];
    const mins = daily?.temperature_2m_min ?? [];
    const rain = rainJson.daily?.precipitation_sum ?? [];
    if (times.length === 0) return null;

    const monthMaxSum = Array.from({ length: 12 }, () => 0);
    const monthMaxN = Array.from({ length: 12 }, () => 0);
    const monthMinSum = Array.from({ length: 12 }, () => 0);
    const monthMinN = Array.from({ length: 12 }, () => 0);
    const monthRain = Array.from({ length: 12 }, () => 0);
    const years = new Set<string>();

    for (let i = 0; i < times.length; i++) {
      const month = Number(times[i].slice(5, 7)) - 1;
      years.add(times[i].slice(0, 4));
      const max = maxes[i];
      if (typeof max === "number") {
        monthMaxSum[month] += max;
        monthMaxN[month]++;
      }
      const min = mins[i];
      if (typeof min === "number") {
        monthMinSum[month] += min;
        monthMinN[month]++;
      }
      const precip = rain[i];
      if (typeof precip === "number") monthRain[month] += precip;
    }

    const monthAvg = (sum: number[], n: number[]) =>
      sum.map((s, i) => (n[i] > 0 ? s / n[i] : Number.NaN));
    const avgMax = monthAvg(monthMaxSum, monthMaxN);
    const avgMin = monthAvg(monthMinSum, monthMinN);
    const warmHigh = Math.max(...avgMax.filter(Number.isFinite));
    const coldLow = Math.min(...avgMin.filter(Number.isFinite));
    if (!Number.isFinite(warmHigh) || !Number.isFinite(coldLow)) return null;

    const yearCount = Math.max(1, years.size);
    const annualRain = monthRain.reduce((a, b) => a + b, 0) / yearCount;
    const monsoonRain = (monthRain[5] + monthRain[6] + monthRain[7] + monthRain[8]) / yearCount;
    const wettestMonth = MONTH_NAMES[monthRain.indexOf(Math.max(...monthRain))];
    const rainText =
      annualRain <= 0
        ? ""
        : monsoonRain / annualRain >= 0.55
          ? ` Monsoon (Jun–Sep) brings most of the ~${Math.round(annualRain)} mm yearly rain.`
          : ` Rainfall averages ~${Math.round(annualRain)} mm a year, heaviest around ${wettestMonth}.`;

    return (
      `2011–2020 averages: summer highs near ${Math.round(warmHigh)}°C, ` +
      `winter lows near ${Math.round(coldLow)}°C.${rainText}`
    );
  } catch {
    return null;
  }
}

// Open-Meteo elevation: free, no key. Returns meters for the coordinate.
export async function getElevationMeters(lat: number, lng: number): Promise<number | null> {
  try {
    const json = await fetchJson<{ elevation?: number[] }>(
      `https://api.open-meteo.com/v1/elevation?latitude=${lat}&longitude=${lng}`,
      8_000,
    );
    const m = json.elevation?.[0];
    return typeof m === "number" && Number.isFinite(m) ? Math.round(m) : null;
  } catch {
    return null;
  }
}
