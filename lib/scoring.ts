// Scoring: base points by difficulty tier, a speed bonus for fast answers,
// and a streak multiplier that ramps with consecutive correct answers.

export const QUESTION_SECONDS: Record<string, number> = {
  tour: 20,
  survival: 15,
  daily: 18,
  party: 15,
  time: 12,
};

export function basePoints(tier: 1 | 2 | 3): number {
  return tier === 1 ? 100 : tier === 2 ? 150 : 200;
}

/** streak = consecutive correct answers BEFORE this one. Caps at 2.5×. */
export function streakMultiplier(streak: number): number {
  return Math.min(1 + streak * 0.15, 2.5);
}

export function answerPoints(opts: {
  tier: 1 | 2 | 3;
  msLeft: number;
  msTotal: number;
  streak: number;
  double?: boolean;
}): number {
  const speed = Math.round(80 * Math.max(0, opts.msLeft) / opts.msTotal);
  let pts = Math.round((basePoints(opts.tier) + speed) * streakMultiplier(opts.streak));
  if (opts.double) pts *= 2;
  return pts;
}

/** Long-haul flights pay better: ~25 pts per 1,000 km. */
export function distanceBonus(km: number): number {
  return Math.round(km / 40);
}

export function milesFor(points: number): number {
  return Math.max(1, Math.round(points / 10));
}

// ── Levels ──────────────────────────────────────────────────
const RANKS = [
  "Backpacker",
  "Tourist",
  "Wayfarer",
  "Explorer",
  "Voyager",
  "Jetsetter",
  "Navigator",
  "Globetrotter",
  "Pathfinder",
  "World Legend",
];

export function levelFromXp(xp: number): number {
  return Math.floor(Math.sqrt(xp / 250)) + 1;
}

export function xpForLevel(level: number): number {
  return (level - 1) ** 2 * 250;
}

export function rankForLevel(level: number): string {
  return RANKS[Math.min(RANKS.length - 1, Math.floor((level - 1) / 2))];
}

export const POWERUP_COSTS = { fifty: 30, skip: 40, time: 25, double: 50 } as const;

export const POWERUP_INFO: Record<
  keyof typeof POWERUP_COSTS,
  { name: string; icon: string; desc: string }
> = {
  fifty: { name: "50 / 50", icon: "✂️", desc: "Remove two wrong answers" },
  skip: { name: "Skip", icon: "⏭️", desc: "Skip the question, keep your streak" },
  time: { name: "Extra Time", icon: "⏰", desc: "+8 seconds on the clock" },
  double: { name: "Double Up", icon: "✨", desc: "Double points for this question" },
};
