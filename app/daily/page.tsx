"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { MilesPill, ScorePill, StreakBadge, TopBar } from "@/components/Hud";
import { QuestionCard, type AnswerResult } from "@/components/QuestionCard";
import { ResultsScreen } from "@/components/ResultsScreen";
import { checkAchievements } from "@/lib/achievements";
import { dailyQuestions } from "@/lib/questions";
import { todayKey } from "@/lib/rng";
import { answerPoints, QUESTION_SECONDS } from "@/lib/scoring";
import { useSave, useToasts } from "@/lib/store";
import type { Arc } from "@/lib/types";

const GlobeView = dynamic(() => import("@/components/GlobeView"), { ssr: false });

export default function DailyPage() {
  const key = todayKey();
  const save = useSave();
  const toast = useToasts((s) => s.push);
  const questions = useMemo(() => dailyQuestions(key), [key]);

  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [grid, setGrid] = useState("");
  const [arcs, setArcs] = useState<Arc[]>([]);
  const [gold, setGold] = useState<string[]>([]);
  const [finished, setFinished] = useState(false);
  // Wait for mount (and store rehydration) before deciding played/unplayed —
  // keeps SSR markup and the first client render identical.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const done = mounted ? save.daily[key] : undefined;
  const playing = mounted && !done && !finished;
  const q = questions[Math.min(idx, questions.length - 1)];

  function onAnswer(r: AnswerResult) {
    let pts = 0;
    const newStreak = r.correct ? streak + 1 : 0;
    save.recordAnswer(r.correct, r.ms, newStreak);
    if (r.correct) {
      pts = answerPoints({ tier: q.country.tier, msLeft: r.msLeft, msTotal: r.msTotal, streak, double: r.double });
      save.earn(pts);
      setGold((g) => [...g, q.country.code]);
    }
    setStreak(newStreak);
    const newScore = score + pts;
    const newGrid = grid + (r.correct ? "🟩" : "🟥");
    setScore(newScore);
    setGrid(newGrid);

    const nextIdx = idx + 1;
    if (nextIdx < questions.length) {
      const a = q.country;
      const b = questions[nextIdx].country;
      setArcs((arr) => [...arr.slice(-5), { startLat: a.lat, startLng: a.lng, endLat: b.lat, endLng: b.lng, color: "#a78bfa" }]);
      setIdx(nextIdx);
    } else {
      const correct = [...newGrid].filter((c) => c === "🟩").length;
      save.recordDaily(key, newScore, correct, newGrid);
      setFinished(true);
      checkAchievements();
    }
  }

  function share(result: { score: number; correct: number; grid: string }) {
    const text = `🌍 Globe Trotter Daily ${key}\n${result.grid}\n${result.correct}/10 correct · ${result.score.toLocaleString()} pts`;
    navigator.clipboard
      .writeText(text)
      .then(() => toast({ icon: "📋", title: "Result copied!", sub: "Paste it to challenge your friends" }))
      .catch(() => toast({ icon: "⚠️", title: "Couldn't copy", sub: text }));
  }

  return (
    <div className="relative h-dvh overflow-hidden">
      <GlobeView
        visited={gold}
        current={playing ? q.country.code : null}
        arcs={arcs}
        focus={playing ? { lat: q.country.lat, lng: q.country.lng } : null}
        idleRotate={!playing}
        heat={Math.min(streak / 8, 1)}
      />

      <div className="pointer-events-none absolute inset-x-0 top-0 z-20">
        <div className="pointer-events-auto">
          <TopBar
            title={`Daily Challenge · ${key}`}
            right={
              <>
                <StreakBadge streak={streak} />
                <ScorePill score={done ? done.score : score} />
                <MilesPill />
              </>
            }
          />
        </div>
        {playing && (
          <div className="flex justify-center">
            <div className="glass pointer-events-auto rounded-full px-4 py-1.5 text-sm tracking-widest">
              {grid}
              <span className="text-white/30">{"⬜".repeat(Math.max(0, questions.length - [...grid].length))}</span>
            </div>
          </div>
        )}
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex justify-center p-4 sm:p-6">
        <div className="pointer-events-auto w-full max-w-xl">
          {playing && (
            <QuestionCard
              key={idx}
              question={q}
              index={idx}
              total={questions.length}
              seconds={QUESTION_SECONDS.daily}
              usePowerups={false}
              onDone={onAnswer}
            />
          )}
        </div>
      </div>

      {mounted && !playing && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm">
          {done && !finished ? (
            <motion.div initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} className="glass w-full max-w-md rounded-3xl p-7 text-center">
              <div className="mb-2 text-5xl">📅</div>
              <h2 className="mb-1 text-2xl font-extrabold text-white" style={{ fontFamily: "var(--font-display)" }}>
                You played today!
              </h2>
              <p className="mb-4 text-sm text-white/55">Come back tomorrow for a fresh route around the world.</p>
              <p className="mb-2 text-2xl tracking-widest">{done.grid}</p>
              <p className="text-gradient-gold mb-5 text-4xl font-black" style={{ fontFamily: "var(--font-display)" }}>
                {done.score.toLocaleString()} pts
              </p>
              <div className="flex gap-2.5">
                <button onClick={() => share(done)} className="btn-primary flex-1 px-4 py-3 text-sm">
                  Share result 📋
                </button>
                <a href="/" className="btn-ghost flex flex-1 items-center justify-center px-4 py-3 text-sm font-semibold text-white">
                  Main menu
                </a>
              </div>
            </motion.div>
          ) : (
            (() => {
              const correctCount = [...grid].filter((c) => c === "🟩").length;
              return (
                <ResultsScreen
                  emoji={correctCount === 10 ? "🌟" : "📅"}
                  title="Daily complete!"
                  score={score}
                  isBest={false}
                  stats={[
                    { label: "Correct", value: `${correctCount}/10` },
                    { label: "Result", value: grid || "—" },
                    { label: "Streak peak", value: `${streak}` },
                    { label: "Next daily", value: "tomorrow" },
                  ]}
                  onRestart={() => share({ score, correct: correctCount, grid })}
                  restartLabel="Share result 📋"
                  extra={<p className="mb-4 text-xl tracking-widest">{grid}</p>}
                />
              );
            })()
          )}
        </div>
      )}
    </div>
  );
}
