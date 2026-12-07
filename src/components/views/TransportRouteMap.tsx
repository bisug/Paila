"use client";

import Map, { Source, Layer } from "react-map-gl/maplibre";
import "maplibre-gl/dist/maplibre-gl.css";
import { MAP_STYLE_LIGHT, ensureMapWorker } from "@/lib/maps";

ensureMapWorker();

export function TransportRouteMap({
  center,
  coordinates,
  onLoad,
}: {
  center: { lat: number; lng: number };
  coordinates: [number, number][] | null;
  onLoad: () => void;
}) {
  return (
    <Map
      initialViewState={{ latitude: center.lat, longitude: center.lng, zoom: 7 }}
      mapStyle={MAP_STYLE_LIGHT}
      style={{ width: "100%", height: "100%" }}
      onLoad={onLoad}
    >
      {coordinates && coordinates.length > 1 && (
        <Source
          id="route"
          type="geojson"
          data={{
            type: "Feature",
            properties: {},
            geometry: { type: "LineString", coordinates },
          }}
        >
          <Layer id="route-line" type="line" paint={{ "line-color": "#3b82f6", "line-width": 4 }} />
        </Source>
      )}
    </Map>
  );
}
