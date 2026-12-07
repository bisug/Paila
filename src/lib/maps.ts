// Configure local worker URL for MapLibre GL in Next.js bundler environment.
// Lazy: importing this module must not pull the MapLibre engine into bundles
// that only need the style constants or the polyline decoder.
let workerConfigured = false;
export function ensureMapWorker() {
  if (typeof window === "undefined" || workerConfigured) return;
  workerConfigured = true;
  void import("maplibre-gl").then(({ setWorkerUrl }) => {
    setWorkerUrl("/maplibre-gl-worker.mjs");
  });
}

// Free/OpenStreetMap map stack (client-safe): MapLibre + OpenFreeMap tiles.
// Polyline decoding matches the Google/OSRM encoded-polyline format.
export const MAP_STYLE_LIGHT = "https://tiles.openfreemap.org/styles/liberty";
export const MAP_STYLE_POSITRON = "https://tiles.openfreemap.org/styles/positron";

export function decodePolyline(str: string): { lat: number; lng: number }[] {
  const coords: { lat: number; lng: number }[] = [];
  let index = 0;
  let lat = 0;
  let lng = 0;

  while (index < str.length) {
    let result = 1;
    let shift = 0;
    let byte: number;
    do {
      byte = str.charCodeAt(index++) - 63 - 1;
      result += byte << shift;
      shift += 5;
    } while (byte >= 0x1f);
    lat += result & 1 ? ~(result >> 1) : result >> 1;

    result = 1;
    shift = 0;
    do {
      byte = str.charCodeAt(index++) - 63 - 1;
      result += byte << shift;
      shift += 5;
    } while (byte >= 0x1f);
    lng += result & 1 ? ~(result >> 1) : result >> 1;

    coords.push({ lat: lat / 1e5, lng: lng / 1e5 });
  }
  return coords;
}
