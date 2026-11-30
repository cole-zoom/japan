"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import type { GeoJSONSource, Map as MLMap } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { ArrowUpRight, Route, TrainFront } from "lucide-react";
import { dayRoute, fmt, legUrl, tripDays, type Place, type Trip } from "@/lib/trip";
import { cityColor } from "./ui";

maplibregl.setWorkerUrl("/maplibre/maplibre-gl-worker.mjs"); // copied in by the postinstall script

const STYLE = "https://tiles.openfreemap.org/styles/positron"; // free, no API key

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

  const select = (i: number) => {
    setSelected(i);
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

      <div className="relative min-h-0 flex-1">
        <div ref={container} className="h-full w-full" />
        {day && (
          <div className="absolute top-3 left-3 w-[min(340px,calc(100%-24px))] rounded-xl bg-white/95 p-3 shadow-pop backdrop-blur">
            <div className="mb-2 flex items-center gap-2 text-[13px] font-semibold">
              <Route size={15} className="text-pink-text" /> Day {day.index} route
            </div>
            <ol className="max-h-[min(60vh,520px)] overflow-y-auto">
              {route.map((p, i) => (
                <li key={`${p.name}-${i}`}>
                  <div className="flex items-center gap-2 text-[13px]">
                    <span className="grid size-5 shrink-0 place-items-center rounded-full bg-pink-light text-[11px] font-semibold text-pink-strong">{i + 1}</span>
                    <span className="truncate">{p.name}</span>
                  </div>
                  {i < route.length - 1 && (
                    <div className="ml-2.5 flex items-center border-l border-dashed border-pink-light-hover py-1.5 pl-4">
                      <a
                        href={legUrl(p, route[i + 1])}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex h-6 items-center gap-1 rounded-md px-1.5 text-[12px] font-medium text-muted transition-colors hover:bg-pink-soft hover:text-pink-strong"
                        title={`Transit directions: ${p.name} → ${route[i + 1].name}`}
                      >
                        <TrainFront size={12} /> Directions <ArrowUpRight size={12} />
                      </a>
                    </div>
                  )}
                </li>
              ))}
            </ol>
            <p className="mt-2 text-[11px] text-faint">Each leg opens in Google Maps with train times.</p>
          </div>
        )}
      </div>
    </div>
  );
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
