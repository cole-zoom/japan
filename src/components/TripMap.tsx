"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import type { GeoJSONSource, Map as MLMap } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { ArrowRight, ArrowUpRight, Footprints, TrainFront } from "lucide-react";
import { dayRoute, fmt, legUrl, tripDays, type Place, type Trip } from "@/lib/trip";
import { cityColor } from "./ui";

maplibregl.setWorkerUrl("/maplibre/maplibre-gl-worker.mjs"); // copied in by the postinstall script

const STYLE = "https://tiles.openfreemap.org/styles/positron"; // free, no API key (whole-trip overview)

// Google Maps Embed API: free, draws Google's own transit routes (incl. Japanese trains, which the
// Routes/Directions APIs don't return). Transit embeds take a single origin->destination, so a
// day is shown one leg at a time. Key is referrer-restricted to this site.
const EMBED_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_EMBED_KEY;
type Mode = "transit" | "walking";
const ll = (p: Place) => `${p.lat},${p.lng}`;
const embedDirections = (a: Place, b: Place, mode: Mode) =>
  `https://www.google.com/maps/embed/v1/directions?${new URLSearchParams({ key: EMBED_KEY ?? "", origin: ll(a), destination: ll(b), mode })}`;
const embedPlace = (p: Place) => `https://www.google.com/maps/embed/v1/place?${new URLSearchParams({ key: EMBED_KEY ?? "", q: ll(p), zoom: "15" })}`;

interface Pin {
  place: Place;
  label: string;
  color: string;
  kind: "stop" | "stay";
}

export function TripMap({ trip, initialDay }: { trip: Trip; initialDay: number }) {
  const { stays } = trip;
  const days = useMemo(() => tripDays(trip), [trip]);
  const [selected, setSelected] = useState(initialDay); // 0 = whole trip
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<MLMap | null>(null);
  const markers = useRef<maplibregl.Marker[]>([]);
  const [ready, setReady] = useState(false);
  const [leg, setLeg] = useState(0);
  const [mode, setMode] = useState<Mode>("transit");

  const day = days.find((d) => d.index === selected);
  const route = useMemo(() => (day ? dayRoute(day, days) : []), [day, days]);

  const { pins, line } = useMemo(() => {
    if (!day) {
      const all: Pin[] = stays.map((s, i) => ({ place: s.place, label: String(i + 1), color: cityColor[s.city], kind: "stay" }));
      for (const d of days)
        for (const e of d.events)
          if (e.place && (e.kind === "activity" || e.kind === "shopping"))
            all.push({ place: e.place, label: "", color: cityColor[d.stay?.city ?? "Tokyo"], kind: "stop" });
      return { pins: all, line: stays.map((s) => s.place) };
    }
    const color = cityColor[day.city];
    return {
      pins: route.map((p, i) => ({
        place: p,
        label: String(i + 1),
        color,
        kind: stays.some((s) => s.place.name === p.name) ? ("stay" as const) : ("stop" as const),
      })),
      line: route,
    };
  }, [day, days, route, stays]);

  useEffect(() => {
    if (!container.current) return;
    const m = new maplibregl.Map({ container: container.current, style: STYLE, center: [137.5, 35.2], zoom: 5.4, attributionControl: { compact: true } });
    m.addControl(new maplibregl.NavigationControl({ showCompass: false }), "bottom-right");
    m.on("load", () => {
      m.addSource("route", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
      m.addLayer({
        id: "route",
        type: "line",
        source: "route",
        layout: { "line-join": "round", "line-cap": "round" },
        paint: { "line-color": "#f472b6", "line-width": 3, "line-opacity": 0.8, "line-dasharray": [1, 1.6] },
      });
      setReady(true);
    });
    map.current = m;
    return () => m.remove();
  }, []);

  useEffect(() => {
    const m = map.current;
    if (!m || !ready) return;
    markers.current.forEach((mk) => mk.remove());
    markers.current = pins.map((pin) => {
      const el = document.createElement("div");
      const isStay = pin.kind === "stay";
      el.className = "grid place-items-center text-[11px] font-semibold text-white shadow-[0_2px_6px_rgba(0,0,0,0.2)] ring-2 ring-white";
      el.style.cssText = `background:${pin.color};width:${pin.label ? 24 : 12}px;height:${pin.label ? 24 : 12}px;border-radius:${isStay ? 7 : 999}px`;
      el.textContent = pin.label;
      return new maplibregl.Marker({ element: el })
        .setLngLat([pin.place.lng, pin.place.lat])
        .setPopup(new maplibregl.Popup({ offset: 14, closeButton: false }).setText(pin.place.name))
        .addTo(m);
    });
    (m.getSource("route") as GeoJSONSource).setData({
      type: "Feature",
      properties: {},
      geometry: { type: "LineString", coordinates: line.map((p) => [p.lng, p.lat]) },
    });
    if (pins.length) {
      const b = new maplibregl.LngLatBounds();
      pins.forEach((p) => b.extend([p.place.lng, p.place.lat]));
      m.fitBounds(b, { padding: 80, maxZoom: 14, duration: 600 });
    }
  }, [pins, line, ready]);

  const showGoogle = Boolean(day && EMBED_KEY);
  useEffect(() => {
    if (!showGoogle) map.current?.resize();
  }, [showGoogle]);

  const select = (i: number) => {
    setSelected(i);
    setLeg(0);
    const url = new URL(window.location.href);
    if (i) url.searchParams.set("day", String(i));
    else url.searchParams.delete("day");
    window.history.replaceState(null, "", url);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col md:flex-row">
      <aside className="flex max-h-[38vh] shrink-0 flex-col border-b border-line bg-white md:max-h-none md:w-80 md:border-r md:border-b-0">
        <div className="overflow-y-auto p-2">
          <DayButton active={selected === 0} onClick={() => select(0)} title="Whole trip" sub="All stays and stops" color="#1c1d1f" />
          {days.map((d) => (
            <DayButton
              key={d.date}
              active={selected === d.index}
              onClick={() => select(d.index)}
              title={`Day ${d.index} · ${fmt(d.date, { weekday: "short", month: "short", day: "numeric" })}`}
              sub={d.events.filter((e) => e.kind !== "stay").map((e) => e.title).join(", ") || "Free day"}
              color={cityColor[d.city]}
            />
          ))}
        </div>
      </aside>

      <div className="relative flex min-h-0 flex-1 flex-col">
        {showGoogle && day && (
          <div className="flex shrink-0 flex-col gap-2 border-b border-line bg-white px-3 py-2.5">
            <div className="flex items-center gap-2">
              <span className="text-[13px] font-semibold">Day {day.index}</span>
              <span className="text-[12px] text-muted">{route.length > 1 ? `${route.length - 1} legs` : "No travel planned"}</span>
              <div className="ml-auto flex rounded-md bg-line-soft p-0.5 text-[12px] font-medium">
                {(["transit", "walking"] as const).map((m) => (
                  <button
                    key={m}
                    onClick={() => setMode(m)}
                    className={`flex h-6 items-center gap-1 rounded px-2 transition-colors ${mode === m ? "bg-white text-ink shadow-card" : "text-muted hover:text-ink"}`}
                  >
                    {m === "transit" ? <TrainFront size={12} /> : <Footprints size={12} />}
                    {m === "transit" ? "Train" : "Walk"}
                  </button>
                ))}
              </div>
            </div>
            {route.length > 1 && (
              <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5">
                {route.slice(0, -1).map((p, i) => {
                  const to = route[i + 1];
                  const active = i === leg;
                  return (
                    <button
                      key={`${p.name}-${i}`}
                      onClick={() => setLeg(i)}
                      className={`flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-[12px] font-medium transition-colors ${
                        active ? "border-pink-light-hover bg-pink-soft text-pink-strong" : "border-line text-ink-2 hover:bg-hover"
                      }`}
                    >
                      <span className={`grid size-4 place-items-center rounded-full text-[10px] font-semibold ${active ? "bg-pink-light" : "bg-line-soft"}`}>{i + 1}</span>
                      <span className="max-w-[140px] truncate">{short(p.name)}</span>
                      <ArrowRight size={11} className="shrink-0 opacity-60" />
                      <span className="max-w-[140px] truncate">{short(to.name)}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        <div className="relative min-h-0 flex-1">
          <div ref={container} className={`h-full w-full ${showGoogle ? "invisible absolute inset-0" : ""}`} />
          {showGoogle && day && (
            <>
              <iframe
                key={`${day.index}-${leg}-${mode}`}
                title={`Day ${day.index} map`}
                className="absolute inset-0 h-full w-full border-0"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                allowFullScreen
                src={route.length > 1 ? embedDirections(route[leg], route[leg + 1], mode) : route[0] ? embedPlace(route[0]) : undefined}
              />
              {route.length > 1 && (
                <a
                  href={legUrl(route[leg], route[leg + 1]).replace("travelmode=transit", `travelmode=${mode}`)}
                  target="_blank"
                  rel="noreferrer"
                  className="absolute right-3 bottom-8 flex h-8 items-center gap-1.5 rounded-lg bg-white px-3 text-[12px] font-medium text-ink-2 shadow-pop hover:text-pink-strong"
                >
                  Open in Google Maps <ArrowUpRight size={13} />
                </a>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/** "Kanade Kyoto Station South" -> fits a tab; drop parenthetical bits and " · subtitle". */
function short(name: string) {
  return name.replace(/\s*\(.*?\)\s*/g, " ").split(" · ")[0].trim();
}

function DayButton({ active, onClick, title, sub, color }: { active: boolean; onClick: () => void; title: string; sub: string; color: string }) {
  return (
    <button
      onClick={onClick}
      className={`flex w-full items-start gap-2.5 rounded-md px-2.5 py-2 text-left transition-colors ${active ? "bg-pink-soft" : "hover:bg-hover"}`}
    >
      <span className="mt-1.5 size-2 shrink-0 rounded-full" style={{ background: color }} />
      <span className="min-w-0">
        <span className={`block text-[13px] font-medium ${active ? "text-pink-strong" : ""}`}>{title}</span>
        <span className="block truncate text-[12px] text-muted">{sub}</span>
      </span>
    </button>
  );
}
