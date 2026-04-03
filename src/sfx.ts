let ctx: AudioContext | null = null;
let busyUntil = 0;
let _muted = false;

export function setSfxMuted(v: boolean) { _muted = v; }

function getCtx(): AudioContext {
  if (!ctx) ctx = new AudioContext();
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

const GAP = 0.15;

function schedule(duration: number): number | null {
  if (_muted) return null;
  const ac = getCtx();
  const now = ac.currentTime;
  const start = Math.max(now, busyUntil + GAP);
  busyUntil = start + duration;
  return start;
}

function noise(ac: AudioContext, t0: number, duration: number, vol: number, freq: number, Q: number): void {
  const buf = ac.createBuffer(1, ac.sampleRate * duration, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

  const src = ac.createBufferSource();
  src.buffer = buf;

  const bp = ac.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.value = freq;
  bp.Q.value = Q;

  const g = ac.createGain();
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + duration);

  src.connect(bp).connect(g).connect(ac.destination);
  src.start(t0);
  src.stop(t0 + duration);
}

function tone(ac: AudioContext, t0: number, freq: number, duration: number, vol: number, type: OscillatorType = "sine"): void {
  const osc = ac.createOscillator();
  osc.type = type;
  osc.frequency.value = freq;

  const g = ac.createGain();
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + duration);

  osc.connect(g).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + duration);
}

/** Short dry wood-on-wood click */
export function sfxMove(): void {
  const t = schedule(0.1);
  if (t === null) return;
  const ac = getCtx();
  noise(ac, t, 0.08, 0.7, 800, 3);
  tone(ac, t, 200, 0.06, 0.35, "square");
}

/** Sharper knock — piece captured */
export function sfxCapture(): void {
  const t = schedule(0.12);
  if (t === null) return;
  const ac = getCtx();
  noise(ac, t, 0.1, 0.85, 1400, 4);
  tone(ac, t, 350, 0.07, 0.4, "square");
  tone(ac, t + 0.02, 180, 0.06, 0.25, "triangle");
}

/** Gentle gong — check */
export function sfxCheck(): void {
  const t = schedule(0.7);
  if (t === null) return;
  const ac = getCtx();
  tone(ac, t, 520, 0.6, 0.4, "sine");
  tone(ac, t + 0.05, 780, 0.4, 0.2, "sine");
}

/** Fanfare ta-da-aam — victory */
export function sfxVictory(): void {
  const notes = [523, 659, 784, 1047];
  const step = 0.18;
  const total = notes.length * step + 0.5;
  const t = schedule(total);
  if (t === null) return;
  const ac = getCtx();
  notes.forEach((f, i) => {
    const osc = ac.createOscillator();
    osc.type = "triangle";
    osc.frequency.value = f;
    const g = ac.createGain();
    const on = t + i * step;
    g.gain.setValueAtTime(0, on);
    g.gain.linearRampToValueAtTime(0.25, on + 0.05);
    g.gain.exponentialRampToValueAtTime(0.001, on + 0.55);
    osc.connect(g).connect(ac.destination);
    osc.start(on);
    osc.stop(on + 0.55);
  });
}

/** Magic sparkles — bonus activated */
export function sfxBonus(): void {
  const freqs = [1200, 1600, 2000, 2400, 2800, 2400, 2000];
  const step = 0.08;
  const total = freqs.length * step + 0.25;
  const t = schedule(total);
  if (t === null) return;
  const ac = getCtx();
  freqs.forEach((f, i) => {
    const osc = ac.createOscillator();
    osc.type = "sine";
    osc.frequency.value = f;
    const g = ac.createGain();
    const on = t + i * step;
    g.gain.setValueAtTime(0, on);
    g.gain.linearRampToValueAtTime(0.15, on + 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, on + 0.25);
    osc.connect(g).connect(ac.destination);
    osc.start(on);
    osc.stop(on + 0.25);
  });
}

/** Soft error thud — wrong move */
export function sfxWrong(): void {
  const t = schedule(0.2);
  if (t === null) return;
  const ac = getCtx();
  tone(ac, t, 150, 0.18, 0.35, "triangle");
  noise(ac, t, 0.06, 0.3, 400, 2);
}
