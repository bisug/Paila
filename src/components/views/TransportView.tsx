import { useState, useCallback, useMemo, useEffect, useRef } from "react";
import Map, { Source, Layer, type MapRef } from "react-map-gl/maplibre";
import "maplibre-gl/dist/maplibre-gl.css";
import {
  Bus,
  Car,
  CarFront,
  Plane,
  Phone,
  Clock,
  ArrowRightLeft,
  Search,
  MapPin,
  Info,
  Footprints,
  AlertTriangle,
  CalendarClock,
  Ticket,
  CheckCircle2,
  ChevronRight,
  X,
  Minus,
  Plus,
} from "lucide-react";
import {
  transportOptions,
  type TransportOption,
  type RoadOption,
  type FlightOption,
  type TrekOption,
  type TransportMode,
} from "@/lib/data";
import { PageHeader, SectionHeader } from "@/components/ui/page-primitives";
import { AltitudeAdvisoryBadge } from "@/components/safety/AltitudeAdvisoryBadge";
import { MAP_STYLE_LIGHT, decodePolyline } from "@/lib/maps";
import { forwardGeocode } from "@/lib/actions/geocode";
import { computeRoute } from "@/lib/actions/compute-route";
import * as Dialog from "@radix-ui/react-dialog";

type Bookable = RoadOption | FlightOption;

const iconMap = {
  jeep: CarFront,
  bus: Bus,
  car: Car,
  plane: Plane,
  boots: Footprints,
};

const mapContainerStyle = { width: "100%", height: "100%" };
const defaultCenter = { lat: 27.7172, lng: 85.324 };

type FilterTab = "all" | "road" | "flight" | "trek";

const TABS: { id: FilterTab; label: string }[] = [
  { id: "all", label: "All" },
  { id: "road", label: "Road" },
  { id: "flight", label: "Flights" },
  { id: "trek", label: "Trek" },
];

function modeGroup(mode: TransportMode): FilterTab {
  if (mode === "flight") return "flight";
  if (mode === "trek") return "trek";
  return "road";
}

function formatPrice(o: TransportOption) {
  return `${o.price.toLocaleString()} ${o.priceUnit}`;
}

function formatDistance(meters: number) {
  if (meters >= 1000) return `${(meters / 1000).toFixed(1)} km`;
  return `${Math.round(meters)} m`;
}

function formatDuration(seconds: number) {
  const h = Math.floor(seconds / 3600);
  const m = Math.round((seconds % 3600) / 60);
  if (h > 0) return `${h} h ${m} min`;
  return `${m} min`;
}

// ── Road card ─────────────────────────────────────────────────────────
function RoadCard({
  o,
  purchased,
  onBuy,
  onFindLocal,
}: {
  o: RoadOption;
  purchased: boolean;
  onBuy: (o: RoadOption) => void;
  onFindLocal: () => void;
}) {
  const Icon = iconMap[o.iconType] || Car;
  const isShared = o.mode === "road_shared";
  const statusMeta = {
    available: {
      dot: "bg-emerald-500",
      text: "text-emerald-700 bg-emerald-50 border-emerald-200",
      label: "Available",
    },
    limited: {
      dot: "bg-amber-500",
      text: "text-amber-800 bg-amber-50 border-amber-200",
      label: `${o.seatsLeft ?? ""} seats left`.trim(),
    },
    full: {
      dot: "bg-stone-400",
      text: "text-stone-600 bg-stone-100 border-stone-200",
      label: "Full",
    },
    on_demand: {
      dot: "bg-blue-500",
      text: "text-blue-700 bg-blue-50 border-blue-200",
      label: "On demand",
    },
  }[o.status];
  const isFull = o.status === "full";
  const canBuyTicket = isShared && !isFull;

  return (
    <div className="rounded-card bg-white shadow-card border border-stone-200/80 overflow-hidden hover:shadow-card-md transition-all">
      <div className="p-4 border-b border-stone-100 flex gap-3.5 items-start">
        <div className="h-11 w-11 rounded-xl bg-stone-50 border border-stone-100 flex items-center justify-center shrink-0 text-pine">
          <Icon size={22} strokeWidth={1.75} />
        </div>
        <div className="flex-1 min-w-0 pt-0.5">
          <div className="flex justify-between items-start gap-2 mb-0.5">
            <h3 className="font-bold text-stone-900 leading-tight">
              {isShared ? (o.iconType === "bus" ? "Local Bus" : "Shared Jeep") : "Private Taxi"}
            </h3>
            <span className="text-sm font-bold text-terracotta whitespace-nowrap">
              {formatPrice(o)}
            </span>
          </div>
          <p className="text-xs font-medium text-stone-500">{o.operator}</p>
        </div>
      </div>

      <div className="px-4 py-3 bg-stone-50/70 grid grid-cols-2 gap-y-2.5 text-xs border-b border-stone-100">
        <div>
          <p className="text-stone-500 font-medium mb-0.5">Corridor</p>
          <p className="font-bold text-stone-800">
            {o.route.from} → {o.route.to}
          </p>
        </div>
        <div>
          <p className="text-stone-500 font-medium mb-0.5 flex items-center gap-1">
            <Clock size={11} /> Departure
          </p>
          <p className="font-bold text-stone-800">
            {o.departure} <span className="text-stone-500 font-normal">({o.duration})</span>
          </p>
        </div>
      </div>

      {purchased && (
        <div className="mx-4 mt-3 flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200/80 px-3 py-2">
          <CheckCircle2 size={15} className="text-emerald-600 shrink-0" />
          <p className="text-xs font-bold text-emerald-800">
            Ticket confirmed — show QR at boarding
          </p>
        </div>
      )}

      <div className="p-3.5 flex items-center justify-between gap-2">
        <div
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-bold uppercase tracking-wider ${statusMeta.text}`}
        >
          <span className={`h-1.5 w-1.5 rounded-full ${statusMeta.dot}`} />
          {statusMeta.label}
        </div>
        {isFull ? (
          <button
            onClick={onFindLocal}
            className="flex items-center gap-1.5 bg-stone-100 text-stone-800 px-3.5 py-2 min-h-[44px] rounded-xl text-xs font-bold hover:bg-stone-200 transition-colors active:scale-95"
          >
            <Car size={14} /> Find Local Ride
          </button>
        ) : canBuyTicket ? (
          <button
            onClick={() => onBuy(o)}
            className="flex items-center gap-1.5 bg-terracotta text-white px-4 py-2 min-h-[44px] rounded-xl text-xs font-bold shadow-xs hover:bg-terracotta/90 transition-all active:scale-95"
          >
            <Ticket size={14} /> {purchased ? "Buy Again" : "Buy Ticket"}
          </button>
        ) : (
          <a
            href={`tel:${o.contact}`}
            className="flex items-center gap-1.5 bg-terracotta text-white px-4 py-2 min-h-[44px] rounded-xl text-xs font-bold shadow-xs hover:bg-terracotta/90 transition-all active:scale-95"
          >
            <Phone size={14} /> Request Ride
          </a>
        )}
      </div>
    </div>
  );
}

// ── Flight card ───────────────────────────────────────────────────────
function FlightCard({
  o,
  purchased,
  onBuy,
  onFindLocal,
}: {
  o: FlightOption;
  purchased: boolean;
  onBuy: (o: FlightOption) => void;
  onFindLocal: () => void;
}) {
  const statusMeta = {
    scheduled: {
      dot: "bg-emerald-500",
      text: "text-emerald-700 bg-emerald-50 border-emerald-200",
      label: `Scheduled · ${o.scheduledDeparture}`,
    },
    boarding: {
      dot: "bg-blue-500",
      text: "text-blue-700 bg-blue-50 border-blue-200",
      label: "Boarding",
    },
    delayed: {
      dot: "bg-amber-500",
      text: "text-amber-800 bg-amber-50 border-amber-200",
      label: `Delayed · ${o.cancellationReason || ""}`.replace(/ · $/, "").trim() || "Delayed",
    },
    cancelled: {
      dot: "bg-red-500",
      text: "text-red-700 bg-red-50 border-red-200",
      label: `Cancelled · ${o.cancellationReason || ""}`.replace(/ · $/, "").trim() || "Cancelled",
    },
    weather_hold: {
      dot: "bg-amber-500",
      text: "text-amber-800 bg-amber-50 border-amber-200",
      label: "Weather hold",
    },
  }[o.status];
  const canBuy = o.status === "scheduled" || o.status === "boarding";

  return (
    <div className="rounded-card bg-white shadow-card border border-stone-200/80 overflow-hidden hover:shadow-card-md transition-all">
      <div className="p-4 border-b border-stone-100 flex gap-3.5 items-start">
        <div className="h-11 w-11 rounded-xl bg-blue-50/80 border border-blue-100 flex items-center justify-center shrink-0 text-blue-600">
          <Plane size={22} strokeWidth={1.75} />
        </div>
        <div className="flex-1 min-w-0 pt-0.5">
          <div className="flex justify-between items-start gap-2 mb-0.5">
            <h3 className="font-bold text-stone-900 leading-tight">
              {o.airline}{" "}
              <span className="text-stone-500 font-medium text-xs">· {o.flightNumber}</span>
            </h3>
            <span className="text-sm font-bold text-terracotta whitespace-nowrap">
              {formatPrice(o)}
            </span>
          </div>
          <p className="text-xs font-medium text-stone-500">Domestic Flight</p>
        </div>
      </div>

      <div className="px-4 py-3 bg-stone-50/70 grid grid-cols-3 gap-y-2.5 gap-x-3 text-xs border-b border-stone-100">
        <div>
          <p className="text-stone-500 font-medium mb-0.5">Origin</p>
          <p className="font-bold text-stone-800">{o.route.from}</p>
        </div>
        <div>
          <p className="text-stone-500 font-medium mb-0.5">Destination</p>
          <p className="font-bold text-stone-800">{o.route.to}</p>
        </div>
        <div>
          <p className="text-stone-500 font-medium mb-0.5 flex items-center gap-1">
            <CalendarClock size={11} /> Departure
          </p>
          <p className="font-bold text-stone-800">{o.scheduledDeparture}</p>
        </div>
      </div>

      {(o.route.to.includes("Lukla") ||
        o.route.to.includes("LUA") ||
        o.route.to.includes("JMO")) && (
        <div className="px-4 pt-3 flex items-center justify-between">
          <span className="text-xs font-bold text-stone-500">Destination Elevation:</span>
          <AltitudeAdvisoryBadge
            altitudeMeters={o.route.to.includes("JMO") ? 2743 : 2860}
            locationName={o.route.to}
            size="sm"
          />
        </div>
      )}

      {o.note && (
        <div className="mx-4 mt-3 flex gap-2 rounded-xl bg-amber-50 border border-amber-200/80 p-2.5">
          <AlertTriangle size={14} className="text-amber-600 shrink-0 mt-0.5" />
          <p className="text-xs leading-snug font-medium text-amber-900">{o.note}</p>
        </div>
      )}

      {purchased && (
        <div className="mx-4 mt-3 flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200/80 px-3 py-2">
          <CheckCircle2 size={15} className="text-emerald-600 shrink-0" />
          <p className="text-xs font-bold text-emerald-800">
            E-ticket confirmed — check in 60 min before departure
          </p>
        </div>
      )}

      <div className="p-3.5 flex items-center justify-between gap-3">
        <div
          className={`inline-flex min-w-0 items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-bold uppercase tracking-wider ${statusMeta.text}`}
        >
          <span className={`h-1.5 w-1.5 rounded-full ${statusMeta.dot} shrink-0`} />
          <span className="break-words">{statusMeta.label}</span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {o.officePhone && (
            <a
              href={`tel:${o.officePhone}`}
              title="Call airline office"
              aria-label="Call airline office"
              className="flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-xl bg-stone-100 px-3 py-2 text-xs font-bold text-stone-700 hover:bg-stone-200 transition-colors"
            >
              <Phone size={13} />
            </a>
          )}
          {canBuy ? (
            <button
              onClick={() => onBuy(o)}
              className="flex items-center gap-1.5 px-4 py-2 min-h-[44px] rounded-xl text-xs font-bold shadow-xs transition-all bg-terracotta text-white hover:bg-terracotta/90 active:scale-95"
            >
              <Ticket size={13} /> {purchased ? "Buy Again" : "Buy Ticket"}
            </button>
          ) : (
            <button
              onClick={onFindLocal}
              className="flex items-center gap-1.5 px-4 py-2 min-h-[44px] rounded-xl text-xs font-bold shadow-xs transition-all bg-stone-100 text-stone-800 hover:bg-stone-200 active:scale-95"
            >
              <Car size={13} /> Try Local Vehicles
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Trek card ─────────────────────────────────────────────────────────
function TrekCard({ o }: { o: TrekOption }) {
  const diffMeta = {
    easy: { bg: "bg-green-50", text: "text-green-700", label: "Easy" },
    moderate: { bg: "bg-amber-50", text: "text-amber-700", label: "Moderate" },
    hard: { bg: "bg-red-50", text: "text-red-700", label: "Hard" },
  }[o.difficulty];

  return (
    <div className="rounded-card bg-white shadow-card border border-stone-100 overflow-hidden hover:shadow-card-md transition-shadow">
      <div className="p-4 border-b border-stone-50 flex gap-4 items-start">
        <div className="h-12 w-12 rounded-xl bg-stone-50 flex items-center justify-center shrink-0 text-pine">
          <Footprints size={24} strokeWidth={1.5} />
        </div>
        <div className="flex-1 min-w-0 pt-0.5">
          <div className="flex justify-between items-start gap-2 mb-1">
            <p className="font-bold text-stone-900 leading-tight">
              {o.route.from} → {o.route.to}
            </p>
            <span
              className={`text-xs font-bold uppercase px-2 py-0.5 rounded-full ${diffMeta.bg} ${diffMeta.text}`}
            >
              {diffMeta.label}
            </span>
          </div>
          <p className="text-xs font-medium text-stone-500">{o.operator}</p>
        </div>
      </div>
      <div className="px-4 py-3 bg-stone-50/50 grid grid-cols-3 gap-x-3 text-xs">
        <div>
          <p className="text-stone-500 mb-0.5">Distance</p>
          <p className="font-semibold text-stone-800">{o.distanceKm} km</p>
        </div>
        <div>
          <p className="text-stone-500 mb-0.5">Elevation</p>
          <p className="font-semibold text-stone-800">+{o.elevationGainM} m</p>
        </div>
        <div>
          <p className="text-stone-500 mb-0.5">Days</p>
          <p className="font-semibold text-stone-800">{o.estimatedDays}</p>
        </div>
      </div>
      {(o.route.to.includes("Poon Hill") || o.elevationGainM >= 1000) && (
        <div className="px-4 py-2 border-t border-stone-100 bg-stone-50/30 flex items-center justify-between">
          <span className="text-xs font-bold text-stone-500">Max Altitude Profile:</span>
          <AltitudeAdvisoryBadge
            altitudeMeters={o.route.to.includes("Poon Hill") ? 3210 : 1940 + o.elevationGainM}
            locationName={o.route.to}
            size="sm"
          />
        </div>
      )}
    </div>
  );
}

export function TransportView() {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [tab, setTab] = useState<FilterTab>("all");
  const [isSearchingRoute, setIsSearchingRoute] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [routePoints, setRoutePoints] = useState<{ lat: number; lng: number }[] | null>(null);
  const [routeDistanceMeters, setRouteDistanceMeters] = useState(0);
  const [routeDurationSeconds, setRouteDurationSeconds] = useState(0);
  const [mapLoaded, setMapLoaded] = useState(false);
  const mapRef = useRef<MapRef | null>(null);
  const [buying, setBuying] = useState<Bookable | null>(null);
  const [purchasedIds, setPurchasedIds] = useState<Set<string>>(new Set());
  const [localNotice, setLocalNotice] = useState<string | null>(null);

  const findLocalAlternatives = useCallback(() => {
    setTab("road");
    setLocalNotice("Showing local road alternatives below.");
    if (typeof window !== "undefined")
      window.scrollTo({
        top: window.innerHeight * 0.4,
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
      });
  }, []);

  const mapLoadError: string | null = null;

  const filtered = useMemo(() => {
    const f = from.trim().toLowerCase();
    const t = to.trim().toLowerCase();
    return transportOptions.filter((o) => {
      if (tab !== "all" && modeGroup(o.mode) !== tab) return false;
      const routeStr = `${o.route.from} ${o.route.to}`.toLowerCase();
      if (f && !routeStr.includes(f)) return false;
      if (t && !routeStr.includes(t)) return false;
      return true;
    });
  }, [from, to, tab]);

  const counts = useMemo(() => {
    const c: Record<FilterTab, number> = {
      all: transportOptions.length,
      road: 0,
      flight: 0,
      trek: 0,
    };
    transportOptions.forEach((o) => {
      c[modeGroup(o.mode)]++;
    });
    return c;
  }, []);

  async function searchRoute() {
    if (!from || !to) return;
    setRoutePoints(null);
    setRouteError(null);
    setIsSearchingRoute(true);
    try {
      const [originRes, destRes] = await Promise.all([
        forwardGeocode({ data: { query: from } }),
        forwardGeocode({ data: { query: to } }),
      ]);
      if (originRes.error || !originRes.point) {
        setRouteError(`Could not find "${from}".`);
        return;
      }
      if (destRes.error || !destRes.point) {
        setRouteError(`Could not find "${to}".`);
        return;
      }
      const res = await computeRoute({
        data: {
          origin: originRes.point,
          destination: destRes.point,
          travelMode: "DRIVE",
        },
      });
      if (res.error || !res.route) {
        setRouteError(res.error ?? "No route found.");
        return;
      }
      setRoutePoints(decodePolyline(res.route.encodedPolyline));
      setRouteDistanceMeters(res.route.distanceMeters);
      setRouteDurationSeconds(res.route.durationSeconds);
    } catch (e) {
      setRouteError(e instanceof Error ? e.message : "Route failed");
    } finally {
      setIsSearchingRoute(false);
    }
  }

  function swapLocations() {
    setFrom(to);
    setTo(from);
    setRoutePoints(null);
    setRouteError(null);
  }

  return (
    <div className="min-h-dvh bg-background pb-28 pt-4">
      <div className="px-4 md:px-8">
        <PageHeader
          title="Transit & Route"
          description="Road, air, and trekking options."
          icon={<Bus size={18} />}
          className="mb-6"
        />
      </div>

      <a
        href="/map?view=journey"
        className="mx-4 md:mx-8 mb-4 flex items-center justify-between gap-3 rounded-2xl border border-terracotta/30 bg-terracotta/5 px-4 py-3 hover:bg-terracotta/10 transition-colors"
      >
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-widest text-terracotta">
            Mock journey
          </p>
          <p className="text-sm font-bold text-stone-900 break-words">
            Tribhuvan Airport → Ghandruk
          </p>
          <p className="text-xs text-stone-500 break-words">
            See all 5 transport legs in order on the map
          </p>
        </div>
        <span className="shrink-0 inline-flex items-center gap-1 text-xs font-bold text-terracotta">
          <span>Open map</span>
          <ChevronRight size={13} />
        </span>
      </a>

      {/* Search */}
      <div className="mx-4 md:mx-8 bg-card rounded-card shadow-card border border-border p-4 mb-4 relative">
        <div className="absolute left-7 top-9 bottom-16 w-0.5 bg-border rounded-full" />
        <div className="flex gap-3 mb-3 relative z-10">
          <div className="mt-2 text-muted-foreground shrink-0">
            <div className="h-3 w-3 rounded-full border-2 border-current bg-card" />
          </div>
          <div className="flex-1">
            <input
              type="text"
              aria-label="From location"
              placeholder="From (e.g. Kathmandu)"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="w-full min-h-[44px] text-sm font-semibold text-foreground placeholder:text-muted-foreground outline-none border-b-2 border-border focus:border-terracotta focus-visible:ring-2 focus-visible:ring-terracotta/30 transition-colors bg-transparent rounded-t-md"
            />
          </div>
        </div>
        <div className="flex gap-3 relative z-10 mb-4">
          <div className="mt-2 text-terracotta shrink-0">
            <MapPin size={14} className="fill-current" />
          </div>
          <div className="flex-1">
            <input
              type="text"
              aria-label="To location"
              placeholder="To (e.g. Pokhara)"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && searchRoute()}
              className="w-full min-h-[44px] text-sm font-semibold text-foreground placeholder:text-muted-foreground outline-none border-b-2 border-border focus:border-terracotta focus-visible:ring-2 focus-visible:ring-terracotta/30 transition-colors bg-transparent rounded-t-md"
            />
          </div>
        </div>
        <div className="flex justify-between items-center z-10 relative">
          <button
            onClick={swapLocations}
            aria-label="Swap origin and destination"
            className="h-11 w-11 bg-stone-50 rounded-full grid place-items-center text-stone-500 hover:bg-stone-100 hover:text-stone-900 transition-colors shadow-sm border border-stone-100"
          >
            <ArrowRightLeft size={16} className="rotate-90" />
          </button>
          <button
            onClick={searchRoute}
            disabled={!from || !to || isSearchingRoute}
            className="flex items-center gap-2 bg-terracotta text-white px-5 py-2.5 min-h-[44px] rounded-xl text-sm font-bold shadow-sm hover:bg-terracotta/90 transition-colors disabled:opacity-50"
          >
            <Search size={16} /> Get Directions
          </button>
        </div>
      </div>

      {/* Map */}
      {(isSearchingRoute || routePoints || routeError) && (
        <div
          className="mx-4 md:mx-8 mb-6 rounded-card overflow-hidden shadow-card-md border border-stone-100 bg-stone-100 h-[300px] md:h-[400px] relative"
          role="region"
          aria-label="Route map"
        >
          {mapLoadError ? (
            <div className="absolute inset-0 flex items-center justify-center bg-stone-50 p-6 text-center">
              <div>
                <p className="text-sm font-bold text-stone-800">Map unavailable</p>
                <p className="mt-1 text-xs text-stone-500">{mapLoadError}</p>
              </div>
            </div>
          ) : (
            <>
              <Map
                ref={mapRef}
                initialViewState={{
                  latitude: defaultCenter.lat,
                  longitude: defaultCenter.lng,
                  zoom: 7,
                }}
                mapStyle={MAP_STYLE_LIGHT}
                style={mapContainerStyle}
                onLoad={() => setMapLoaded(true)}
              >
                {routePoints && routePoints.length > 1 && (
                  <Source
                    id="route"
                    type="geojson"
                    data={{
                      type: "Feature",
                      properties: {},
                      geometry: {
                        type: "LineString",
                        coordinates: routePoints.map((p) => [p.lng, p.lat]),
                      },
                    }}
                  >
                    <Layer
                      id="route-line"
                      type="line"
                      paint={{ "line-color": "#3b82f6", "line-width": 4 }}
                    />
                  </Source>
                )}
              </Map>
              {!mapLoaded && (
                <div className="absolute inset-0 flex items-center justify-center bg-stone-50">
                  <p className="text-xs font-semibold text-stone-500 animate-pulse">
                    Loading Map...
                  </p>
                </div>
              )}
            </>
          )}
          {routeError && (
            <div className="absolute bottom-4 left-4 right-4 z-10 rounded-xl border border-red-100 bg-white/95 p-3 text-xs font-semibold text-red-700 shadow-float">
              {routeError}
            </div>
          )}
          {routePoints && routePoints.length > 0 && (
            <div className="absolute bottom-4 left-4 right-4 bg-white/95 backdrop-blur-sm rounded-xl p-3 shadow-float border border-stone-100 flex items-center justify-between z-10">
              <div>
                <p className="text-xs font-bold text-stone-500 uppercase">Estimated Drive</p>
                <p className="text-sm font-bold text-stone-900">
                  {formatDistance(routeDistanceMeters)} • {formatDuration(routeDurationSeconds)}
                </p>
              </div>
              <div className="text-pine">
                <CarFront size={20} />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Mode tabs */}
      <div className="px-4 md:px-8 mb-5">
        <div className="flex p-1 bg-stone-100 rounded-2xl border border-stone-200/80 gap-1 overflow-x-auto no-scrollbar scroll-smooth max-w-full">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`px-3.5 py-2 min-h-[44px] rounded-xl text-xs font-bold transition-all shrink-0 flex items-center gap-1.5 ${
                tab === t.id
                  ? "bg-white text-stone-900 shadow-xs"
                  : "text-stone-500 hover:text-stone-800"
              }`}
            >
              <span>{t.label}</span>
              <span
                className={`text-xs px-1.5 py-0.5 rounded-full font-semibold ${
                  tab === t.id
                    ? "bg-terracotta/10 text-terracotta font-bold"
                    : "bg-stone-200/70 text-stone-600"
                }`}
              >
                {counts[t.id]}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="px-4 md:px-8">
        <SectionHeader
          title="Available options"
          description="Compare community transport, flights, and trail segments."
        />
        <div className="space-y-4 md:space-y-0 md:grid md:grid-cols-2 md:gap-4">
          {filtered.length === 0 ? (
            <div className="text-center py-12 px-6 border-2 border-dashed border-stone-200 rounded-2xl md:col-span-2">
              <div className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-stone-100 text-stone-500 mb-4">
                <CarFront size={20} />
              </div>
              <p className="text-base font-semibold text-stone-800">
                No {tab === "all" ? "options" : tab} matching this route
              </p>
              <p className="text-sm text-stone-500 mt-1">
                {tab === "flight"
                  ? "Try airport codes like KTM ↔ PKR, BHR, LUA, or JMO."
                  : "Try a different city pair, or clear the search."}
              </p>
            </div>
          ) : (
            filtered.map((o) => {
              if (o.mode === "flight")
                return (
                  <FlightCard
                    key={o.id}
                    o={o}
                    purchased={purchasedIds.has(o.id)}
                    onBuy={setBuying}
                    onFindLocal={findLocalAlternatives}
                  />
                );
              if (o.mode === "trek") return <TrekCard key={o.id} o={o} />;
              return (
                <RoadCard
                  key={o.id}
                  o={o}
                  purchased={purchasedIds.has(o.id)}
                  onBuy={setBuying}
                  onFindLocal={findLocalAlternatives}
                />
              );
            })
          )}
        </div>
      </div>

      {localNotice && tab === "road" && (
        <div className="mx-4 md:mx-8 mt-4 flex items-start gap-3 rounded-xl bg-amber-50 p-3 border border-amber-100">
          <Info size={16} className="text-amber-600 shrink-0 mt-0.5" />
          <p className="text-xs font-medium text-amber-900 leading-snug flex-1">
            {localNotice} Private taxis and on-demand cabs are typically available on short notice.
          </p>
          <button
            onClick={() => setLocalNotice(null)}
            aria-label="Dismiss notice"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-amber-700 hover:text-amber-900"
          >
            <X size={14} />
          </button>
        </div>
      )}

      <div className="mx-4 md:mx-8 mt-8 flex items-start gap-3 rounded-xl bg-blue-50 p-4 border border-blue-100">
        <Info size={18} className="text-blue-500 shrink-0 mt-0.5" />
        <p className="text-xs font-medium text-blue-800 leading-snug">
          This prototype does not issue tickets — call the operator to reserve seats. If a route is
          full or weather-held, switch to local vehicles — community-verified taxis and on-demand
          cabs cover most corridors.
        </p>
      </div>

      <BuyTicketModal
        option={buying}
        onClose={() => setBuying(null)}
        onConfirm={(id: string) => {
          setPurchasedIds((prev) => new Set(prev).add(id));
          setBuying(null);
        }}
      />
    </div>
  );
}

// ── Buy ticket modal ──────────────────────────────────────────────────
function BuyTicketModal({
  option,
  onClose,
  onConfirm,
}: {
  option: Bookable | null;
  onClose: () => void;
  onConfirm: (id: string) => void;
}) {
  const [seats, setSeats] = useState(1);
  const [name, setName] = useState("");
  const [step, setStep] = useState<"form" | "confirmed">("form");
  const [reference, setReference] = useState("");

  useEffect(() => {
    if (option) {
      setSeats(1);
      setName("");
      setStep("form");
      setReference("");
    }
  }, [option]);

  if (!option) return null;

  // Capture the narrowed value: TypeScript does not carry parameter narrowing
  // into the `finish` closure below.
  const bookedOptionId = option.id;

  const isFlight = option.mode === "flight";
  const maxSeats =
    !isFlight && option.mode === "road_shared" && option.status === "limited"
      ? Math.max(1, option.seatsLeft ?? 4)
      : 6;
  const total = option.price * seats;
  const title = isFlight
    ? `${option.airline} · ${option.flightNumber}`
    : option.mode === "road_shared"
      ? option.iconType === "bus"
        ? "Local Bus"
        : "Shared Jeep"
      : "Private Taxi";

  // Prototype flow: no ticket is issued, so this is a local reference shown to
  // the user rather than a booking number any operator could look up.
  function confirm() {
    const code = (isFlight ? "FL" : "RD") + Math.random().toString(36).slice(2, 7).toUpperCase();
    setReference(code);
    setStep("confirmed");
  }

  // Closing from the confirmation step still records the purchase; the previous
  // auto-close timer yanked the reference away mid-read.
  function finish() {
    if (step === "confirmed") onConfirm(bookedOptionId);
    else onClose();
  }

  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open) finish();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-stone-900/50 backdrop-blur-sm animate-fade-in" />
        <Dialog.Content
          aria-describedby={undefined}
          onInteractOutside={(e) => e.preventDefault()}
          className="fixed inset-0 z-50 flex items-end md:items-center justify-center p-0 md:p-4"
        >
          <Dialog.Title className="sr-only">{title}</Dialog.Title>
          <div className="w-full md:max-w-md bg-white rounded-t-sheet md:rounded-modal shadow-tactile border border-stone-100 overflow-hidden pb-safe">
            <div className="flex items-center justify-between p-4 border-b border-stone-100">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-stone-500">
                  {isFlight ? "Flight ticket" : "Ride ticket"}
                </p>
                <p className="text-base font-bold text-stone-900 mt-0.5">{title}</p>
              </div>
              <button
                type="button"
                onClick={finish}
                className="h-11 w-11 grid place-items-center rounded-full hover:bg-stone-100 text-stone-500"
                aria-label="Close ticket"
              >
                <X size={18} />
              </button>
            </div>

            {step === "form" ? (
              <>
                <div className="p-4 space-y-4">
                  <div className="rounded-xl bg-stone-50 border border-stone-100 p-3 grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <p className="text-stone-500 font-medium mb-0.5">Route</p>
                      <p className="font-semibold text-stone-800">
                        {option.route.from} → {option.route.to}
                      </p>
                    </div>
                    <div>
                      <p className="text-stone-500 font-medium mb-0.5">Departure</p>
                      <p className="font-semibold text-stone-800">
                        {isFlight ? option.scheduledDeparture : option.departure}
                      </p>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="lead-passenger"
                      className="text-xs font-bold text-stone-700 mb-1.5 block"
                    >
                      Lead passenger
                    </label>
                    <input
                      id="lead-passenger"
                      type="text"
                      autoComplete="name"
                      placeholder="Full name as on ID"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full text-sm font-medium text-stone-900 placeholder-stone-500 outline-none px-3 py-2.5 rounded-lg border border-stone-200 focus:border-terracotta transition-colors bg-white"
                    />
                  </div>

                  <div>
                    <span className="text-xs font-bold text-stone-700 mb-1.5 block">Seats</span>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setSeats((s) => Math.max(1, s - 1))}
                        disabled={seats <= 1}
                        aria-label="Remove one seat"
                        className="h-11 w-11 grid place-items-center rounded-full bg-stone-100 hover:bg-stone-200 text-stone-700 disabled:opacity-40"
                      >
                        <Minus size={14} aria-hidden="true" />
                      </button>
                      <span
                        aria-live="polite"
                        className="text-base font-bold text-stone-900 w-6 text-center"
                      >
                        {seats}
                      </span>
                      <button
                        type="button"
                        onClick={() => setSeats((s) => Math.min(maxSeats, s + 1))}
                        disabled={seats >= maxSeats}
                        aria-label="Add one seat"
                        className="h-11 w-11 grid place-items-center rounded-full bg-stone-100 hover:bg-stone-200 text-stone-700 disabled:opacity-40"
                      >
                        <Plus size={14} aria-hidden="true" />
                      </button>
                      <span className="text-xs font-medium text-stone-500 ml-1">
                        {maxSeats} max available
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between rounded-xl bg-stone-900 text-white p-3">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-stone-300">
                        Total
                      </p>
                      <p className="text-lg font-bold">
                        {total.toLocaleString()} {option.priceUnit}
                      </p>
                    </div>
                    <p className="text-xs text-stone-300">
                      {seats} × {option.price.toLocaleString()}
                    </p>
                  </div>
                </div>

                <div className="p-4 border-t border-stone-100 flex gap-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="flex-1 py-2.5 min-h-[44px] rounded-lg text-sm font-bold bg-stone-100 text-stone-700 hover:bg-stone-200"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={!name.trim()}
                    onClick={confirm}
                    className="flex-1 py-2.5 min-h-[44px] rounded-lg text-sm font-bold bg-terracotta text-white hover:opacity-90 disabled:opacity-50"
                  >
                    Reserve seats
                  </button>
                </div>
              </>
            ) : (
              <div className="p-6 text-center">
                <div className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-green-100 text-green-600 mb-3">
                  <CheckCircle2 size={28} />
                </div>
                <p className="text-base font-bold text-stone-900">Reservation recorded</p>
                <p className="text-xs text-stone-500 mt-1">
                  Prototype flow — no ticket was issued and nothing was charged.
                </p>
                <div className="mt-4 rounded-xl border border-dashed border-stone-300 p-4 text-left bg-stone-50">
                  <p className="text-xs font-bold uppercase tracking-wider text-stone-500">
                    Prototype reference
                  </p>
                  <p className="text-lg font-bold text-stone-900 tracking-widest mt-0.5">
                    {reference}
                  </p>
                  <p className="text-xs text-stone-600 mt-2">
                    {seats} seat{seats > 1 ? "s" : ""} · {name}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={finish}
                  className="mt-4 w-full py-3 min-h-[44px] rounded-lg text-sm font-bold bg-stone-900 text-white hover:bg-stone-800"
                >
                  Done
                </button>
              </div>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
