import { COUNTRIES } from "./countries";
import { sfx } from "./sound";
import { useSave, useToasts, type SaveState } from "./store";

export interface AchievementDef {
  id: string;
  icon: string;
  name: string;
  desc: string;
  check: (s: SaveState) => boolean;
}

function continentDone(s: SaveState, continent: string): boolean {
  const all = COUNTRIES.filter((c) => c.continent === continent);
  return all.every((c) => s.stamps[c.code]);
}

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: "first_flight", icon: "🛫", name: "First Flight", desc: "Land in your first country", check: (s) => s.stats.flights >= 1 },
  { id: "jet_setter", icon: "🧳", name: "Jet Setter", desc: "Collect 10 passport stamps", check: (s) => Object.keys(s.stamps).length >= 10 },
  { id: "explorer", icon: "🗺️", name: "Explorer", desc: "Collect 25 passport stamps", check: (s) => Object.keys(s.stamps).length >= 25 },
  { id: "globetrotter", icon: "🌍", name: "Globetrotter", desc: "Collect 50 passport stamps", check: (s) => Object.keys(s.stamps).length >= 50 },
  { id: "world_legend", icon: "👑", name: "World Legend", desc: "Stamp every country in the atlas", check: (s) => Object.keys(s.stamps).length >= COUNTRIES.length },
  { id: "streak5", icon: "🔥", name: "On a Roll", desc: "Reach a 5-answer streak", check: (s) => s.stats.longestStreak >= 5 },
  { id: "streak10", icon: "☄️", name: "Unstoppable", desc: "Reach a 10-answer streak", check: (s) => s.stats.longestStreak >= 10 },
  { id: "speedster", icon: "⚡", name: "Speedster", desc: "Answer correctly in under 2.5 seconds", check: (s) => s.stats.fastestMs <= 2500 },
  { id: "centurion", icon: "💯", name: "Centurion", desc: "Answer 100 questions", check: (s) => s.stats.answered >= 100 },
  { id: "frequent_flyer", icon: "✈️", name: "Frequent Flyer", desc: "Earn 5,000 lifetime air miles", check: (s) => s.stats.milesLifetime >= 5000 },
  { id: "big_spender", icon: "🛍️", name: "Duty-Free Devotee", desc: "Buy 3 power-ups from the shop", check: (s) => s.stats.powerupsBought >= 3 },
  { id: "party_animal", icon: "🎉", name: "Party Animal", desc: "Win a hot-seat party race", check: (s) => s.stats.partyWins >= 1 },
  { id: "daily_player", icon: "📅", name: "Daily Devotion", desc: "Complete a Daily Challenge", check: (s) => Object.keys(s.daily).length >= 1 },
  { id: "daily_perfect", icon: "🌟", name: "Perfect Day", desc: "Score 10/10 on a Daily Challenge", check: (s) => Object.values(s.daily).some((d) => d.correct >= 10) },
  { id: "cont_europe", icon: "🏰", name: "European Tour", desc: "Stamp every country in Europe", check: (s) => continentDone(s, "Europe") },
  { id: "cont_asia", icon: "🏯", name: "Asian Odyssey", desc: "Stamp every country in Asia", check: (s) => continentDone(s, "Asia") },
  { id: "cont_africa", icon: "🦁", name: "African Safari", desc: "Stamp every country in Africa", check: (s) => continentDone(s, "Africa") },
  { id: "cont_na", icon: "🗽", name: "North American Trek", desc: "Stamp every country in North America", check: (s) => continentDone(s, "North America") },
  { id: "cont_sa", icon: "🦜", name: "South American Saga", desc: "Stamp every country in South America", check: (s) => continentDone(s, "South America") },
  { id: "cont_oceania", icon: "🏝️", name: "Pacific Wanderer", desc: "Stamp every country in Oceania", check: (s) => continentDone(s, "Oceania") },
];

/** Evaluate all achievements against the current save; toast + chime on new unlocks. */
export function checkAchievements() {
  const save = useSave.getState();
  const toast = useToasts.getState().push;
  for (const a of ACHIEVEMENTS) {
    if (!save.achievements[a.id] && a.check(save)) {
      if (save.unlock(a.id)) {
        sfx.unlock();
        toast({ icon: a.icon, title: `Achievement: ${a.name}`, sub: a.desc });
      }
    }
  }
}
