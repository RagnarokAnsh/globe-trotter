"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { streakMultiplier } from "@/lib/scoring";
import { useSave } from "@/lib/store";
import { useEffect, useState } from "react";

/** Hydration-safe gate: renders children only after mount. */
export function Mounted({ children }: { children: React.ReactNode }) {
  const [ok, setOk] = useState(false);
  useEffect(() => setOk(true), []);
  return ok ? <>{children}</> : null;
}

export function TopBar({ title, right }: { title: string; right?: React.ReactNode }) {
  return (
    <header className="relative z-20 flex items-center justify-between gap-3 px-4 py-3 sm:px-6">
      <div className="flex items-center gap-3">
        <Link
          href="/"
          className="btn-ghost flex h-9 w-9 items-center justify-center text-white/80"
          aria-label="Back to menu"
        >
          ←
        </Link>
        <h1
          className="text-base font-bold text-white sm:text-lg"
          style={{ fontFamily: "var(--font-display)" }}
        >
          {title}
        </h1>
      </div>
      <div className="flex items-center gap-2">{right}</div>
    </header>
  );
}

export function MilesPill() {
  const miles = useSave((s) => s.miles);
  return (
    <Mounted>
      <span className="glass flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold text-amber-200">
        ✈️ {miles.toLocaleString()} mi
      </span>
    </Mounted>
  );
}

export function ScorePill({ score }: { score: number }) {
  return (
    <motion.span
      key={score}
      initial={{ scale: 1.18 }}
      animate={{ scale: 1 }}
      className="glass rounded-full px-3.5 py-1.5 text-sm font-extrabold tabular-nums text-white"
    >
      {score.toLocaleString()} <span className="text-[10px] font-semibold text-white/50">PTS</span>
    </motion.span>
  );
}

export function StreakBadge({ streak }: { streak: number }) {
  if (streak < 2) return null;
  const mult = streakMultiplier(streak).toFixed(2).replace(/0$/, "");
  return (
    <motion.span
      key={streak}
      initial={{ scale: 1.4, rotate: -6 }}
      animate={{ scale: 1, rotate: 0 }}
      className={`flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-extrabold ${
        streak >= 5 ? "bg-orange-500/25 text-orange-300" : "bg-white/10 text-amber-200"
      }`}
    >
      🔥 {streak} <span className="opacity-70">×{mult}</span>
    </motion.span>
  );
}

export function Hearts({ lives, max = 3 }: { lives: number; max?: number }) {
  return (
    <span className="flex items-center gap-0.5 text-base">
      {Array.from({ length: max }, (_, i) => (
        <motion.span
          key={i}
          animate={i >= lives ? { scale: 0.85, opacity: 0.25 } : { scale: 1, opacity: 1 }}
          className="inline-block"
        >
          {i < lives ? "❤️" : "🖤"}
        </motion.span>
      ))}
    </span>
  );
}
