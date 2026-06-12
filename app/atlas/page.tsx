"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { MilesPill, Mounted, TopBar } from "@/components/Hud";
import { ACHIEVEMENTS } from "@/lib/achievements";
import { burstConfetti } from "@/components/Confetti";
import { CONTINENTS, COUNTRIES, flagUrl } from "@/lib/countries";
import { levelFromXp, POWERUP_COSTS, POWERUP_INFO, rankForLevel, xpForLevel } from "@/lib/scoring";
import { sfx } from "@/lib/sound";
import { useSave, useToasts, type PowerUps } from "@/lib/store";
import type { Country } from "@/lib/types";

type Tab = "passport" | "achievements" | "shop";

export default function AtlasPage() {
  const [tab, setTab] = useState<Tab>("passport");
  return (
    <main className="mx-auto min-h-dvh w-full max-w-5xl pb-12">
      <TopBar title="Passport & Atlas" right={<MilesPill />} />

      <div className="px-4 sm:px-6">
        <Mounted>
          <StatsStrip />
        </Mounted>

        <div className="mb-6 mt-5 flex gap-2">
          {(
            [
              ["passport", "🛂 Passport"],
              ["achievements", "🏅 Achievements"],
              ["shop", "🛍️ Duty-Free Shop"],
            ] as [Tab, string][]
          ).map(([t, label]) => (
            <button
              key={t}
              onClick={() => {
                setTab(t);
                sfx.click();
              }}
              className={`rounded-full px-4 py-2 text-sm font-bold transition ${
                tab === t ? "btn-primary" : "btn-ghost text-white/70"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <Mounted>
          {tab === "passport" && <Passport />}
          {tab === "achievements" && <Achievements />}
          {tab === "shop" && <Shop />}
        </Mounted>
      </div>
    </main>
  );
}

function StatsStrip() {
  const save = useSave();
  const level = levelFromXp(save.xp);
  const nextXp = xpForLevel(level + 1);
  const prevXp = xpForLevel(level);
  const pct = Math.min(100, Math.round(((save.xp - prevXp) / Math.max(1, nextXp - prevXp)) * 100));
  const acc = save.stats.answered ? Math.round((save.stats.correct / save.stats.answered) * 100) : 0;

  return (
    <div className="glass rounded-2xl p-5">
      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <span className="text-3xl">{save.avatar}</span>
        <div className="min-w-0">
          <p className="font-bold text-white">{save.nickname}</p>
          <p className="text-xs text-amber-300">
            Level {level} · {rankForLevel(level)}
          </p>
        </div>
        <div className="ml-auto flex flex-wrap gap-x-4 gap-y-1 text-xs font-semibold text-white/55">
          <span>🛫 {save.stats.flights} flights</span>
          <span>❓ {save.stats.answered} answered · {acc}% accuracy</span>
          <span>🔥 best streak {save.stats.longestStreak}</span>
          {save.stats.fastestMs < 999999 && <span>⚡ fastest {(save.stats.fastestMs / 1000).toFixed(1)}s</span>}
        </div>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-white/10">
        <div className="h-full rounded-full bg-gradient-to-r from-amber-300 to-orange-400" style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-1.5 text-right text-[11px] text-white/40">
        {save.xp.toLocaleString()} XP · {(nextXp - save.xp).toLocaleString()} to level {level + 1}
      </p>
    </div>
  );
}

/* ── Passport ──────────────────────────────────────────────── */

function Passport() {
  const stamps = useSave((s) => s.stamps);
  const [open, setOpen] = useState<Country | null>(null);
  const total = Object.keys(stamps).length;

  const byContinent = useMemo(() => {
    const m = new Map<string, Country[]>();
    for (const cont of CONTINENTS) m.set(cont, []);
    for (const c of COUNTRIES) m.get(c.continent)!.push(c);
    for (const list of m.values()) list.sort((a, b) => a.name.localeCompare(b.name));
    return m;
  }, []);

  return (
    <div>
      <p className="mb-5 text-sm text-white/55">
        <b className="text-white">{total}</b> of {COUNTRIES.length} countries stamped — land there in{" "}
        <b className="text-amber-300">World Tour</b> to earn a stamp and unlock its story card.
      </p>

      {CONTINENTS.map((cont) => {
        const list = byContinent.get(cont)!;
        const done = list.filter((c) => stamps[c.code]).length;
        return (
          <section key={cont} className="mb-7">
            <div className="mb-2.5 flex items-center justify-between">
              <h3 className="font-bold text-white" style={{ fontFamily: "var(--font-display)" }}>
                {cont}
              </h3>
              <span className="text-xs font-semibold text-white/45">
                {done}/{list.length}
              </span>
            </div>
            <div className="mb-3 h-1.5 overflow-hidden rounded-full bg-white/8">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-400 transition-all"
                style={{ width: `${(done / list.length) * 100}%` }}
              />
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
              {list.map((c) => {
                const stamped = !!stamps[c.code];
                return (
                  <button
                    key={c.code}
                    onClick={() => {
                      setOpen(c);
                      sfx.click();
                    }}
                    className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition ${
                      stamped
                        ? "border-amber-300/30 bg-amber-300/10 hover:bg-amber-300/15"
                        : "border-white/8 bg-white/3 opacity-55 hover:opacity-80"
                    }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={flagUrl(c.code, 80)}
                      alt=""
                      loading="lazy"
                      className={`h-5 w-8 rounded-sm border border-white/15 object-cover ${stamped ? "" : "grayscale"}`}
                    />
                    <span className="min-w-0">
                      <span className="block truncate text-xs font-semibold text-white">{c.name}</span>
                      <span className="block text-[10px] text-white/40">{stamped ? "🛂 stamped" : "not visited"}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        );
      })}

      <AnimatePresence>
        {open && <CountryModal country={open} stamped={!!stamps[open.code]} onClose={() => setOpen(null)} />}
      </AnimatePresence>
    </div>
  );
}

function CountryModal({ country, stamped, onClose }: { country: Country; stamped: boolean; onClose: () => void }) {
  const date = useSave((s) => s.stamps[country.code]);
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
    >
      <motion.div
        initial={{ scale: 0.92, y: 16 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.95, opacity: 0 }}
        onClick={(e) => e.stopPropagation()}
        className="glass-bright w-full max-w-md rounded-3xl p-6"
      >
        <div className="mb-4 flex items-center gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={flagUrl(country.code, 160)} alt="" className="h-11 rounded-md border border-white/15 shadow" />
          <div className="min-w-0">
            <h3 className="truncate text-xl font-extrabold text-white" style={{ fontFamily: "var(--font-display)" }}>
              {country.name}
            </h3>
            <p className="text-xs text-white/55">
              {country.capital} · {country.continent}
            </p>
          </div>
          <button onClick={onClose} className="btn-ghost ml-auto h-9 w-9 shrink-0 text-white/70">
            ✕
          </button>
        </div>

        {stamped ? (
          <>
            <div className="grid gap-2 text-sm">
              <div className="rounded-xl bg-white/6 px-4 py-2.5">🗿 <b>Landmark:</b> {country.landmark}</div>
              <div className="rounded-xl bg-white/6 px-4 py-2.5">🍽️ <b>Dish:</b> {country.food}</div>
              <div className="rounded-xl bg-white/6 px-4 py-2.5">💰 <b>Currency:</b> {country.currency}</div>
              <div className="rounded-xl bg-white/6 px-4 py-2.5">🗣️ <b>Language:</b> {country.language}</div>
              <div className="rounded-xl bg-sky-400/10 px-4 py-2.5 text-sky-100/90">💡 {country.fact}</div>
            </div>
            {date && (
              <p className="mt-3 text-center text-[11px] font-semibold tracking-wide text-emerald-300/80">
                🛂 STAMPED {new Date(date).toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" }).toUpperCase()}
              </p>
            )}
          </>
        ) : (
          <p className="rounded-xl bg-white/5 px-4 py-6 text-center text-sm text-white/55">
            🔒 Land here in <b className="text-amber-300">World Tour</b> to stamp your passport and reveal this country's story card.
          </p>
        )}
      </motion.div>
    </motion.div>
  );
}

/* ── Achievements ─────────────────────────────────────────── */

function Achievements() {
  const unlocked = useSave((s) => s.achievements);
  const count = Object.keys(unlocked).length;
  return (
    <div>
      <p className="mb-5 text-sm text-white/55">
        <b className="text-white">{count}</b> of {ACHIEVEMENTS.length} unlocked
      </p>
      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {ACHIEVEMENTS.map((a) => {
          const date = unlocked[a.id];
          return (
            <div
              key={a.id}
              className={`flex items-center gap-3.5 rounded-2xl border px-4 py-3.5 ${
                date ? "border-amber-300/30 bg-amber-300/8" : "border-white/8 bg-white/3 opacity-55"
              }`}
            >
              <span className={`text-3xl ${date ? "" : "grayscale"}`}>{a.icon}</span>
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-white">{a.name}</p>
                <p className="truncate text-xs text-white/50">{a.desc}</p>
                {date && (
                  <p className="text-[10px] font-semibold text-amber-300/80">
                    {new Date(date).toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" })}
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ── Shop ─────────────────────────────────────────────────── */

function Shop() {
  const save = useSave();
  const toast = useToasts((s) => s.push);

  function buy(k: keyof PowerUps) {
    if (save.buyPowerup(k, POWERUP_COSTS[k])) {
      sfx.fanfare();
      burstConfetti(40);
      const current = useSave.getState().powerups[k];
      toast({ icon: POWERUP_INFO[k].icon, title: `${POWERUP_INFO[k].name} purchased!`, sub: `You now own ${current}` });
    } else {
      sfx.wrong();
      toast({ icon: "💸", title: "Not enough miles", sub: "Earn miles by answering questions in any mode" });
    }
  }

  return (
    <div>
      <p className="mb-5 text-sm text-white/55">
        Spend <b className="text-amber-300">✈️ air miles</b> (earned in every mode) on power-ups for World Tour, Time Attack and Survival.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        {(Object.keys(POWERUP_INFO) as (keyof PowerUps)[]).map((k) => (
          <div key={k} className="glass flex items-center gap-4 rounded-2xl p-5">
            <span className="text-4xl">{POWERUP_INFO[k].icon}</span>
            <div className="min-w-0 flex-1">
              <p className="font-bold text-white">{POWERUP_INFO[k].name}</p>
              <p className="text-xs text-white/50">{POWERUP_INFO[k].desc}</p>
              <p className="mt-1 text-[11px] font-semibold text-white/40">Owned: {save.powerups[k]}</p>
            </div>
            <button onClick={() => buy(k)} className="btn-primary shrink-0 px-4 py-2.5 text-xs">
              {POWERUP_COSTS[k]} mi
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
