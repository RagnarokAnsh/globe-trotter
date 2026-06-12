"use client";

// One trivia question: countdown bar, 4 options, power-up row, reveal
// feedback and a "did you know" fact. Parent must remount per question
// (pass key={questionIndex}) — internal state assumes a single question.

import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { POWERUP_INFO } from "@/lib/scoring";
import { sfx } from "@/lib/sound";
import { useSave, useToasts, type PowerUps } from "@/lib/store";
import type { Question } from "@/lib/types";

export interface AnswerResult {
  correct: boolean;
  skipped: boolean;
  msLeft: number;
  msTotal: number;
  ms: number;
  double: boolean;
}

const TYPE_LABEL: Record<Question["type"], string> = {
  flag: "🚩 Flag",
  capital: "🏛️ Capital",
  capitalReverse: "🏛️ Capital",
  border: "🧭 Borders",
  currency: "💰 Currency",
  language: "🗣️ Language",
  landmark: "🗿 Landmark",
  food: "🍽️ Cuisine",
  continent: "🌐 Continent",
  population: "👥 Population",
};

export function QuestionCard({
  question,
  index,
  total,
  seconds,
  usePowerups = true,
  onDone,
}: {
  question: Question;
  index: number;
  total: number;
  seconds: number;
  usePowerups?: boolean;
  onDone: (r: AnswerResult) => void;
}) {
  const msTotal = seconds * 1000;
  const [msLeft, setMsLeft] = useState(msTotal);
  const [selected, setSelected] = useState<number | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [removed, setRemoved] = useState<number[]>([]);
  const [double, setDouble] = useState(false);
  const powerups = useSave((s) => s.powerups);
  const usePowerup = useSave((s) => s.usePowerup);
  const toast = useToasts((s) => s.push);

  const revealedRef = useRef(false);
  const lastTickRef = useRef(seconds);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  // countdown
  useEffect(() => {
    const started = Date.now();
    const iv = setInterval(() => {
      if (revealedRef.current) return;
      const left = msTotal - (Date.now() - started) + bonusRef.current;
      setMsLeft(left);
      const secLeft = Math.ceil(left / 1000);
      if (secLeft <= 5 && secLeft >= 1 && secLeft !== lastTickRef.current) {
        lastTickRef.current = secLeft;
        sfx.tick();
      }
      if (left <= 0) reveal(null, left);
    }, 100);
    return () => clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const bonusRef = useRef(0);

  function reveal(idx: number | null, left = msLeft) {
    if (revealedRef.current) return;
    revealedRef.current = true;
    setRevealed(true);
    setSelected(idx);
    const correct = idx === question.answer;
    if (correct) sfx.correct();
    else sfx.wrong();
    setTimeout(() => {
      doneRef.current({
        correct,
        skipped: false,
        msLeft: Math.max(0, left),
        msTotal,
        ms: msTotal - Math.max(0, left),
        double,
      });
    }, 1600);
  }

  // keyboard 1–4
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const n = parseInt(e.key, 10);
      if (n >= 1 && n <= 4 && !revealedRef.current && !removed.includes(n - 1)) {
        reveal(n - 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [removed]);

  function spend(k: keyof PowerUps): boolean {
    if (revealedRef.current) return false;
    if (!usePowerup(k)) {
      toast({ icon: "🛍️", title: "Out of stock", sub: "Buy more in the Atlas shop with air miles" });
      return false;
    }
    sfx.click();
    return true;
  }

  const powerActions: Record<keyof PowerUps, () => void> = {
    fifty: () => {
      if (removed.length > 0 || !spend("fifty")) return;
      const wrong = [0, 1, 2, 3].filter((i) => i !== question.answer);
      setRemoved(wrong.sort(() => Math.random() - 0.5).slice(0, 2));
    },
    time: () => {
      if (!spend("time")) return;
      bonusRef.current += 8000;
      setMsLeft((m) => m + 8000);
    },
    double: () => {
      if (double || !spend("double")) return;
      setDouble(true);
    },
    skip: () => {
      if (!spend("skip")) return;
      revealedRef.current = true;
      doneRef.current({ correct: false, skipped: true, msLeft, msTotal, ms: msTotal - msLeft, double });
    },
  };

  const pct = Math.max(0, Math.min(100, (msLeft / msTotal) * 100));
  const barColor = pct > 50 ? "#4ade80" : pct > 22 ? "#f6c35c" : "#f87171";

  return (
    <motion.div
      initial={{ opacity: 0, y: 26, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: "spring", stiffness: 320, damping: 28 }}
      className="glass w-full rounded-3xl p-5 sm:p-6"
    >
      {/* header */}
      <div className="mb-3 flex items-center justify-between gap-3">
        <span className="text-xs font-semibold tracking-widest text-white/50 uppercase">
          Question {index + 1}
          {total > 0 ? ` / ${total}` : ""}
        </span>
        <div className="flex items-center gap-2">
          {double && (
            <span className="rounded-full bg-amber-400/20 px-2.5 py-1 text-xs font-bold text-amber-300">
              ✨ 2× points
            </span>
          )}
          <span className="rounded-full bg-white/8 px-2.5 py-1 text-xs font-medium text-white/70">
            {TYPE_LABEL[question.type]}
          </span>
        </div>
      </div>

      {/* timer */}
      <div className="mb-4 h-1.5 overflow-hidden rounded-full bg-white/10">
        <div
          className="h-full rounded-full transition-[width] duration-100 ease-linear"
          style={{ width: `${pct}%`, background: barColor }}
        />
      </div>

      {/* prompt */}
      <h2 className="font-display mb-4 text-lg font-semibold text-white sm:text-xl" style={{ fontFamily: "var(--font-display)" }}>
        {question.prompt}
      </h2>

      {question.image && (
        <div className="mb-4 flex justify-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={question.image}
            alt="Mystery flag"
            className="h-28 w-auto rounded-lg border border-white/15 shadow-2xl sm:h-32"
            draggable={false}
          />
        </div>
      )}

      {/* options */}
      <div className="grid gap-2.5 sm:grid-cols-2">
        {question.options.map((opt, i) => {
          const isAnswer = i === question.answer;
          const isSelected = i === selected;
          let cls = "option-idle";
          if (revealed) {
            if (isAnswer) cls = "option-correct";
            else if (isSelected) cls = "option-wrong";
            else cls = "option-idle option-dim";
          } else if (removed.includes(i)) {
            cls = "option-idle option-dim";
          }
          return (
            <button
              key={i}
              disabled={revealed || removed.includes(i)}
              onClick={() => reveal(i)}
              className={`${cls} flex items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-medium text-white transition-all sm:text-[15px]`}
            >
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-white/10 text-xs font-bold text-white/60">
                {revealed && isAnswer ? "✓" : revealed && isSelected ? "✗" : i + 1}
              </span>
              {opt}
            </button>
          );
        })}
      </div>

      {/* fact on reveal */}
      {revealed && (
        <motion.p
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-4 rounded-xl bg-sky-400/10 px-4 py-3 text-sm text-sky-100/90"
        >
          💡 {question.fact}
        </motion.p>
      )}

      {/* power-ups */}
      {usePowerups && !revealed && (
        <div className="mt-4 flex flex-wrap gap-2">
          {(Object.keys(POWERUP_INFO) as (keyof PowerUps)[]).map((k) => (
            <button
              key={k}
              onClick={powerActions[k]}
              disabled={(k === "fifty" && removed.length > 0) || (k === "double" && double)}
              title={POWERUP_INFO[k].desc}
              className="btn-ghost flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white/85 disabled:opacity-35"
            >
              <span>{POWERUP_INFO[k].icon}</span>
              {POWERUP_INFO[k].name}
              <span className="rounded bg-white/12 px-1.5 text-[10px] text-white/60">{powerups[k]}</span>
            </button>
          ))}
        </div>
      )}
    </motion.div>
  );
}
