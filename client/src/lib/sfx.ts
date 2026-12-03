/**
 * Petits effets sonores synthétisés (Web Audio) : aucun fichier à charger.
 * Coupables par l'utilisateur ; préférence mémorisée dans localStorage.
 */
const KEY = 'tm-sound';
let ctx: AudioContext | null = null;

export function soundOn(): boolean {
  try {
    return localStorage.getItem(KEY) !== 'off';
  } catch {
    return true;
  }
}
export function setSoundOn(on: boolean) {
  try {
    localStorage.setItem(KEY, on ? 'on' : 'off');
  } catch {
    /* navigation privée */
  }
}

function audio(): AudioContext | null {
  if (!soundOn() || typeof window === 'undefined') return null;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  ctx ??= new Ctor();
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function tone(freq: number, start: number, dur: number, type: OscillatorType = 'sine', gain = 0.12, slideTo?: number) {
  const a = audio();
  if (!a) return;
  const t = a.currentTime + start;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + dur + 0.05);
}

function noise(start: number, dur: number, gain = 0.15, freq = 1800) {
  const a = audio();
  if (!a) return;
  const t = a.currentTime + start;
  const buf = a.createBuffer(1, Math.floor(a.sampleRate * dur), a.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = a.createBufferSource();
  src.buffer = buf;
  const f = a.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = freq;
  const g = a.createGain();
  g.gain.value = gain;
  src.connect(f).connect(g).connect(a.destination);
  src.start(t);
}

const NOTES = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568];

export const sfx = {
  charge: () => tone(110, 0, 0.9, 'sawtooth', 0.05, 440),
  tear: () => {
    noise(0, 0.35, 0.25, 2500);
    tone(180, 0, 0.3, 'triangle', 0.15, 60);
  },
  flip: () => noise(0, 0.08, 0.12, 4000),
  next: () => tone(700, 0, 0.12, 'sine', 0.06, 1100),
  /** Accord ascendant, plus long et plus riche selon la rareté (0 à 4). */
  reveal: (rank: number) => {
    const n = 2 + rank;
    for (let i = 0; i < n; i++) tone(NOTES[i % NOTES.length] * (i >= 6 ? 2 : 1), i * 0.07, 0.35 + rank * 0.12, rank >= 3 ? 'triangle' : 'sine', 0.08 + rank * 0.015);
    if (rank >= 3) tone(130.8, 0, 1.2, 'sawtooth', 0.04);
    if (rank === 4) {
      noise(0, 0.6, 0.12, 6000);
      [1046.5, 1318.5, 1568, 2093].forEach((f, i) => tone(f, 0.45 + i * 0.09, 0.9, 'triangle', 0.07));
    }
  },
};
