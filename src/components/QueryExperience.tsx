"use client";

import maplibregl, { type StyleSpecification } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Capture } from "@/lib/stac";

export interface ViewerQuery {
  id: string;
  question: string;
  placeQuery: string;
  placeResolved: string;
  geocodeFallback: boolean;
  bbox: [number, number, number, number];
  createdAt: string;
}

export interface ViewerCapture extends Capture {}

/* ---------- helpers ---------- */

function formatDateTime(iso: string): string {
  if (!iso) return "date unknown";
  const d = new Date(iso);
  const date = d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  const time = d.toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
  });
  return `${date} · ${time} UTC`;
}

function buildStyle(
  capture: ViewerCapture,
  bbox: [number, number, number, number]
): StyleSpecification {
  const sources: StyleSpecification["sources"] = {};
  const layers: StyleSpecification["layers"] = [
    { id: "bg", type: "background", paint: { "background-color": "#060b14" } },
  ];

  if (capture.tileTemplate) {
    const template =
      typeof window !== "undefined" && !capture.tileTemplate.startsWith("http")
        ? `${window.location.origin}${capture.tileTemplate}`
        : capture.tileTemplate;
    sources.imagery = {
      type: "raster",
      tiles: [template],
      tileSize: 256,
      minzoom: 0,
      maxzoom: 18,
    };
    layers.push({ id: "imagery", type: "raster", source: "imagery" });
  } else if (capture.previewUrl) {
    // Non-tileable source (e.g. Landsat quicklook): pin the preview image to the bbox
    const [w, s, e, n] = bbox;
    sources.imagery = {
      type: "image",
      url: capture.previewUrl,
      coordinates: [
        [w, n],
        [e, n],
        [e, s],
        [w, s],
      ],
    };
    layers.push({ id: "imagery", type: "raster", source: "imagery" });
  }

  return { version: 8 as const, sources, layers };
}

interface ViewState {
  center: [number, number];
  zoom: number;
}

/* ---------- one map pane ---------- */

function MapPane({
  capture,
  bbox,
  view,
  onView,
  paneLabel,
}: {
  capture: ViewerCapture;
  bbox: [number, number, number, number];
  view: ViewState;
  onView: (v: ViewState) => void;
  paneLabel: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const applyingRef = useRef(false);
  const onViewRef = useRef(onView);
  onViewRef.current = onView;

  useEffect(() => {
    if (!containerRef.current) return;
    const [w, s, e, n] = bbox;
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: buildStyle(capture, bbox),
      center: [(w + e) / 2, (s + n) / 2],
      zoom: 10,
      attributionControl: false,
    });
    map.addControl(
      new maplibregl.NavigationControl({ showCompass: false }),
      "top-right"
    );
    map.fitBounds(bbox, { padding: 16, duration: 0 });
    map.on("move", () => {
      if (applyingRef.current) return;
      const c = map.getCenter();
      onViewRef.current({
        center: [
          parseFloat(c.lng.toFixed(6)),
          parseFloat(c.lat.toFixed(6)),
        ],
        zoom: parseFloat(map.getZoom().toFixed(4)),
      });
    });
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
    };
    // create once per capture identity
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [capture.id]);

  // swap imagery when a different capture is assigned to this pane
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.setStyle(buildStyle(capture, bbox));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [capture.id]);

  // follow the shared view state (set by the other pane or restored from DB)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    applyingRef.current = true;
    map.jumpTo({ center: view.center, zoom: view.zoom });
    applyingRef.current = false;
  }, [view]);

  return (
    <div className="relative overflow-hidden rounded-xl border border-white/10">
      <div ref={containerRef} className="h-[420px] w-full" />
      <div className="pointer-events-none absolute left-3 top-3 z-10 rounded-lg border border-white/15 bg-black/70 px-3 py-1.5 backdrop-blur">
        <div className="text-[10px] uppercase tracking-widest text-cyan-300/80">
          {paneLabel}
        </div>
        <div className="text-sm font-semibold text-white">
          🗓️ {formatDateTime(capture.datetime)}
        </div>
        <div className="text-[11px] text-white/50">
          {capture.sourceLabel}
          {capture.cloudCover != null && ` · cloud ${capture.cloudCover.toFixed(1)}%`}
        </div>
        {!capture.tileTemplate && (
          <div className="text-[10px] text-amber-300/80">
            quicklook preview (full-res render unavailable)
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------- main experience ---------- */

export default function QueryExperience({
  query,
  captures,
  initialLeftId,
  initialRightId,
}: {
  query: ViewerQuery;
  captures: ViewerCapture[];
  initialLeftId: string | null;
  initialRightId: string | null;
}) {
  const [leftId, setLeftId] = useState<string | null>(initialLeftId);
  const [rightId, setRightId] = useState<string | null>(initialRightId);

  const [view, setView] = useState<ViewState>(() => {
    const [w, s, e, n] = query.bbox;
    return { center: [(w + e) / 2, (s + n) / 2], zoom: 10 };
  });

  const left = useMemo(
    () => captures.find((c) => c.id === leftId) ?? null,
    [captures, leftId]
  );
  const right = useMemo(
    () => captures.find((c) => c.id === rightId) ?? null,
    [captures, rightId]
  );

  const mergeView = (v: ViewState) =>
    setView((prev) =>
      prev.center[0] === v.center[0] &&
      prev.center[1] === v.center[1] &&
      prev.zoom === v.zoom
        ? prev
        : v
    );

  return (
    <div className="flex flex-col gap-6">
      {/* context header */}
      <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
        {query.question && (
          <p className="text-lg font-medium text-white">“{query.question}”</p>
        )}
        <p className="mt-1 text-sm text-white/55">
          📍 {query.placeResolved}
          {query.geocodeFallback && (
            <span className="ml-2 rounded-full border border-amber-400/30 bg-amber-400/10 px-2 py-0.5 text-[11px] text-amber-200">
              matched “{query.placeQuery}” to nearest mapped place
            </span>
          )}
        </p>
        <p className="mt-1 text-xs text-white/40">
          bbox [{query.bbox.map((n) => n.toFixed(3)).join(", ")}] · asked{" "}
          {formatDateTime(query.createdAt)}
        </p>
      </div>

      {left || right ? (
        <>
          <div className="grid gap-4 lg:grid-cols-2">
            {left ? (
              <MapPane
                capture={left}
                bbox={query.bbox}
                view={view}
                onView={mergeView}
                paneLabel="More recent"
              />
            ) : (
              <div className="flex h-[420px] items-center justify-center rounded-xl border border-dashed border-white/15 text-sm text-white/40">
                Pick a capture below
              </div>
            )}
            {right ? (
              <MapPane
                capture={right}
                bbox={query.bbox}
                view={view}
                onView={mergeView}
                paneLabel="Before"
              />
            ) : (
              <div className="flex h-[420px] items-center justify-center rounded-xl border border-dashed border-white/15 text-sm text-white/40">
                Pick a capture below
              </div>
            )}
          </div>
          <p className="text-center text-xs text-white/35">
            Pan or zoom on either map — the other one follows. Dates are the
            actual satellite capture times (UTC), not analysis times.
          </p>
        </>
      ) : (
        <div className="rounded-2xl border border-dashed border-white/15 p-10 text-center text-white/50">
          No cloud-free captures found here in the last 90 days. Try widening
          the area or checking back in a few days — Sentinel-2 revisits every
          ~5 days.
        </div>
      )}

      {/* capture list */}
      {captures.length > 0 && (
        <section>
          <h2 className="text-sm font-semibold uppercase tracking-widest text-white/40">
            Available captures ({captures.length})
          </h2>
          <ul className="mt-3 divide-y divide-white/5 overflow-hidden rounded-2xl border border-white/10 bg-white/[0.02]">
            {captures.map((c) => (
              <li
                key={c.id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
              >
                <div className="min-w-0">
                  <div className="text-sm text-white/85">
                    🗓️ {formatDateTime(c.datetime)}
                    <span className="ml-2 text-xs text-white/40">
                      {c.sourceLabel}
                      {c.cloudCover != null &&
                        ` · cloud ${c.cloudCover.toFixed(1)}%`}
                    </span>
                  </div>
                  <div className="truncate text-[11px] text-white/35">{c.id}</div>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => setLeftId(c.id)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                      leftId === c.id
                        ? "border-cyan-400 bg-cyan-400/15 text-cyan-200"
                        : "border-white/15 text-white/60 hover:border-white/30 hover:text-white"
                    }`}
                  >
                    ◀ More recent
                  </button>
                  <button
                    onClick={() => setRightId(c.id)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                      rightId === c.id
                        ? "border-blue-400 bg-blue-400/15 text-blue-200"
                        : "border-white/15 text-white/60 hover:border-white/30 hover:text-white"
                    }`}
                  >
                    Before ▶
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* method line — honesty about sources */}
      <p className="text-xs leading-relaxed text-white/35">
        <strong className="text-white/50">How I checked:</strong> imagery
        discovered via the element84 earth-search STAC API (AWS Open Data —
        Sentinel-2 L2A at 10 m and Landsat 9/8 Surface Reflectance at 30 m),
        rendered as map tiles by TiTiler. Capture dates shown are the actual
        satellite acquisition times in UTC. Sentinel-2 pixels are 10 m —
        objects smaller than roughly a bus are not reliably visible.
      </p>
    </div>
  );
}
