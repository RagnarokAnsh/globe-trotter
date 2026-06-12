"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { useState } from "react";
import { Mounted } from "@/components/Hud";
import { COUNTRIES } from "@/lib/countries";
import { levelFromXp, rankForLevel } from "@/lib/scoring";
import { sfx } from "@/lib/sound";
import { useSave } from "@/lib/store";
import { todayKey } from "@/lib/rng";

const AVATARS = ["🧭", "✈️", "🎒", "🌏", "🚀", "🦊", "🐼", "🦁", "🐨", "🦄"];

const MODES = [
  {
    href: "/play?mode=tour",
    icon: "🌍",
    name: "World Tour",
    desc: "Fly country to country, stamp your passport, keep your hearts",
    accent: "from-amber-400/25 to-orange-500/10",
  },
  {
    href: "/play?mode=time",
    icon: "⏱️",
    name: "Time Attack",
    desc: "60 seconds, rapid-fire questions around the planet",
    accent: "from-sky-400/25 to-cyan-500/10",
  },
  {
    href: "/play?mode=survival",
    icon: "💀",
    name: "Survival",
    desc: "3 lives, questions get harder the longer you last",
    accent: "from-rose-400/25 to-red-500/10",
  },
  {
    href: "/daily",
    icon: "📅",
    name: "Daily Challenge",
    desc: "Same 10 questions for everyone today — share your result",
    accent: "from-violet-400/25 to-purple-500/10",
  },
  {
    href: "/party",
    icon: "🎉",
    name: "Party Race",
    desc: "2–4 players, one device — race a route around the globe",
    accent: "from-emerald-400/25 to-green-500/10",
  },
  {
    href: "/atlas",
    icon: "🛂",
    name: "Passport & Atlas",
    desc: "Stamps, achievements, collection and the duty-free shop",
    accent: "from-amber-200/20 to-yellow-500/10",
  },
];

export default function Home() {
  const save = useSave();
  const [confirmReset, setConfirmReset] = useState(false);
  const stamps = Object.keys(save.stamps).length;
  const level = levelFromXp(save.xp);
  const doneToday = !!save.daily[todayKey()];

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-5xl flex-col px-4 pb-10 sm:px-6">
      {/* hero */}
      <div className="pt-10 text-center sm:pt-14">
        <motion.div
          initial={{ opacity: 0, y: -14 }}
          animate={{ opacity: 1, y: 0 }}
          className="animate-float mb-3 inline-block text-6xl sm:text-7xl"
        >
          🌍
        </motion.div>
        <motion.h1
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.08 }}
          className="text-gradient-gold text-5xl font-black tracking-tight sm:text-6xl"
          style={{ fontFamily: "var(--font-display)" }}
        >
          Globe Trotter
        </motion.h1>
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.18 }}
          className="mx-auto mt-3 max-w-md text-sm text-white/55 sm:text-base"
        >
          Answer questions to fly between <b className="text-white/80">{COUNTRIES.length} countries</b>.
          Stamp your passport. Build streaks. Conquer the world.
        </motion.p>
      </div>

      {/* player strip */}
      <Mounted>
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.24 }}
          className="glass mx-auto mt-7 flex w-full max-w-2xl flex-wrap items-center justify-center gap-x-5 gap-y-2 rounded-2xl px-5 py-3.5"
        >
          <button
            onClick={() => {
              const i = AVATARS.indexOf(save.avatar);
              save.setAvatar(AVATARS[(i + 1) % AVATARS.length]);
              sfx.click();
            }}
            className="text-3xl transition-transform hover:scale-110"
            title="Change avatar"
          >
            {save.avatar}
          </button>
          <input
            value={save.nickname}
            onChange={(e) => save.setNickname(e.target.value)}
            className="w-28 rounded-lg bg-transparent text-center text-sm font-bold text-white outline-none ring-white/20 focus:ring-2"
            aria-label="Nickname"
          />
          <span className="text-xs font-bold text-amber-300">
            Lv {level} · {rankForLevel(level)}
          </span>
          <span className="text-xs font-semibold text-white/60">🛂 {stamps} stamps</span>
          <span className="text-xs font-semibold text-white/60">✈️ {save.miles.toLocaleString()} miles</span>
          <span className="flex items-center gap-1.5">
            <button
              onClick={() => save.toggleSound()}
              className="btn-ghost px-2.5 py-1 text-xs"
              title="Toggle sound"
            >
              {save.sound ? "🔊" : "🔇"}
            </button>
            <button
              onClick={() => {
                if (confirmReset) {
                  save.resetAll();
                  setConfirmReset(false);
                } else {
                  setConfirmReset(true);
                  setTimeout(() => setConfirmReset(false), 3000);
                }
              }}
              className={`btn-ghost px-2.5 py-1 text-xs ${confirmReset ? "text-red-400" : "text-white/60"}`}
              title="Reset all progress"
            >
              {confirmReset ? "Sure? Tap again" : "↺ Reset"}
            </button>
          </span>
        </motion.div>
      </Mounted>

      {/* mode grid */}
      <div className="mt-8 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
        {MODES.map((m, i) => (
          <motion.div
            key={m.href}
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.28 + i * 0.06 }}
          >
            <Link
              href={m.href}
              onClick={() => sfx.click()}
              className={`glass group relative block h-full overflow-hidden rounded-2xl bg-gradient-to-br p-5 transition-transform hover:-translate-y-1 ${m.accent}`}
            >
              <div className="mb-2 text-4xl transition-transform group-hover:scale-110">{m.icon}</div>
              <h3 className="mb-1 flex items-center gap-2 text-lg font-bold text-white" style={{ fontFamily: "var(--font-display)" }}>
                {m.name}
                {m.href === "/daily" && (
                  <Mounted>
                    {doneToday && (
                      <span className="rounded-full bg-emerald-400/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                        DONE ✓
                      </span>
                    )}
                  </Mounted>
                )}
              </h3>
              <p className="text-[13px] leading-relaxed text-white/55">{m.desc}</p>
            </Link>
          </motion.div>
        ))}
      </div>

      {/* bests */}
      <Mounted>
        {(save.bests.tour > 0 || save.bests.time > 0 || save.bests.survival > 0) && (
          <div className="mx-auto mt-7 flex flex-wrap justify-center gap-2 text-xs font-semibold text-white/50">
            {save.bests.tour > 0 && <span className="glass rounded-full px-3 py-1.5">🌍 Tour best {save.bests.tour.toLocaleString()}</span>}
            {save.bests.time > 0 && <span className="glass rounded-full px-3 py-1.5">⏱️ Time Attack best {save.bests.time.toLocaleString()}</span>}
            {save.bests.survival > 0 && <span className="glass rounded-full px-3 py-1.5">💀 Survival best {save.bests.survival.toLocaleString()}</span>}
          </div>
        )}
      </Mounted>

      <p className="mt-auto pt-8 text-center text-xs text-white/30">
        Tip: keys 1–4 answer questions · progress saves automatically in this browser
      </p>
    </main>
  );
}
