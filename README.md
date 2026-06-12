# 🌍 Globe Trotter — Travel the World Trivia

Answer questions to fly between **128 countries** on a 3D globe. Stamp your
passport, build streaks, buy power-ups with air miles, race friends, and
conquer the daily challenge.

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Game modes

| Mode | What it is |
| --- | --- |
| 🌍 **World Tour** | Pick a destination on the globe, answer 2-of-3 questions to land. Stamps, hearts, distance bonuses. |
| ⏱️ **Time Attack** | 60 seconds of rapid-fire questions around the planet. |
| 💀 **Survival** | 3 lives, shrinking timers, harder countries as you go. |
| 📅 **Daily Challenge** | The same 10 questions for every player today — share your emoji grid. |
| 🎉 **Party Race** | 2–4 player hot-seat multiplayer: first to clear a 6-stop route around the world wins. |
| 🛂 **Passport & Atlas** | Stamps per continent, story cards, 20 achievements, and the duty-free power-up shop. |

## Scoring

- Base points by country difficulty (100 / 150 / 200)
- Speed bonus — answer faster, earn more
- Streak multiplier up to **2.5×** (the globe's atmosphere heats up gold)
- Distance bonus in World Tour — long-haul flights pay more
- Every point also earns **air miles** to spend on power-ups (50/50, Skip, Extra Time, Double Up)

## Tech

Next.js 15 (App Router) · TypeScript · Tailwind CSS v4 · react-globe.gl /
three.js · Zustand (localStorage persistence) · Framer Motion · Web Audio
synth (no audio assets).

Progress is saved automatically in the browser via `localStorage` — no
account needed. Flags load from [flagcdn.com](https://flagcdn.com); the
world geometry ships locally in `public/data/countries.geojson`.

## Roadmap

- Online rooms with 4-letter codes (PartyKit) for live remote races
- Global daily-challenge leaderboard (serverless KV, nickname-based)
- AI-generated question packs via Vercel AI Gateway
