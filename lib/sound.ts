// Tiny Web Audio synthesizer — every game sound is generated in code,
// so there are zero audio assets to load. Respects the saved mute setting.

let ctx: AudioContext | null = null;
let muted = false;

export function setMuted(m: boolean) {
  muted = m;
}

function ac(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

function tone(
  freq: number,
  start: number,
  dur: number,
  type: OscillatorType = "sine",
  gain = 0.12,
) {
  const a = ac();
  if (!a || muted) return;
  const t = a.currentTime + start;
  const osc = a.createOscillator();
  const g = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(a.destination);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

function noise(start: number, dur: number, gain = 0.2, lowpass = 800) {
  const a = ac();
  if (!a || muted) return;
  const t = a.currentTime + start;
  const len = Math.ceil(a.sampleRate * dur);
  const buf = a.createBuffer(1, len, a.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = a.createBufferSource();
  src.buffer = buf;
  const filter = a.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = lowpass;
  const g = a.createGain();
  g.gain.value = gain;
  src.connect(filter).connect(g).connect(a.destination);
  src.start(t);
}

export const sfx = {
  click: () => tone(660, 0, 0.07, "triangle", 0.07),
  correct: () => {
    tone(523.25, 0, 0.12, "triangle");
    tone(659.25, 0.08, 0.12, "triangle");
    tone(783.99, 0.16, 0.22, "triangle");
  },
  wrong: () => {
    tone(220, 0, 0.18, "sawtooth", 0.08);
    tone(185, 0.12, 0.3, "sawtooth", 0.08);
  },
  tick: () => tone(880, 0, 0.04, "square", 0.03),
  takeoff: () => {
    noise(0, 0.7, 0.16, 1200);
    tone(180, 0, 0.5, "sine", 0.05);
    tone(280, 0.2, 0.45, "sine", 0.05);
  },
  stamp: () => {
    noise(0, 0.12, 0.3, 500);
    tone(110, 0.01, 0.2, "sine", 0.2);
  },
  fanfare: () => {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, i * 0.11, 0.28, "triangle", 0.1));
  },
  unlock: () => {
    tone(740, 0, 0.1, "sine", 0.1);
    tone(988, 0.09, 0.25, "sine", 0.1);
  },
  gameover: () => {
    [392, 330, 262, 196].forEach((f, i) => tone(f, i * 0.16, 0.3, "triangle", 0.09));
  },
};
