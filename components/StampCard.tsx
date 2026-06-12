"use client";

// Landing celebration: passport stamp slams onto a country card with the
// landmark / dish / fun fact and the points earned for the flight.

import { motion } from "framer-motion";
import { flagUrl } from "@/lib/countries";
import type { Country } from "@/lib/types";

export function StampCard({
  country,
  points,
  distanceKm,
  onContinue,
  continueLabel = "Continue journey →",
}: {
  country: Country;
  points: number;
  distanceKm?: number;
  onContinue: () => void;
  continueLabel?: string;
}) {
  const date = new Date().toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" });
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.92, y: 24 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 280, damping: 24 }}
      className="glass relative w-full overflow-hidden rounded-3xl p-6"
    >
      {/* stamp */}
      <div className="animate-stamp absolute right-4 top-4 flex h-24 w-24 -rotate-8 flex-col items-center justify-center rounded-full border-[3px] border-dashed border-emerald-400/80 text-center">
        <span className="text-[9px] font-black tracking-widest text-emerald-300">ARRIVED</span>
        <span className="px-1 text-[10px] font-bold leading-tight text-emerald-200">{country.name}</span>
        <span className="text-[8px] font-semibold text-emerald-300/80">{date}</span>
      </div>

      <div className="mb-4 flex items-center gap-4 pr-24">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={flagUrl(country.code, 160)}
          alt={`Flag of ${country.name}`}
          className="h-12 w-auto rounded-md border border-white/15 shadow-lg"
        />
        <div>
          <h2 className="text-2xl font-extrabold text-white" style={{ fontFamily: "var(--font-display)" }}>
            {country.name}
          </h2>
          <p className="text-sm text-white/55">
            {country.capital} · {country.continent}
          </p>
        </div>
      </div>

      <motion.p
        initial={{ scale: 1.25, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ delay: 0.18 }}
        className="text-gradient-gold mb-4 text-3xl font-black"
        style={{ fontFamily: "var(--font-display)" }}
      >
        +{points.toLocaleString()} pts
        {distanceKm ? (
          <span className="ml-2 align-middle text-sm font-bold text-white/45">
            ({distanceKm.toLocaleString()} km flight bonus included)
          </span>
        ) : null}
      </motion.p>

      <div className="grid gap-2 text-sm sm:grid-cols-2">
        <div className="rounded-xl bg-white/5 px-4 py-3">
          <span className="block text-[11px] font-bold tracking-widest text-white/40 uppercase">Must see</span>
          🗿 {country.landmark}
        </div>
        <div className="rounded-xl bg-white/5 px-4 py-3">
          <span className="block text-[11px] font-bold tracking-widest text-white/40 uppercase">Must eat</span>
          🍽️ {country.food}
        </div>
        <div className="rounded-xl bg-sky-400/10 px-4 py-3 text-sky-100/90 sm:col-span-2">
          💡 {country.fact}
        </div>
      </div>

      <button onClick={onContinue} className="btn-primary mt-5 w-full px-5 py-3 text-sm">
        {continueLabel}
      </button>
    </motion.div>
  );
}
