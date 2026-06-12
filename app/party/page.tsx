"use client";

// Party Race — hot-seat multiplayer on one device. Players take turns
// answering questions about their next stop on a shared route around the
// world; first traveler to complete the route wins.

import dynamic from "next/dynamic";
import { useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { burstConfetti } from "@/components/Confetti";
import { TopBar } from "@/components/Hud";
import { QuestionCard, type AnswerResult } from "@/components/QuestionCard";
import { checkAchievements } from "@/lib/achievements";
import { flagUrl } from "@/lib/countries";
import { partyRoute, questionFor } from "@/lib/questions";
import { randomRng, type RNG } from "@/lib/rng";
import { answerPoints, QUESTION_SECONDS } from "@/lib/scoring";
import { sfx } from "@/lib/sound";
import { useSave } from "@/lib/store";
import type { Arc, Country, PartyPlayer } from "@/lib/types";

const GlobeView = dynamic(() => import("@/components/GlobeView"), { ssr: false });

const PLAYER_STYLES = [
  { emoji: "🦊", color: "#f6c35c" },
  { emoji: "🐼", color: "#22d3ee" },
  { emoji: "🦁", color: "#a78bfa" },
  { emoji: "🐸", color: "#4ade80" },
];

const ROUTE_LEN = 6;
const MAX_ROUNDS = 14;

type Phase = "setup" | "handoff" | "question" | "result" | "over";

export default function PartyPage() {
  const recordPartyWin = useSave((s) => s.recordPartyWin);
  const rngRef = useRef<RNG>(randomRng());

  const [phase, setPhase] = useState<Phase>("setup");
  const [names, setNames] = useState(["", ""]);
  const [route, setRoute] = useState<Country[]>([]);
  const [players, setPlayers] = useState<PartyPlayer[]>([]);
  const [turn, setTurn] = useState(0); // whose turn
  const [round, setRound] = useState(1);
  const [question, setQuestion] = useState<ReturnType<typeof questionFor> | null>(null);
  const [qSeq, setQSeq] = useState(0);
  const [lastResult, setLastResult] = useState<{ correct: boolean; player: PartyPlayer; dest: Country } | null>(null);
  const [arcs, setArcs] = useState<Arc[]>([]);
  const [winnerIdx, setWinnerIdx] = useState<number | null>(null);

  const current = players[turn];
  const nextStop = current ? route[current.progress] : undefined;

  const labels = useMemo(
    () =>
      players.map((p, i) => {
        const at = p.progress === 0 ? null : route[p.progress - 1];
        const lat = at ? at.lat + i * 1.4 : -50 + i * 4;
        const lng = at ? at.lng : -150;
        return { lat, lng, text: `${p.emoji} ${p.name}`, color: p.color, size: 1.5 };
      }),
    [players, route],
  );

  const routeCodes = useMemo(() => route.map((c) => c.code), [route]);

  function start() {
    const valid = names.map((n, i) => n.trim() || `Player ${i + 1}`);
    const r = partyRoute(`${Math.random()}`, ROUTE_LEN);
    setRoute(r);
    setPlayers(
      valid.map((name, i) => ({
        name,
        emoji: PLAYER_STYLES[i].emoji,
        color: PLAYER_STYLES[i].color,
        progress: 0,
        score: 0,
        streak: 0,
      })),
    );
    setTurn(0);
    setRound(1);
    setArcs([]);
    setWinnerIdx(null);
    setPhase("handoff");
    sfx.takeoff();
  }

  function beginTurn() {
    if (!nextStop) return;
    setQuestion(questionFor(nextStop, rngRef.current));
    setQSeq((s) => s + 1);
    setPhase("question");
    sfx.click();
  }

  function onAnswer(r: AnswerResult) {
    if (!question || !nextStop) return;
    const p = players[turn];
    let pts = 0;
    let progressed = p.progress;

    if (r.correct) {
      pts = answerPoints({ tier: nextStop.tier, msLeft: r.msLeft, msTotal: r.msTotal, streak: p.streak, double: r.double });
      progressed += 1;
      const from = p.progress === 0 ? null : route[p.progress - 1];
      if (from) {
        setArcs((a) => [...a, { startLat: from.lat, startLng: from.lng, endLat: nextStop.lat, endLng: nextStop.lng, color: p.color }]);
      }
    }

    const updated = players.map((pl, i) =>
      i === turn
        ? { ...pl, progress: progressed, score: pl.score + pts, streak: r.correct ? pl.streak + 1 : 0 }
        : pl,
    );
    setPlayers(updated);
    setLastResult({ correct: r.correct, player: updated[turn], dest: nextStop });

    if (progressed >= route.length) {
      setWinnerIdx(turn);
      setPhase("over");
      recordPartyWin();
      checkAchievements();
      burstConfetti(200);
      sfx.fanfare();
      return;
    }

    const nextTurn = (turn + 1) % updated.length;
    const nextRound = nextTurn === 0 ? round + 1 : round;
    if (nextRound > MAX_ROUNDS) {
      const best = [...updated].map((pl, i) => [pl, i] as const).sort((a, b) => b[0].progress - a[0].progress || b[0].score - a[0].score)[0][1];
      setWinnerIdx(best);
      setPhase("over");
      recordPartyWin();
      checkAchievements();
      burstConfetti(160);
      return;
    }
    setTurn(nextTurn);
    setRound(nextRound);
    setPhase("result");
  }

  const ranked = useMemo(
    () => [...players].sort((a, b) => b.progress - a.progress || b.score - a.score),
    [players],
  );

  return (
    <div className="relative h-dvh overflow-hidden">
      <GlobeView
        visited={routeCodes}
        current={phase === "question" && nextStop ? nextStop.code : null}
        arcs={arcs}
        labels={phase === "setup" ? [] : labels}
        focus={phase === "question" && nextStop ? { lat: nextStop.lat, lng: nextStop.lng } : null}
        idleRotate={phase === "setup" || phase === "over"}
        heat={0}
      />

      <div className="pointer-events-none absolute inset-x-0 top-0 z-20">
        <div className="pointer-events-auto">
          <TopBar title="Party Race 🎉" />
        </div>
        {phase !== "setup" && phase !== "over" && (
          <div className="flex justify-center px-4">
            <div className="glass pointer-events-auto flex max-w-full flex-wrap items-center justify-center gap-x-4 gap-y-1 rounded-2xl px-4 py-2">
              {players.map((p, i) => (
                <span
                  key={i}
                  className={`flex items-center gap-1.5 text-xs font-bold ${i === turn ? "text-white" : "text-white/45"}`}
                >
                  <span className="text-base">{p.emoji}</span>
                  {p.name}
                  <span className="rounded-full px-1.5 py-0.5 text-[10px]" style={{ background: `${p.color}33`, color: p.color }}>
                    {p.progress}/{route.length} · {p.score.toLocaleString()}
                  </span>
                </span>
              ))}
              <span className="text-[10px] font-semibold text-white/40">ROUND {round}/{MAX_ROUNDS}</span>
            </div>
          </div>
        )}
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex justify-center p-4 sm:p-6">
        <div className="pointer-events-auto w-full max-w-xl">
          <AnimatePresence mode="wait">
            {phase === "setup" && (
              <motion.div key="setup" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="glass rounded-3xl p-6">
                <h2 className="mb-1 text-center text-xl font-extrabold text-white" style={{ fontFamily: "var(--font-display)" }}>
                  Who's racing today?
                </h2>
                <p className="mb-4 text-center text-sm text-white/55">
                  Pass-and-play on this device · first to clear {ROUTE_LEN} countries wins
                </p>
                <div className="mb-4 grid gap-2 sm:grid-cols-2">
                  {names.map((n, i) => (
                    <div key={i} className="flex items-center gap-2 rounded-xl bg-white/5 px-3 py-2">
                      <span className="text-xl">{PLAYER_STYLES[i].emoji}</span>
                      <input
                        value={n}
                        onChange={(e) => setNames(names.map((x, j) => (j === i ? e.target.value.slice(0, 12) : x)))}
                        placeholder={`Player ${i + 1}`}
                        className="w-full bg-transparent text-sm font-semibold text-white outline-none placeholder:text-white/30"
                      />
                      {names.length > 2 && i >= 2 && (
                        <button onClick={() => setNames(names.filter((_, j) => j !== i))} className="text-white/40 hover:text-red-300">
                          ✕
                        </button>
                      )}
                    </div>
                  ))}
                </div>
                <div className="flex gap-2.5">
                  {names.length < 4 && (
                    <button onClick={() => setNames([...names, ""])} className="btn-ghost px-4 py-3 text-sm font-semibold text-white">
                      + Add player
                    </button>
                  )}
                  <button onClick={start} className="btn-primary flex-1 px-4 py-3 text-sm">
                    Start the race 🏁
                  </button>
                </div>
              </motion.div>
            )}

            {phase === "handoff" && current && nextStop && (
              <HandoffCard key={`hand-${turn}-${round}`} player={current} dest={nextStop} onReady={beginTurn} />
            )}

            {phase === "question" && question && current && (
              <motion.div key={`q-${qSeq}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <p className="mb-2 text-center text-xs font-semibold tracking-wide" style={{ color: current.color }}>
                  {current.emoji} {current.name.toUpperCase()} · FLYING TO {nextStop?.name.toUpperCase()}
                </p>
                <QuestionCard
                  key={qSeq}
                  question={question}
                  index={current.progress}
                  total={route.length}
                  seconds={QUESTION_SECONDS.party}
                  usePowerups={false}
                  onDone={onAnswer}
                />
              </motion.div>
            )}

            {phase === "result" && lastResult && current && (
              <motion.div key={`res-${turn}-${round}`} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="glass rounded-3xl p-6 text-center">
                <p className="mb-3 text-sm text-white/70">
                  {lastResult.correct
                    ? `${lastResult.player.emoji} ${lastResult.player.name} landed in ${lastResult.dest.name}! ✅`
                    : `${lastResult.player.emoji} ${lastResult.player.name} missed the flight to ${lastResult.dest.name} ❌`}
                </p>
                <HandoffCard inline player={current} dest={route[current.progress]} onReady={beginTurn} />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {phase === "over" && winnerIdx !== null && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm">
          <motion.div initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} className="glass w-full max-w-md rounded-3xl p-7 text-center">
            <div className="mb-2 text-5xl">🏆</div>
            <h2 className="mb-1 text-2xl font-extrabold text-white" style={{ fontFamily: "var(--font-display)" }}>
              {players[winnerIdx].emoji} {players[winnerIdx].name} wins!
            </h2>
            <p className="mb-5 text-sm text-white/55">Around the world in {round} rounds</p>
            <div className="mb-6 space-y-2">
              {ranked.map((p, i) => (
                <div key={p.name + i} className="flex items-center gap-3 rounded-xl bg-white/5 px-4 py-2.5 text-left">
                  <span className="w-6 text-lg font-black text-white/40">{["🥇", "🥈", "🥉", "4."][i]}</span>
                  <span className="text-xl">{p.emoji}</span>
                  <span className="flex-1 truncate text-sm font-bold text-white">{p.name}</span>
                  <span className="text-xs font-semibold text-white/55">
                    {p.progress}/{route.length} stops · {p.score.toLocaleString()} pts
                  </span>
                </div>
              ))}
            </div>
            <div className="flex gap-2.5">
              <button onClick={() => {
                setArcs([]);
                setWinnerIdx(null);
                setLastResult(null);
                setPhase("setup");
              }} className="btn-primary flex-1 px-4 py-3 text-sm">
                Rematch 🔁
              </button>
              <a href="/" className="btn-ghost flex flex-1 items-center justify-center px-4 py-3 text-sm font-semibold text-white">
                Main menu
              </a>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}

function HandoffCard({
  player,
  dest,
  onReady,
  inline = false,
}: {
  player: PartyPlayer;
  dest?: Country;
  onReady: () => void;
  inline?: boolean;
}) {
  const body = (
    <>
      <p className="mb-1 text-xs font-bold tracking-widest text-white/45 uppercase">Pass the device to</p>
      <p className="mb-2 text-2xl font-extrabold" style={{ color: player.color, fontFamily: "var(--font-display)" }}>
        {player.emoji} {player.name}
      </p>
      {dest && (
        <p className="mb-4 flex items-center justify-center gap-2 text-sm text-white/65">
          Next stop:
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={flagUrl(dest.code, 80)} alt="" className="h-4 rounded-sm border border-white/15" />
          <b className="text-white">{dest.name}</b>
        </p>
      )}
      <button onClick={onReady} className="btn-primary w-full px-4 py-3 text-sm">
        I'm ready — show the question!
      </button>
    </>
  );
  if (inline) return <div>{body}</div>;
  return (
    <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="glass rounded-3xl p-6 text-center">
      {body}
    </motion.div>
  );
}
