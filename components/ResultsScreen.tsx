"use client";

import { useEffect } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { burstConfetti } from "./Confetti";
import { sfx } from "@/lib/sound";

export interface StatRow {
  label: string;
  value: string;
}

export function ResultsScreen({
  emoji,
  title,
  score,
  isBest,
  stats,
  onRestart,
  restartLabel = "Play again",
  extra,
}: {
  emoji: string;
  title: string;
  score: number;
  isBest: boolean;
  stats: StatRow[];
  onRestart: () => void;
  restartLabel?: string;
  extra?: React.ReactNode;
}) {
  useEffect(() => {
    if (isBest) {
      burstConfetti(160);
      sfx.fanfare();
    } else {
      sfx.gameover();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.94 }}
      animate={{ opacity: 1, scale: 1 }}
      className="glass mx-auto w-full max-w-md rounded-3xl p-7 text-center"
    >
      <div className="mb-2 text-5xl">{emoji}</div>
      <h2 className="mb-1 text-2xl font-extrabold text-white" style={{ fontFamily: "var(--font-display)" }}>
        {title}
      </h2>
      {isBest && (
        <p className="mb-2 text-sm font-bold text-amber-300">🏆 New personal best!</p>
      )}
      <p className="text-gradient-gold mb-5 text-5xl font-black tabular-nums" style={{ fontFamily: "var(--font-display)" }}>
        {score.toLocaleString()}
      </p>

      <div className="mb-5 grid grid-cols-2 gap-2">
        {stats.map((s) => (
          <div key={s.label} className="rounded-xl bg-white/5 px-3 py-2.5">
            <div className="text-lg font-bold text-white">{s.value}</div>
            <div className="text-[11px] font-semibold tracking-wide text-white/45 uppercase">{s.label}</div>
          </div>
        ))}
      </div>

      {extra}

      <div className="flex gap-2.5">
        <button onClick={onRestart} className="btn-primary flex-1 px-4 py-3 text-sm">
          {restartLabel}
        </button>
        <Link href="/" className="btn-ghost flex flex-1 items-center justify-center px-4 py-3 text-sm font-semibold text-white">
          Main menu
        </Link>
      </div>
    </motion.div>
  );
}
