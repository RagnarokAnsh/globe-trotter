"use client";

import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Hearts, MilesPill, Mounted, ScorePill, StreakBadge, TopBar } from "@/components/Hud";
import { QuestionCard, type AnswerResult } from "@/components/QuestionCard";
import { ResultsScreen } from "@/components/ResultsScreen";
import { StampCard } from "@/components/StampCard";
import { checkAchievements } from "@/lib/achievements";
import { byCode, flagUrl, neighborsOf } from "@/lib/countries";
import { distanceKm, formatKm } from "@/lib/geo";
import { randomQuestion, roundFor } from "@/lib/questions";
import { randomRng, type RNG } from "@/lib/rng";
import { answerPoints, distanceBonus, QUESTION_SECONDS } from "@/lib/scoring";
import { sfx } from "@/lib/sound";
import { useSave, useToasts } from "@/lib/store";
import type { Arc, Country, Question } from "@/lib/types";

const GlobeView = dynamic(() => import("@/components/GlobeView"), {
  ssr: false,
  loading: () => (
    <div className="absolute inset-0 flex items-center justify-center">
      <span className="animate-pulse text-sm text-white/40">Spinning up the planet…</span>
    </div>
  ),
});

export default function PlayClient() {
  const mode = (useSearchParams().get("mode") ?? "tour") as "tour" | "time" | "survival";
  if (mode === "time" || mode === "survival") return <ArcadeGame mode={mode} />;
  return <TourGame />;
}

/* ════════════════════════ WORLD TOUR ════════════════════════ */

type TourPhase = "home" | "pick" | "quiz" | "landed" | "over";

function TourGame() {
  const save = useSave();
  const toast = useToasts((s) => s.push);
  const rngRef = useRef<RNG>(randomRng());

  // Constant initial state keeps SSR markup and first client render identical;
  // the effect below moves past "home" once the persisted save rehydrates.
  const [phase, setPhase] = useState<TourPhase>("home");
  const [current, setCurrent] = useState<string | null>(null);
  const [selDest, setSelDest] = useState<Country | null>(null);
  const [homePreview, setHomePreview] = useState<Country | null>(null);
  const [lives, setLives] = useState(3);
  const [score, setScore] = useState(0);
  const scoreRef = useRef(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [flights, setFlights] = useState(0);
  const [arcs, setArcs] = useState<Arc[]>([]);
  const [qs, setQs] = useState<Question[]>([]);
  const [qIdx, setQIdx] = useState(0);
  const [qSeq, setQSeq] = useState(0);
  const [roundCorrect, setRoundCorrect] = useState(0);
  const [roundPts, setRoundPts] = useState(0);
  const [landed, setLanded] = useState<{ pts: number; km: number } | null>(null);
  const [isBest, setIsBest] = useState(false);

  useEffect(() => {
    if (save.home && phase === "home" && !homePreview) {
      setCurrent(save.home);
      setPhase("pick");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [save.home]);

  const cur = current ? byCode(current) : undefined;
  const visited = useMemo(
    () => Object.keys(save.stamps),
    [save.stamps],
  );
  const neighborCodes = useMemo(
    () => (cur ? neighborsOf(cur).map((n) => n.code) : []),
    [cur],
  );

  const focus = useMemo(() => {
    const target =
      phase === "quiz" || phase === "landed" ? selDest : homePreview ?? cur ?? null;
    return target ? { lat: target.lat, lng: target.lng } : null;
  }, [phase, selDest, homePreview, cur]);

  function chooseHome(code: string) {
    const c = byCode(code);
    if (c) {
      setHomePreview(c);
      sfx.click();
    }
  }

  function confirmHome() {
    if (!homePreview) return;
    save.setHome(homePreview.code);
    save.addStamp(homePreview.code);
    setCurrent(homePreview.code);
    setHomePreview(null);
    setPhase("pick");
    sfx.stamp();
    toast({ icon: "🏠", title: `Home set: ${homePreview.name}`, sub: "Pick any country to fly there" });
  }

  function pickDest(code: string) {
    if (code === current) return;
    if (save.stamps[code]) {
      toast({ icon: "🛂", title: "Already stamped!", sub: "Pick somewhere you haven't been" });
      return;
    }
    const c = byCode(code);
    if (c) {
      setSelDest(c);
      sfx.click();
    }
  }

  function board() {
    if (!selDest) return;
    setQs(roundFor(selDest, rngRef.current));
    setQIdx(0);
    setQSeq((s) => s + 1);
    setRoundCorrect(0);
    setRoundPts(0);
    setPhase("quiz");
    sfx.takeoff();
  }

  function onAnswer(r: AnswerResult) {
    const q = qs[qIdx];
    let pts = 0;
    let newStreak = streak;
    let newCorrect = roundCorrect;
    if (!r.skipped) {
      newStreak = r.correct ? streak + 1 : 0;
      save.recordAnswer(r.correct, r.ms, newStreak);
      if (r.correct) {
        pts = answerPoints({ tier: q.country.tier, msLeft: r.msLeft, msTotal: r.msTotal, streak, double: r.double });
        newCorrect += 1;
        save.earn(pts);
      }
      setStreak(newStreak);
      setBestStreak((b) => Math.max(b, newStreak));
    }
    const totalPts = roundPts + pts;
    setScore((s) => {
      const next = s + pts;
      scoreRef.current = next;
      return next;
    });
    setRoundPts(totalPts);
    setRoundCorrect(newCorrect);

    if (qIdx < qs.length - 1) {
      setQIdx((i) => i + 1);
      setQSeq((s) => s + 1);
    } else {
      finishRound(newCorrect, totalPts);
    }
  }

  function finishRound(correctCount: number, ptsTotal: number) {
    if (!selDest || !cur) return;
    if (correctCount >= 2) {
      const km = distanceKm(cur, selDest);
      const bonus = distanceBonus(km);
      save.earn(bonus);
      setScore((s) => {
        const next = s + bonus;
        scoreRef.current = next;
        return next;
      });
      save.addStamp(selDest.code);
      save.recordFlight();
      setFlights((f) => f + 1);
      setArcs((a) => [
        ...a.slice(-14),
        { startLat: cur.lat, startLng: cur.lng, endLat: selDest.lat, endLng: selDest.lng, color: "#f6c35c" },
      ]);
      setCurrent(selDest.code);
      setLanded({ pts: ptsTotal + bonus, km });
      setPhase("landed");
      sfx.stamp();
      checkAchievements();
    } else {
      const left = lives - 1;
      setLives(left);
      toast({ icon: "🌩️", title: `Turbulence! Flight to ${selDest.name} failed`, sub: left > 0 ? `${left} ${left === 1 ? "heart" : "hearts"} left` : "Out of hearts" });
      setSelDest(null);
      if (left <= 0) endRun();
      else setPhase("pick");
    }
  }

  function endRun() {
    save.recordRun();
    setIsBest(save.recordBest("tour", scoreRef.current));
    setPhase("over");
    checkAchievements();
  }

  const interactive = phase === "home" || phase === "pick";

  return (
    <div className="relative h-dvh overflow-hidden">
      <GlobeView
        visited={visited}
        current={current}
        highlight={phase === "pick" ? neighborCodes : []}
        arcs={arcs}
        focus={focus}
        idleRotate={phase === "home" && !homePreview}
        interactive={interactive}
        heat={Math.min(streak / 8, 1)}
        onCountryClick={phase === "home" ? chooseHome : pickDest}
      />

      <div className="pointer-events-none absolute inset-x-0 top-0 z-20">
        <div className="pointer-events-auto">
          <TopBar
            title="World Tour"
            right={
              <>
                <StreakBadge streak={streak} />
                <ScorePill score={score} />
                <MilesPill />
              </>
            }
          />
        </div>
        <div className="flex justify-center">
          <Mounted>
            <div className="glass pointer-events-auto flex items-center gap-4 rounded-full px-4 py-1.5">
              <Hearts lives={lives} />
              <span className="text-xs font-semibold text-white/55">🛫 {flights} flights</span>
              {phase === "pick" && (
                <button onClick={endRun} className="text-xs font-bold text-red-300/90 hover:text-red-300">
                  End trip
                </button>
              )}
            </div>
          </Mounted>
        </div>
      </div>

      {/* bottom sheet */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex justify-center p-4 sm:p-6">
        <div className="pointer-events-auto w-full max-w-xl">
          <AnimatePresence mode="wait">
            {phase === "home" && (
              <motion.div key="home" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 24 }} className="glass rounded-3xl p-5 text-center">
                <h2 className="mb-1 text-lg font-bold text-white" style={{ fontFamily: "var(--font-display)" }}>
                  🏠 Choose your home country
                </h2>
                <p className="mb-3 text-sm text-white/55">Spin the globe and tap where your journey begins.</p>
                {homePreview && (
                  <div className="flex items-center justify-center gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={flagUrl(homePreview.code, 80)} alt="" className="h-6 rounded border border-white/15" />
                    <span className="font-bold text-white">{homePreview.name}</span>
                    <button onClick={confirmHome} className="btn-primary px-4 py-2 text-sm">
                      Start here ✓
                    </button>
                  </div>
                )}
              </motion.div>
            )}

            {phase === "pick" && (
              <motion.div key="pick" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 24 }} className="glass rounded-3xl p-5">
                {selDest ? (
                  <div className="flex flex-wrap items-center gap-4">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={flagUrl(selDest.code, 160)} alt="" className="h-10 rounded-md border border-white/15 shadow" />
                    <div className="min-w-0 flex-1">
                      <h3 className="truncate text-lg font-bold text-white" style={{ fontFamily: "var(--font-display)" }}>
                        {selDest.name}
                        {cur && neighborCodes.includes(selDest.code) && (
                          <span className="ml-2 rounded-full bg-cyan-400/20 px-2 py-0.5 align-middle text-[10px] font-bold text-cyan-300">NEIGHBOR</span>
                        )}
                      </h3>
                      <p className="text-xs text-white/55">
                        {selDest.continent}
                        {cur ? ` · ${formatKm(distanceKm(cur, selDest))} away · bigger distance = bigger bonus` : ""}
                      </p>
                    </div>
                    <button onClick={board} className="btn-primary px-5 py-2.5 text-sm">
                      Board flight 🛫
                    </button>
                  </div>
                ) : (
                  <p className="text-center text-sm text-white/60">
                    🌍 Tap a country to fly there — answer <b className="text-white/85">2 of 3</b> questions to land and stamp your passport.
                  </p>
                )}
              </motion.div>
            )}

            {phase === "quiz" && selDest && qs[qIdx] && (
              <motion.div key={`q-${qSeq}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <p className="mb-2 text-center text-xs font-semibold tracking-wide text-white/55">
                  ✈️ EN ROUTE TO {selDest.name.toUpperCase()} · {roundCorrect}/{qIdx} correct so far
                </p>
                <QuestionCard
                  key={qSeq}
                  question={qs[qIdx]}
                  index={qIdx}
                  total={qs.length}
                  seconds={QUESTION_SECONDS.tour}
                  onDone={onAnswer}
                />
              </motion.div>
            )}

            {phase === "landed" && selDest && landed && (
              <motion.div key="landed" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <StampCard
                  country={selDest}
                  points={landed.pts}
                  distanceKm={landed.km}
                  onContinue={() => {
                    setSelDest(null);
                    setLanded(null);
                    setPhase("pick");
                  }}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {phase === "over" && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm">
          <ResultsScreen
            emoji={flights >= 5 ? "🏆" : flights >= 2 ? "🧳" : "🛬"}
            title="Trip complete"
            score={score}
            isBest={isBest}
            stats={[
              { label: "Countries", value: `${flights}` },
              { label: "Best streak", value: `${bestStreak}` },
              { label: "Passport total", value: `${Object.keys(save.stamps).length}` },
              { label: "Hearts left", value: `${lives}` },
            ]}
            onRestart={() => {
              setPhase("pick");
              setCurrent(save.home);
              setLives(3);
              setScore(0);
              scoreRef.current = 0;
              setStreak(0);
              setBestStreak(0);
              setFlights(0);
              setArcs([]);
              setSelDest(null);
              setIsBest(false);
            }}
            restartLabel="New trip"
          />
        </div>
      )}
    </div>
  );
}

/* ═══════════════════ TIME ATTACK / SURVIVAL ═══════════════════ */

const TIME_LIMIT_MS = 60_000;

function ArcadeGame({ mode }: { mode: "time" | "survival" }) {
  const save = useSave();
  const rngRef = useRef<RNG>(randomRng());
  const prevRef = useRef<Country | null>(null);

  const makeQuestion = (count: number): Question => {
    const maxTier = mode === "survival" ? (count < 4 ? 1 : count < 10 ? 2 : 3) : 3;
    return randomQuestion(rngRef.current, maxTier as 1 | 2 | 3);
  };

  // Generated after mount — random questions during SSR would mismatch hydration.
  const [q, setQ] = useState<Question | null>(null);
  const [seq, setSeq] = useState(0);
  const [count, setCount] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [lives, setLives] = useState(3);
  const [globalMs, setGlobalMs] = useState(TIME_LIMIT_MS);
  const [arcs, setArcs] = useState<Arc[]>([]);
  const [gold, setGold] = useState<string[]>([]);
  const [over, setOver] = useState(false);
  const [isBest, setIsBest] = useState(false);

  useEffect(() => {
    const nq = makeQuestion(0);
    prevRef.current = nq.country;
    setQ(nq);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const seconds =
    mode === "time"
      ? Math.max(3, Math.min(QUESTION_SECONDS.time, Math.ceil(globalMs / 1000)))
      : Math.max(7, Math.round(QUESTION_SECONDS.survival - count * 0.5));

  function next(newCount: number) {
    const nq = makeQuestion(newCount);
    const prev = prevRef.current;
    if (prev) {
      setArcs((a) => [
        ...a.slice(-5),
        { startLat: prev.lat, startLng: prev.lng, endLat: nq.country.lat, endLng: nq.country.lng, color: "#22d3ee" },
      ]);
    }
    prevRef.current = nq.country;
    setQ(nq);
    setSeq((s) => s + 1);
  }

  function finish(finalScore: number) {
    save.recordRun();
    setIsBest(save.recordBest(mode, finalScore));
    setOver(true);
    checkAchievements();
  }

  function onAnswer(r: AnswerResult) {
    if (!q) return;
    let pts = 0;
    let newStreak = streak;
    if (!r.skipped) {
      newStreak = r.correct ? streak + 1 : 0;
      save.recordAnswer(r.correct, r.ms, newStreak);
      if (r.correct) {
        pts = answerPoints({ tier: q.country.tier, msLeft: r.msLeft, msTotal: r.msTotal, streak, double: r.double });
        save.earn(pts);
        setGold((g) => (g.includes(q.country.code) ? g : [...g, q.country.code]));
        setCorrectCount((c) => c + 1);
      }
      setStreak(newStreak);
      setBestStreak((b) => Math.max(b, newStreak));
    }
    const newScore = score + pts;
    setScore(newScore);
    const newCount = count + 1;
    setCount(newCount);

    if (mode === "time") {
      const left = globalMs - r.ms;
      setGlobalMs(left);
      if (left <= 600) return finish(newScore);
    } else if (!r.correct && !r.skipped) {
      const l = lives - 1;
      setLives(l);
      if (l <= 0) return finish(newScore);
    }
    next(newCount);
    checkAchievements();
  }

  const title = mode === "time" ? "Time Attack" : "Survival";

  return (
    <div className="relative h-dvh overflow-hidden">
      <GlobeView
        visited={gold}
        current={q?.country.code ?? null}
        arcs={arcs}
        focus={q ? { lat: q.country.lat, lng: q.country.lng } : null}
        idleRotate={false}
        heat={Math.min(streak / 8, 1)}
      />

      <div className="pointer-events-none absolute inset-x-0 top-0 z-20">
        <div className="pointer-events-auto">
          <TopBar
            title={title}
            right={
              <>
                <StreakBadge streak={streak} />
                <ScorePill score={score} />
              </>
            }
          />
        </div>
        <div className="flex justify-center">
          <div className="glass pointer-events-auto flex items-center gap-4 rounded-full px-4 py-1.5 text-xs font-semibold text-white/65">
            {mode === "time" ? (
              <span className={globalMs < 15000 ? "font-bold text-red-300" : ""}>
                ⏳ ~{Math.max(0, Math.ceil(globalMs / 1000))}s on the clock
              </span>
            ) : (
              <Hearts lives={lives} />
            )}
            <span>❓ {count} answered</span>
            <span>✅ {correctCount}</span>
          </div>
        </div>
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex justify-center p-4 sm:p-6">
        <div className="pointer-events-auto w-full max-w-xl">
          {!over && q && (
            <QuestionCard
              key={seq}
              question={q}
              index={count}
              total={0}
              seconds={seconds}
              onDone={onAnswer}
            />
          )}
        </div>
      </div>

      {over && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm">
          <ResultsScreen
            emoji={mode === "time" ? "⏱️" : "💀"}
            title={mode === "time" ? "Time's up!" : "Journey over"}
            score={score}
            isBest={isBest}
            stats={[
              { label: "Questions", value: `${count}` },
              { label: "Correct", value: `${correctCount}` },
              { label: "Best streak", value: `${bestStreak}` },
              { label: "Accuracy", value: count ? `${Math.round((correctCount / count) * 100)}%` : "—" },
            ]}
            onRestart={() => {
              rngRef.current = randomRng();
              const nq = makeQuestion(0);
              prevRef.current = nq.country;
              setQ(nq);
              setSeq((s) => s + 1);
              setCount(0);
              setCorrectCount(0);
              setScore(0);
              setStreak(0);
              setBestStreak(0);
              setLives(3);
              setGlobalMs(TIME_LIMIT_MS);
              setArcs([]);
              setGold([]);
              setOver(false);
              setIsBest(false);
            }}
          />
        </div>
      )}
    </div>
  );
}
