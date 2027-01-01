import { useState, useMemo, useEffect, useRef, useCallback } from "react";
import Map, { Marker, Source, Layer, type MapRef } from "react-map-gl/maplibre";
import type { MapLayerMouseEvent } from "react-map-gl/maplibre";
import "maplibre-gl/dist/maplibre-gl.css";
import {
  MapPin,
  Navigation,
  Loader2,
  X,
  Trash2,
  Plus,
  Crosshair,
  Compass,
  Route as RouteIcon,
} from "lucide-react";
import { pine, terracotta } from "@/lib/data/colors";
import { useGeolocationTracker } from "@/hooks/use-geolocation";
import { listCheckpoints, addCheckpoint, removeCheckpoint } from "@/lib/checkpoints";
import { reverseGeocode } from "@/lib/actions/geocode";
import { queryClient, useMutation, useQuery } from "@/hooks/use-query";
import { PlaceDetailPanel, type FocusedPlace } from "@/components/views/map/PlaceDetailPanel";
import { LocationPermissionBanner } from "@/components/views/map/LocationPermissionBanner";
import { MapSearchOverlay, type PlaceResult } from "@/components/views/map/MapSearchOverlay";
import { toast } from "@/lib/toast";
import { supabase } from "@/integrations/supabase/client";
import { journeyStages, journeyTitle, journeySubtitle, type JourneyStage } from "@/lib/journey";
import { useVisitTracker } from "@/hooks/use-visit-tracker";
import { JourneyStageList } from "@/components/views/JourneyStageList";
import { MAP_STYLE_POSITRON, ensureMapWorker } from "@/lib/maps";

ensureMapWorker();

type Checkpoint = {
  id: string;
  place_id: string | null;
  name: string;
  address: string | null;
  lat: number;
  lng: number;
  created_at: string;
};

type PendingTap = {
  lat: number;
  lng: number;
  name: string;
  address: string | null;
  placeId: string | null;
  loading: boolean;
};

const mapContainerStyle = { width: "100%", height: "100%" };
const DEFAULT_CENTER = { lat: 28.3949, lng: 84.124 }; // Nepal centroid
const EMPTY_CHECKPOINTS: Checkpoint[] = [];

// Bearing in degrees from point A to point B
function bearing(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const toDeg = (r: number) => (r * 180) / Math.PI;
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const dLng = toRad(b.lng - a.lng);
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

function cardinal(deg: number) {
  const dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  return dirs[Math.round(deg / 45) % 8];
}

function CirclePin({ color, scale, ring }: { color: string; scale: number; ring?: string }) {
  return (
    <div
      style={{
        width: scale * 2,
        height: scale * 2,
        borderRadius: "50%",
        background: color,
        border: `2px solid ${ring ?? "#ffffff"}`,
        boxShadow: "0 1px 3px rgba(0,0,0,0.3)",
      }}
    />
  );
}

function NumberedPin({ n, color, scale }: { n: number; color: string; scale: number }) {
  return (
    <div
      style={{
        width: scale * 2,
        height: scale * 2,
        borderRadius: "50%",
        background: color,
        border: "2px solid #ffffff",
        color: "#ffffff",
        fontSize: 11,
        fontWeight: 700,
        display: "grid",
        placeItems: "center",
        boxShadow: "0 1px 3px rgba(0,0,0,0.3)",
      }}
    >
      {n}
    </div>
  );
}

function toLineFeature(points: { lat: number; lng: number }[]) {
  return {
    type: "Feature" as const,
    properties: {},
    geometry: {
      type: "LineString" as const,
      coordinates: points.map((p) => [p.lng, p.lat]),
    },
  };
}

export function FootprintMap({ defaultView = "pins" }: { defaultView?: "pins" | "journey" } = {}) {
  const mapRef = useRef<MapRef | null>(null);
  const [mapLoaded, setMapLoaded] = useState(false);
  const fittedRef = useRef(false);
  const journeyFittedRef = useRef(false);
  const tapRequestRef = useRef(0);

  const [viewMode, setViewMode] = useState<"pins" | "journey">(defaultView);
  const [activeStageId, setActiveStageId] = useState<string | null>(null);
  const { hasVisited, markVisited, resetVisits } = useVisitTracker();
  const [showDemoMenu, setShowDemoMenu] = useState(false);

  const [selectedPlace, setSelectedPlace] = useState<PlaceResult | null>(null);
  const [activeCheckpointId, setActiveCheckpointId] = useState<string | null>(null);
  const [tapMode, setTapMode] = useState(false);
  const [pendingTap, setPendingTap] = useState<PendingTap | null>(null);

  const listCheckpointsFn = listCheckpoints;
  const addCheckpointFn = addCheckpoint;
  const removeCheckpointFn = removeCheckpoint;
  const reverseGeocodeFn = reverseGeocode;

  const mapLoadError: string | null = null;

  const {
    location,
    permissionDenied,
    retry: retryLocation,
    simulateLocation,
  } = useGeolocationTracker();
  const [permBannerDismissed, setPermBannerDismissed] = useState(false);

  const [isAuthed, setIsAuthed] = useState<boolean | null>(null);
  useEffect(() => {
    supabase.auth
      .getSession()
      .then(({ data }: { data: { session: import("@supabase/supabase-js").Session | null } }) =>
        setIsAuthed(!!data.session),
      );
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(
      (
        _e: import("@supabase/supabase-js").AuthChangeEvent,
        session: import("@supabase/supabase-js").Session | null,
      ) => {
        setIsAuthed(!!session);
      },
    );
    return () => subscription.unsubscribe();
  }, []);

  const checkpointsQuery = useQuery({
    queryKey: ["checkpoints"],
    queryFn: () => listCheckpointsFn(),
    enabled: isAuthed === true,
  });
  const checkpoints: Checkpoint[] = checkpointsQuery.data?.checkpoints ?? EMPTY_CHECKPOINTS;

  // Optimistic add
  const addMut = useMutation({
    mutationFn: (input: {
      placeId: string | null;
      name: string;
      address: string | null;
      lat: number;
      lng: number;
    }) => addCheckpointFn({ data: input }),
    onMutate: async (input) => {
      await queryClient.cancelQueries({ queryKey: ["checkpoints"] });
      const prev = queryClient.getQueryData<{ checkpoints: Checkpoint[] }>(["checkpoints"]);
      const optimistic: Checkpoint = {
        id: `temp-${Date.now()}`,
        place_id: input.placeId,
        name: input.name,
        address: input.address,
        lat: input.lat,
        lng: input.lng,
        created_at: new Date().toISOString(),
      };
      queryClient.setQueryData<{ checkpoints: Checkpoint[] }>(["checkpoints"], (old) => ({
        checkpoints: [optimistic, ...(old?.checkpoints ?? [])],
      }));
      return { prev };
    },
    onError: (e: Error, _v, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(["checkpoints"], ctx.prev);
      toast.error(e.message ?? "Failed to add");
    },
    onSuccess: () => {
      toast.success("Checkpoint added");
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["checkpoints"] }),
  });

  // Optimistic remove
  const removeMut = useMutation({
    mutationFn: (id: string) => removeCheckpointFn({ data: { id } }),
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: ["checkpoints"] });
      const prev = queryClient.getQueryData<{ checkpoints: Checkpoint[] }>(["checkpoints"]);
      queryClient.setQueryData<{ checkpoints: Checkpoint[] }>(["checkpoints"], (old) => ({
        checkpoints: (old?.checkpoints ?? []).filter((c) => c.id !== id),
      }));
      setActiveCheckpointId((current) => (current === id ? null : current));
      return { prev };
    },
    onError: (e: Error, _v, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(["checkpoints"], ctx.prev);
      toast.error(e.message ?? "Failed to remove");
    },
    onSuccess: () => toast.success("Checkpoint removed"),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["checkpoints"] }),
  });

  // Fit bounds when checkpoints first load
  useEffect(() => {
    if (!mapLoaded || !mapRef.current || fittedRef.current) return;
    if (checkpoints.length === 0) return;
    fittedRef.current = true;
    const lats = checkpoints.map((c) => c.lat).concat(location ? [location.lat] : []);
    const lngs = checkpoints.map((c) => c.lng).concat(location ? [location.lng] : []);
    mapRef.current.fitBounds(
      [
        [Math.min(...lngs), Math.min(...lats)],
        [Math.max(...lngs), Math.max(...lats)],
      ],
      { padding: 80 },
    );
  }, [mapLoaded, checkpoints, location]);

  // Fit bounds for the journey route when entering Journey mode
  useEffect(() => {
    if (!mapLoaded || !mapRef.current) return;
    if (viewMode !== "journey") {
      journeyFittedRef.current = false;
      return;
    }
    if (journeyFittedRef.current) return;
    journeyFittedRef.current = true;
    const lats = journeyStages.map((s) => s.lat);
    const lngs = journeyStages.map((s) => s.lng);
    mapRef.current.fitBounds(
      [
        [Math.min(...lngs), Math.min(...lats)],
        [Math.max(...lngs), Math.max(...lats)],
      ],
      { padding: 60 },
    );
  }, [mapLoaded, viewMode]);

  const pickStage = useCallback((stage: JourneyStage) => {
    setActiveStageId(stage.id);
    if (mapRef.current) {
      mapRef.current.flyTo({ center: [stage.lng, stage.lat], zoom: 11 });
    }
  }, []);

  // Split the journey polyline into "done" and "todo" segments based on visit tracker.
  const { donePath, todoPath } = useMemo(() => {
    const path = journeyStages.map((s) => ({ lat: s.lat, lng: s.lng }));
    let lastVisitedIdx = -1;
    journeyStages.forEach((s, i) => {
      if (s.spotId && hasVisited(s.spotId)) lastVisitedIdx = i;
    });
    if (lastVisitedIdx <= 0)
      return { donePath: [] as { lat: number; lng: number }[], todoPath: path };
    return {
      donePath: path.slice(0, lastVisitedIdx + 1),
      todoPath: path.slice(lastVisitedIdx),
    };
  }, [hasVisited]);

  const recenterOnUser = () => {
    if (location && mapRef.current) {
      mapRef.current.flyTo({ center: [location.lng, location.lat], zoom: 15 });
    }
  };

  const handleMapClick = useCallback(
    async (e: MapLayerMouseEvent) => {
      if (!tapMode) return;
      const { lng, lat } = e.lngLat;
      if (isAuthed !== true) {
        toast.error("Sign in to save checkpoints");
        return;
      }

      const requestId = ++tapRequestRef.current;

      setPendingTap({
        lat,
        lng,
        name: "Loading…",
        address: null,
        placeId: null,
        loading: true,
      });
      try {
        const res = await reverseGeocodeFn({ data: { lat, lng } });
        if (requestId !== tapRequestRef.current) return;
        setPendingTap({
          lat,
          lng,
          name: res.name,
          address: res.address,
          placeId: res.placeId,
          loading: false,
        });
      } catch {
        if (requestId !== tapRequestRef.current) return;
        setPendingTap({
          lat,
          lng,
          name: `Pin ${lat.toFixed(4)}, ${lng.toFixed(4)}`,
          address: null,
          placeId: null,
          loading: false,
        });
      }
    },
    [tapMode, isAuthed, reverseGeocodeFn],
  );

  const confirmPendingTap = () => {
    if (!pendingTap) return;
    addMut.mutate({
      placeId: pendingTap.placeId,
      name: pendingTap.name,
      address: pendingTap.address,
      lat: pendingTap.lat,
      lng: pendingTap.lng,
    });
    tapRequestRef.current += 1;
    setPendingTap(null);
    setTapMode(false);
  };

  const clearPendingTap = () => {
    tapRequestRef.current += 1;
    setPendingTap(null);
  };

  const addCurrentLocation = async () => {
    if (!location) {
      toast.error("Locating…");
      return;
    }
    if (isAuthed !== true) {
      toast.error("Sign in to save checkpoints");
      return;
    }
    const lat = location.lat;
    const lng = location.lng;
    let name = `My location ${lat.toFixed(4)}, ${lng.toFixed(4)}`;
    let address: string | null = null;
    let placeId: string | null = null;
    try {
      const res = await reverseGeocodeFn({ data: { lat, lng } });
      name = res.name;
      address = res.address;
      placeId = res.placeId;
    } catch {
      /* fall back */
    }
    addMut.mutate({ placeId, name, address, lat, lng });
  };

  const pickPlace = (p: PlaceResult) => {
    setSelectedPlace(p);
    setActiveCheckpointId(null);
    if (mapRef.current) {
      mapRef.current.flyTo({ center: [p.lng, p.lat], zoom: 14 });
    }
  };

  const pickCheckpoint = (c: Checkpoint) => {
    setSelectedPlace(null);
    setActiveCheckpointId(c.id);
    if (mapRef.current) {
      mapRef.current.flyTo({ center: [c.lng, c.lat], zoom: 14 });
    }
  };

  // Determine focused place for the explorer panel
  const activeCheckpoint = checkpoints.find((c) => c.id === activeCheckpointId);
  const savedMatch = selectedPlace
    ? checkpoints.find(
        (c) =>
          (selectedPlace.id && c.place_id === selectedPlace.id) ||
          (c.name === selectedPlace.name && Math.abs(c.lat - selectedPlace.lat) < 1e-5),
      )
    : null;

  const focused: FocusedPlace | null = selectedPlace
    ? {
        id: selectedPlace.id,
        name: selectedPlace.name,
        lat: selectedPlace.lat,
        lng: selectedPlace.lng,
        address: selectedPlace.address,
        placeId: selectedPlace.id,
        savedCheckpointId: savedMatch?.id ?? null,
      }
    : activeCheckpoint
      ? {
          id: activeCheckpoint.id,
          name: activeCheckpoint.name,
          lat: activeCheckpoint.lat,
          lng: activeCheckpoint.lng,
          address: activeCheckpoint.address ?? undefined,
          placeId: activeCheckpoint.place_id,
          savedCheckpointId: activeCheckpoint.id,
        }
      : null;

  // Compass: bearing from user's location to currently focused point (selected place / active checkpoint / map center)
  const compassTarget = useMemo(() => {
    if (selectedPlace)
      return { lat: selectedPlace.lat, lng: selectedPlace.lng, label: selectedPlace.name };
    if (activeCheckpoint) {
      return { lat: activeCheckpoint.lat, lng: activeCheckpoint.lng, label: activeCheckpoint.name };
    }
    return null;
  }, [selectedPlace, activeCheckpoint]);

  const compass = useMemo(() => {
    if (!location || !compassTarget) return null;
    const deg = bearing(
      { lat: location.lat, lng: location.lng },
      { lat: compassTarget.lat, lng: compassTarget.lng },
    );
    return { deg, dir: cardinal(deg), label: compassTarget.label };
  }, [location, compassTarget]);

  return (
    <div className="min-h-dvh bg-parchment pt-4 pb-28 md:py-8">
      <div className="lg:flex lg:gap-6 lg:px-8">
        <div className="lg:w-2/3">
          <div className="mx-4 md:mx-0 overflow-hidden rounded-card bg-white shadow-card-md">
            <div className="flex items-center justify-between gap-3 px-4 py-3.5 border-b border-stone-100">
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-widest text-pine mb-0.5 break-words">
                  {viewMode === "journey" ? "Mock Journey" : "My Checkpoints"}
                </p>
                <h1 className="text-h1 font-bold text-stone-900 break-words">
                  {viewMode === "journey" ? journeyTitle : "Saved Places"}
                </h1>
                {viewMode === "journey" && (
                  <p className="text-xs text-stone-600 mt-0.5 break-words">{journeySubtitle}</p>
                )}
              </div>
              <div className="flex items-center gap-1 shrink-0 rounded-full bg-stone-100 p-1">
                <button
                  type="button"
                  onClick={() => setViewMode("journey")}
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-2 min-h-[44px] text-xs font-bold transition-colors ${
                    viewMode === "journey"
                      ? "bg-white text-terracotta shadow-sm"
                      : "text-stone-600 hover:text-stone-800"
                  }`}
                  aria-pressed={viewMode === "journey"}
                >
                  <RouteIcon size={12} />
                  Journey
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("pins")}
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-2 min-h-[44px] text-xs font-bold transition-colors ${
                    viewMode === "pins"
                      ? "bg-white text-terracotta shadow-sm"
                      : "text-stone-600 hover:text-stone-800"
                  }`}
                  aria-pressed={viewMode === "pins"}
                >
                  <MapPin size={12} />
                  Pins
                </button>
              </div>
            </div>

            <div
              role="region"
              aria-label="Footprint map"
              className="relative h-[min(52dvh,360px)] xs:h-[min(52dvh,400px)] sm:h-[420px] lg:h-[500px] bg-stone-100 overflow-hidden"
            >
              {permissionDenied && !permBannerDismissed && (
                <LocationPermissionBanner
                  onRetry={() => {
                    retryLocation();
                    toast.message("Requesting location…");
                  }}
                  onDismiss={() => setPermBannerDismissed(true)}
                />
              )}
              {mapLoadError ? (
                <div className="absolute inset-0 flex items-center justify-center bg-stone-50 p-6 text-center">
                  <div>
                    <p className="text-sm font-bold text-stone-800">Map unavailable</p>
                    <p className="mt-1 text-xs text-stone-600">{mapLoadError}</p>
                  </div>
                </div>
              ) : (
                <>
                  <Map
                    ref={mapRef}
                    initialViewState={{
                      latitude: DEFAULT_CENTER.lat,
                      longitude: DEFAULT_CENTER.lng,
                      zoom: 5,
                    }}
                    mapStyle={MAP_STYLE_POSITRON}
                    style={mapContainerStyle}
                    onClick={handleMapClick}
                    onLoad={() => setMapLoaded(true)}
                    onError={(e) => {
                      // Transient tile fetch failures (e.g., aborted tile requests during fast zoom/pan
                      // or intermittent network drops) are automatically retried by MapLibre.
                      const err = e.error as Error & { status?: number };
                      const isTransient =
                        err?.message?.includes("Failed to fetch") || err?.status === 0;
                      if (isTransient) {
                        console.warn("Map tile transient notice (retrying):", err?.message);
                        return;
                      }
                      console.error("Map rendering error:", err);
                    }}
                  >
                    {viewMode === "journey" && todoPath.length > 1 && (
                      <Source id="journey-todo" type="geojson" data={toLineFeature(todoPath)}>
                        <Layer
                          id="journey-todo-line"
                          type="line"
                          paint={{
                            "line-color": pine,
                            "line-width": 4,
                            "line-dasharray": [2, 2],
                          }}
                        />
                      </Source>
                    )}
                    {viewMode === "journey" && donePath.length > 1 && (
                      <Source id="journey-done" type="geojson" data={toLineFeature(donePath)}>
                        <Layer
                          id="journey-done-line"
                          type="line"
                          paint={{ "line-color": terracotta, "line-width": 5 }}
                        />
                      </Source>
                    )}

                    {viewMode === "journey" &&
                      journeyStages.map((s) => {
                        const visited = s.spotId ? hasVisited(s.spotId) : false;
                        const active = activeStageId === s.id;
                        return (
                          <Marker
                            key={s.id}
                            longitude={s.lng}
                            latitude={s.lat}
                            anchor="center"
                            onClick={() => pickStage(s)}
                          >
                            <button
                              type="button"
                              aria-label={`Checkpoint ${s.order}: ${s.name}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                pickStage(s);
                              }}
                              className="grid h-11 w-11 cursor-pointer place-items-center rounded-full"
                            >
                              <NumberedPin
                                n={s.order}
                                color={active ? terracotta : visited ? terracotta : pine}
                                scale={active ? 7.5 : 6}
                              />
                            </button>
                          </Marker>
                        );
                      })}

                    {viewMode === "pins" &&
                      checkpoints.map((c) => (
                        <Marker
                          key={c.id}
                          longitude={c.lng}
                          latitude={c.lat}
                          anchor="center"
                          onClick={() => pickCheckpoint(c)}
                        >
                          <button
                            type="button"
                            aria-label={`Saved place: ${c.name}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              pickCheckpoint(c);
                            }}
                            className="grid h-11 w-11 cursor-pointer place-items-center rounded-full"
                          >
                            <CirclePin
                              color={activeCheckpointId === c.id ? terracotta : pine}
                              scale={activeCheckpointId === c.id ? 6.5 : 5}
                            />
                          </button>
                        </Marker>
                      ))}

                    {location && (
                      <Marker longitude={location.lng} latitude={location.lat} anchor="center">
                        <CirclePin color="#3b82f6" scale={4} />
                      </Marker>
                    )}

                    {selectedPlace && (
                      <Marker
                        longitude={selectedPlace.lng}
                        latitude={selectedPlace.lat}
                        anchor="center"
                      >
                        <CirclePin color="#7c3aed" scale={5.5} />
                      </Marker>
                    )}

                    {pendingTap && (
                      <Marker longitude={pendingTap.lng} latitude={pendingTap.lat} anchor="center">
                        <CirclePin color={terracotta} scale={4} ring={terracotta} />
                      </Marker>
                    )}
                  </Map>

                  {!mapLoaded && (
                    <div className="absolute inset-0 flex items-center justify-center bg-stone-50">
                      <p className="text-xs font-semibold text-stone-600 animate-pulse">
                        Loading Map...
                      </p>
                    </div>
                  )}

                  <MapSearchOverlay location={location} onPlaceSelected={pickPlace} />

                  {tapMode && !pendingTap && (
                    <div className="absolute top-20 left-3 z-20 pointer-events-none">
                      <p className="rounded-full bg-terracotta/95 text-white text-xs font-bold uppercase tracking-wider px-3 py-1.5 inline-flex items-center gap-1.5 shadow-card-md pointer-events-auto">
                        <Crosshair size={12} /> Tap map to drop pin
                      </p>
                    </div>
                  )}

                  {/* Demo controls (dev only): simulated visits must not ship to production */}
                  {process.env.NODE_ENV === "development" && (
                    <div className="absolute bottom-4 left-3 z-20">
                      <button
                        type="button"
                        onClick={() => setShowDemoMenu(!showDemoMenu)}
                        className="flex items-center gap-1.5 rounded-full bg-stone-900 text-white text-xs font-bold px-3 min-h-[44px] shadow-card-md hover:bg-stone-800 transition-colors"
                      >
                        Demo Navigation
                      </button>
                      {showDemoMenu && (
                        <div className="mt-2 w-56 rounded-2xl bg-white shadow-card-md border border-stone-100 overflow-hidden flex flex-col">
                          <div className="bg-stone-100 px-3 py-2 border-b border-stone-200 flex justify-between items-center">
                            <span className="text-xs font-bold text-stone-600 uppercase tracking-wider">
                              Teleport & Visit
                            </span>
                            <button
                              onClick={() => {
                                resetVisits();
                                toast.success("Visits reset");
                              }}
                              className="text-xs text-terracotta hover:underline font-bold"
                            >
                              Reset
                            </button>
                          </div>
                          <div className="max-h-56 overflow-y-auto p-1.5 space-y-1">
                            {journeyStages.map((stage) => (
                              <button
                                key={stage.id}
                                type="button"
                                onClick={() => {
                                  simulateLocation(stage.lat, stage.lng);
                                  if (stage.spotId) {
                                    markVisited(stage.spotId);
                                    toast.success(`Visited ${stage.name}`);
                                  }
                                  mapRef.current?.flyTo({ center: [stage.lng, stage.lat] });
                                  setShowDemoMenu(false);
                                }}
                                className="w-full min-h-11 text-left px-2.5 py-2 rounded-md hover:bg-stone-50 text-xs font-semibold text-stone-700 truncate"
                              >
                                {stage.name}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Compass badge */}
                  {compass && (
                    <div className="absolute top-16 right-3 z-10 flex items-center gap-2 rounded-full bg-white/95 px-3 py-1.5 shadow-card-md">
                      <Compass
                        size={14}
                        className="text-pine"
                        style={{ transform: `rotate(${compass.deg}deg)` }}
                      />
                      <span className="text-xs font-bold text-stone-800">{compass.dir}</span>
                    </div>
                  )}

                  {/* Pending tap confirm popover */}
                  {pendingTap && (
                    <div className="absolute bottom-24 md:bottom-4 left-3 right-3 z-30 mx-auto max-w-sm rounded-2xl bg-white shadow-float border border-stone-200 p-3.5">
                      <div className="flex items-start gap-2">
                        <MapPin size={16} className="text-terracotta shrink-0 mt-0.5" />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-stone-900 truncate">
                            {pendingTap.loading ? "Locating…" : pendingTap.name}
                          </p>
                          {pendingTap.address && (
                            <p className="text-xs text-stone-600 truncate">{pendingTap.address}</p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={clearPendingTap}
                          className="shrink-0 grid h-11 w-11 place-items-center text-stone-600 hover:text-stone-700"
                          aria-label="Cancel"
                        >
                          <X size={14} />
                        </button>
                      </div>
                      <div className="mt-2 flex gap-2">
                        <button
                          type="button"
                          onClick={confirmPendingTap}
                          disabled={pendingTap.loading}
                          className="flex-1 rounded-full bg-pine text-white text-xs font-bold py-2 min-h-[44px] hover:bg-pine/90 disabled:opacity-60 inline-flex items-center justify-center gap-1.5"
                        >
                          <Plus size={12} /> Add checkpoint
                        </button>
                        <button
                          type="button"
                          onClick={clearPendingTap}
                          className="rounded-full bg-stone-100 text-stone-700 text-xs font-bold py-2 min-h-[44px] px-3 hover:bg-stone-200"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Floating action buttons */}
                  {!pendingTap && (
                    <div className="absolute bottom-20 md:bottom-4 right-4 z-10 flex flex-col gap-2 items-end">
                      <button
                        type="button"
                        onClick={() => {
                          setTapMode((v) => !v);
                          clearPendingTap();
                        }}
                        className={`flex items-center gap-1.5 rounded-full px-3 py-2 min-h-[44px] text-xs font-bold shadow-card-md transition-colors ${
                          tapMode
                            ? "bg-terracotta text-white hover:bg-terracotta/90"
                            : "bg-white text-stone-800 hover:bg-stone-50"
                        }`}
                        aria-pressed={tapMode}
                      >
                        <Crosshair size={14} />
                        {tapMode ? "Tap on map" : "Pin a spot"}
                      </button>
                      {location && (
                        <button
                          type="button"
                          onClick={addCurrentLocation}
                          disabled={addMut.isPending}
                          className="flex items-center gap-1.5 rounded-full bg-pine text-white px-3 py-2 min-h-[44px] text-xs font-bold shadow-card-md hover:bg-pine/90 disabled:opacity-60"
                        >
                          <Plus size={14} /> Pin my location
                        </button>
                      )}
                      {location && (
                        <button
                          type="button"
                          onClick={recenterOnUser}
                          className="flex items-center gap-1.5 rounded-full bg-white px-3 py-2 min-h-[44px] text-xs font-bold text-stone-800 shadow-card-md hover:bg-stone-50"
                        >
                          <Navigation size={14} className="text-blue-500" />
                          Recenter
                        </button>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>

        <div className="lg:w-1/3">
          <div className="mx-4 mt-6 lg:mx-0 lg:mt-0">
            <h3 className="text-xs font-bold uppercase tracking-wider text-stone-600 mb-3">
              {viewMode === "journey" ? "Journey Stages" : "Your Checkpoints"}
            </h3>
            {viewMode === "journey" ? (
              <JourneyStageList activeStageId={activeStageId} onPickStage={pickStage} />
            ) : checkpointsQuery.isLoading ? (
              <div className="flex items-center gap-2 text-stone-600 text-sm">
                <Loader2 size={14} className="animate-spin" /> Loading…
              </div>
            ) : checkpoints.length === 0 ? (
              <div className="rounded-card border border-dashed border-stone-200 bg-white p-5 text-center">
                <MapPin size={20} className="mx-auto text-stone-300 mb-2" />
                <p className="text-sm font-semibold text-stone-700">No checkpoints yet</p>
                <p className="text-xs text-stone-600 mt-1">
                  Tap <span className="font-semibold">Pin a spot</span> then tap the map, or use{" "}
                  <span className="font-semibold">Pin my location</span>.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {checkpoints.map((c, i) => (
                  <div
                    key={c.id}
                    className={`flex items-center gap-3 rounded-card px-4 py-3 border transition-colors ${
                      activeCheckpointId === c.id
                        ? "bg-terracotta-tint border-terracotta/20"
                        : "bg-white border-stone-100"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => pickCheckpoint(c)}
                      className="flex min-h-11 items-center gap-3 flex-1 min-w-0 text-left"
                    >
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                          activeCheckpointId === c.id
                            ? "bg-terracotta text-white"
                            : "bg-stone-100 text-stone-600"
                        }`}
                      >
                        {i + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p
                          className={`text-sm font-semibold leading-none truncate ${
                            activeCheckpointId === c.id ? "text-terracotta" : "text-stone-800"
                          }`}
                        >
                          {c.name}
                        </p>
                        {c.address && (
                          <p className="text-xs text-stone-600 mt-0.5 truncate">{c.address}</p>
                        )}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => removeMut.mutate(c.id)}
                      disabled={removeMut.isPending}
                      className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-stone-600 hover:text-red-600 hover:bg-red-50 disabled:opacity-50"
                      aria-label={`Remove ${c.name}`}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Place explorer panel: driven by selected search result or active checkpoint */}
      {focused ? (
        <div className="md:px-8">
          <PlaceDetailPanel place={focused} />
        </div>
      ) : checkpoints.length === 0 && !checkpointsQuery.isLoading ? (
        <div className="md:px-8">
          <div className="mt-6 mx-4 md:mx-0 rounded-2xl bg-white border border-stone-100 p-6 text-center">
            <Plus size={20} className="mx-auto text-stone-300 mb-2" />
            <p className="text-sm font-semibold text-stone-700">Start exploring</p>
            <p className="text-xs text-stone-600 mt-1 max-w-xs mx-auto">
              Search for a place, tap anywhere on the map, or pin your current location, then
              explore topography, culture, food, and nearby spots.
            </p>
          </div>
        </div>
      ) : null}
    </div>
  );
}
