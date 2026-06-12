"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { milesFor } from "./scoring";
import { setMuted } from "./sound";

export interface PowerUps {
  fifty: number;
  skip: number;
  time: number;
  double: number;
}

export interface Stats {
  flights: number;
  answered: number;
  correct: number;
  longestStreak: number;
  fastestMs: number; // fastest correct answer; Infinity-safe sentinel 999999
  milesLifetime: number;
  partyWins: number;
  powerupsBought: number;
  runs: number;
}

export interface SaveState {
  nickname: string;
  avatar: string;
  sound: boolean;
  home: string | null; // ISO2 of home country
  miles: number;
  xp: number;
  powerups: PowerUps;
  stamps: Record<string, string>; // code -> ISO date stamped
  bests: { tour: number; time: number; survival: number };
  daily: Record<string, { score: number; correct: number; grid: string }>;
  achievements: Record<string, string>; // id -> ISO date unlocked
  stats: Stats;

  // actions
  setNickname: (n: string) => void;
  setAvatar: (a: string) => void;
  toggleSound: () => void;
  setHome: (code: string) => void;
  earn: (points: number) => void; // adds xp + miles
  spendMiles: (n: number) => boolean;
  addStamp: (code: string) => void;
  recordAnswer: (correct: boolean, ms: number, streak: number) => void;
  recordFlight: () => void;
  recordRun: () => void;
  recordPartyWin: () => void;
  recordBest: (mode: "tour" | "time" | "survival", score: number) => boolean;
  recordDaily: (key: string, score: number, correct: number, grid: string) => void;
  usePowerup: (k: keyof PowerUps) => boolean;
  buyPowerup: (k: keyof PowerUps, cost: number) => boolean;
  unlock: (id: string) => boolean;
  resetAll: () => void;
}

const initial = {
  nickname: "Traveler",
  avatar: "🧭",
  sound: true,
  home: null as string | null,
  miles: 120,
  xp: 0,
  powerups: { fifty: 2, skip: 1, time: 1, double: 1 },
  stamps: {},
  bests: { tour: 0, time: 0, survival: 0 },
  daily: {},
  achievements: {},
  stats: {
    flights: 0,
    answered: 0,
    correct: 0,
    longestStreak: 0,
    fastestMs: 999999,
    milesLifetime: 0,
    partyWins: 0,
    powerupsBought: 0,
    runs: 0,
  },
};

export const useSave = create<SaveState>()(
  persist(
    (set, get) => ({
      ...initial,

      setNickname: (n) => set({ nickname: n.slice(0, 16) || "Traveler" }),
      setAvatar: (a) => set({ avatar: a }),
      toggleSound: () => {
        const next = !get().sound;
        setMuted(!next);
        set({ sound: next });
      },
      setHome: (code) => set({ home: code }),

      earn: (points) => {
        const m = milesFor(points);
        set((s) => ({
          xp: s.xp + points,
          miles: s.miles + m,
          stats: { ...s.stats, milesLifetime: s.stats.milesLifetime + m },
        }));
      },

      spendMiles: (n) => {
        if (get().miles < n) return false;
        set((s) => ({ miles: s.miles - n }));
        return true;
      },

      addStamp: (code) =>
        set((s) =>
          s.stamps[code]
            ? s
            : { stamps: { ...s.stamps, [code]: new Date().toISOString() } },
        ),

      recordAnswer: (correct, ms, streak) =>
        set((s) => ({
          stats: {
            ...s.stats,
            answered: s.stats.answered + 1,
            correct: s.stats.correct + (correct ? 1 : 0),
            longestStreak: Math.max(s.stats.longestStreak, streak),
            fastestMs: correct ? Math.min(s.stats.fastestMs, ms) : s.stats.fastestMs,
          },
        })),

      recordFlight: () =>
        set((s) => ({ stats: { ...s.stats, flights: s.stats.flights + 1 } })),

      recordRun: () => set((s) => ({ stats: { ...s.stats, runs: s.stats.runs + 1 } })),

      recordPartyWin: () =>
        set((s) => ({ stats: { ...s.stats, partyWins: s.stats.partyWins + 1 } })),

      recordBest: (mode, score) => {
        if (score <= get().bests[mode]) return false;
        set((s) => ({ bests: { ...s.bests, [mode]: score } }));
        return true;
      },

      recordDaily: (key, score, correct, grid) =>
        set((s) => ({ daily: { ...s.daily, [key]: { score, correct, grid } } })),

      usePowerup: (k) => {
        if (get().powerups[k] <= 0) return false;
        set((s) => ({ powerups: { ...s.powerups, [k]: s.powerups[k] - 1 } }));
        return true;
      },

      buyPowerup: (k, cost) => {
        if (!get().spendMiles(cost)) return false;
        set((s) => ({
          powerups: { ...s.powerups, [k]: s.powerups[k] + 1 },
          stats: { ...s.stats, powerupsBought: s.stats.powerupsBought + 1 },
        }));
        return true;
      },

      unlock: (id) => {
        if (get().achievements[id]) return false;
        set((s) => ({
          achievements: { ...s.achievements, [id]: new Date().toISOString() },
        }));
        return true;
      },

      resetAll: () => set({ ...initial }),
    }),
    {
      name: "globe-trotter-v1",
      storage: createJSONStorage(() => localStorage),
      skipHydration: true, // rehydrated after mount to avoid SSR mismatch
      onRehydrateStorage: () => (state) => {
        if (state) setMuted(!state.sound);
      },
    },
  ),
);

// ── Toasts (ephemeral, not persisted) ─────────────────────────
export interface Toast {
  id: number;
  icon: string;
  title: string;
  sub?: string;
}

interface ToastState {
  toasts: Toast[];
  push: (t: Omit<Toast, "id">) => void;
  dismiss: (id: number) => void;
}

let toastId = 0;

export const useToasts = create<ToastState>((set) => ({
  toasts: [],
  push: (t) => {
    const id = ++toastId;
    set((s) => ({ toasts: [...s.toasts.slice(-3), { ...t, id }] }));
    setTimeout(() => set((s) => ({ toasts: s.toasts.filter((x) => x.id !== id) })), 3800);
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((x) => x.id !== id) })),
}));
