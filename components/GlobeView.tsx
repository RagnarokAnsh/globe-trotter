"use client";

// The 3D globe. Rendered with react-globe.gl (three.js) as dotted hex
// polygons over a dark sphere — countries light up gold once visited.
// This module must only be loaded client-side (consumers use next/dynamic).

import { useEffect, useMemo, useRef, useState } from "react";
import Globe, { type GlobeMethods } from "react-globe.gl";
import { Color, MeshPhongMaterial } from "three";
import { byCode, CONTINENT_COLORS } from "@/lib/countries";
import type { Arc } from "@/lib/types";

type Feature = {
  properties: Record<string, string>;
};

let geoPromise: Promise<Feature[]> | null = null;
function loadFeatures(): Promise<Feature[]> {
  if (!geoPromise) {
    geoPromise = fetch("/data/countries.geojson")
      .then((r) => r.json())
      .then((geo: { features: Feature[] }) =>
        geo.features.filter((f) => f.properties.ADMIN !== "Antarctica"),
      );
  }
  return geoPromise;
}

// ne_110m quirk: France & Norway carry ISO_A2 = "-99"
const NAME_TO_CODE: Record<string, string> = { France: "FR", Norway: "NO" };

function codeOf(f: Feature): string | null {
  const p = f.properties;
  let c = p.ISO_A2;
  if (!c || c === "-99") c = p.ISO_A2_EH;
  if (!c || c === "-99") c = NAME_TO_CODE[p.ADMIN] ?? "";
  return c || null;
}

export interface GlobeLabel {
  lat: number;
  lng: number;
  text: string;
  color: string;
  size?: number;
}

export interface GlobeViewProps {
  visited?: string[];
  current?: string | null;
  highlight?: string[]; // e.g. neighbors of current position
  arcs?: Arc[];
  labels?: GlobeLabel[];
  onCountryClick?: (code: string) => void;
  focus?: { lat: number; lng: number } | null;
  idleRotate?: boolean;
  heat?: number; // 0..1 — streak heat tints the atmosphere gold
  interactive?: boolean;
}

export default function GlobeView({
  visited = [],
  current = null,
  highlight = [],
  arcs = [],
  labels = [],
  onCountryClick,
  focus = null,
  idleRotate = true,
  heat = 0,
  interactive = false,
}: GlobeViewProps) {
  const globeRef = useRef<GlobeMethods | undefined>(undefined);
  const wrapRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [features, setFeatures] = useState<Feature[]>([]);
  const [hover, setHover] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    loadFeatures().then((f) => alive && setFeatures(f));
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) =>
      setSize({ w: e.contentRect.width, h: e.contentRect.height }),
    );
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const g = globeRef.current;
    if (g && focus) g.pointOfView({ lat: focus.lat, lng: focus.lng, altitude: 1.9 }, 1100);
  }, [focus, ready]);

  useEffect(() => {
    const g = globeRef.current;
    if (!g || !ready) return;
    const controls = g.controls();
    controls.autoRotate = idleRotate;
    controls.autoRotateSpeed = 0.55;
  }, [idleRotate, ready]);

  const visitedSet = useMemo(() => new Set(visited), [visited]);
  const highlightSet = useMemo(() => new Set(highlight), [highlight]);

  const colorOf = useMemo(() => {
    return (f: object) => {
      const code = codeOf(f as Feature);
      if (!code) return "rgba(110, 130, 170, 0.18)";
      if (code === current) return "#22d3ee";
      if (visitedSet.has(code)) return "#f6c35c";
      if (hover && code === hover && interactive) return "rgba(255, 230, 170, 0.9)";
      if (highlightSet.has(code)) return "rgba(94, 210, 255, 0.55)";
      const c = byCode(code);
      if (!c) return "rgba(110, 130, 170, 0.18)";
      const base = CONTINENT_COLORS[c.continent] ?? "#8aa0c8";
      return base + "55";
    };
  }, [visitedSet, highlightSet, current, hover, interactive]);

  const rings = useMemo(() => {
    if (!current) return [];
    const c = byCode(current);
    return c ? [{ lat: c.lat, lng: c.lng }] : [];
  }, [current]);

  const atmosphereColor = heat > 0.55 ? "#f6c35c" : heat > 0.25 ? "#7dd3fc" : "#3b82f6";

  const globeMaterial = useMemo(() => {
    const m = new MeshPhongMaterial();
    m.color = new Color("#0a1124");
    m.emissive = new Color("#060a1c");
    m.emissiveIntensity = 0.35;
    return m;
  }, []);

  return (
    <div ref={wrapRef} className="absolute inset-0" style={{ touchAction: "none" }}>
      {size.w > 0 && (
        <Globe
          ref={globeRef}
          width={size.w}
          height={size.h}
          backgroundColor="rgba(0,0,0,0)"
          globeMaterial={globeMaterial}
          showAtmosphere
          atmosphereColor={atmosphereColor}
          atmosphereAltitude={0.16 + heat * 0.08}
          hexPolygonsData={features}
          hexPolygonResolution={3}
          hexPolygonMargin={0.68}
          hexPolygonAltitude={(f: object) => (codeOf(f as Feature) === current ? 0.018 : 0.007)}
          hexPolygonColor={colorOf}
          hexPolygonLabel={(f: object) => {
            const code = codeOf(f as Feature);
            const c = code ? byCode(code) : undefined;
            const name = c?.name ?? (f as Feature).properties.ADMIN;
            const stamped = code && visitedSet.has(code);
            return `<div style="background:rgba(8,12,28,0.92);border:1px solid rgba(255,255,255,0.18);border-radius:10px;padding:6px 10px;font-size:12px;color:#fff;backdrop-filter:blur(6px)">
              <b>${name}</b>${stamped ? " · 🛂 stamped" : c ? "" : " · not in atlas"}
            </div>`;
          }}
          onHexPolygonClick={(f: object) => {
            const code = codeOf(f as Feature);
            if (code && interactive && byCode(code)) onCountryClick?.(code);
          }}
          onHexPolygonHover={(f: object | null) => {
            const code = f ? codeOf(f as Feature) : null;
            setHover(code && byCode(code) ? code : null);
            if (wrapRef.current) {
              wrapRef.current.style.cursor =
                f && interactive && code && byCode(code) ? "pointer" : "";
            }
          }}
          arcsData={arcs}
          arcColor={(a: object) => (a as Arc).color}
          arcStroke={0.55}
          arcAltitudeAutoScale={0.4}
          arcDashLength={0.55}
          arcDashGap={0.7}
          arcDashAnimateTime={1500}
          ringsData={rings}
          ringColor={() => (t: number) => `rgba(34, 211, 238, ${Math.max(0, 1 - t)})`}
          ringMaxRadius={4.5}
          ringPropagationSpeed={2.4}
          ringRepeatPeriod={900}
          labelsData={labels}
          labelLat={(d: object) => (d as GlobeLabel).lat}
          labelLng={(d: object) => (d as GlobeLabel).lng}
          labelText={(d: object) => (d as GlobeLabel).text}
          labelColor={(d: object) => (d as GlobeLabel).color}
          labelSize={(d: object) => (d as GlobeLabel).size ?? 1.7}
          labelDotRadius={0.55}
          labelAltitude={0.015}
          onGlobeReady={() => {
            const g = globeRef.current;
            if (!g) return;
            const controls = g.controls();
            controls.enablePan = false;
            controls.minDistance = 140;
            controls.maxDistance = 450;
            g.pointOfView({ lat: 22, lng: 12, altitude: 2.25 }, 0);

            // Force the Three.js renderer DOM to inherit cursor from our
            // wrapper div — OrbitControls otherwise overrides with grab/move.
            const renderer = g.renderer();
            if (renderer?.domElement) {
              renderer.domElement.style.cursor = "inherit";
              // OrbitControls resets cursor on pointer events, so we
              // continuously enforce inherit via a MutationObserver.
              const obs = new MutationObserver(() => {
                if (renderer.domElement.style.cursor !== "inherit") {
                  renderer.domElement.style.cursor = "inherit";
                }
              });
              obs.observe(renderer.domElement, {
                attributes: true,
                attributeFilter: ["style"],
              });
            }

            setReady(true);
          }}
        />
      )}
    </div>
  );
}
