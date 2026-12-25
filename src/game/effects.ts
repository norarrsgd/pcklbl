export type EffectName = 'hit' | 'dink' | 'smash' | 'bounce' | 'net';

/** Damped resonance: [frequency Hz, amplitude, decay time constant s]. */
type Mode = readonly [number, number, number];

interface Recipe {
  duration: number; // s
  peak: number; // absolute peak after normalizing
  attack: number; // s
  modes: readonly Mode[];
  noise: { amp: number; decay: number; low: number; high: number }; // band edges in Hz
  flutter?: number; // depth of irregular amplitude wobble, 0..1
}

function render(rate: number, seed: number, r: Recipe): Float32Array {
  const n = Math.max(2, Math.floor(r.duration * rate));
  const out = new Float32Array(n);
  const modes = r.modes.filter(([freq]) => freq < rate * 0.45);
  const lowK = 1 - Math.exp((-2 * Math.PI * r.noise.low) / rate);
  const highK = 1 - Math.exp((-2 * Math.PI * r.noise.high) / rate);
  const flutter = r.flutter ?? 0;
  const fadeTime = r.duration * 0.3;
  let state = seed;
  let low = 0;
  let high = 0;
  let max = 0;

  for (let i = 0; i < n; i++) {
    const t = i / rate;

    // Seeded white noise, band-limited by the difference of two one-pole lowpasses.
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const white = state / 2147483648 - 1;
    high += highK * (white - high);
    low += lowK * (white - low);
    const wobble =
      1 - flutter * (0.5 + 0.25 * Math.sin(2 * Math.PI * 23 * t) + 0.25 * Math.sin(2 * Math.PI * 37 * t + 1));
    let v = (high - low) * r.noise.amp * Math.exp(-t / r.noise.decay) * wobble;

    for (const [freq, amp, decay] of modes) {
      v += amp * Math.exp(-t / decay) * Math.sin(2 * Math.PI * freq * t);
    }

    // Raised-cosine edges reach exactly zero at both ends, so nothing clicks.
    const rise = Math.min(1, t / r.attack);
    const fall = Math.min(1, (n - 1 - i) / rate / fadeTime);
    v *= (0.5 - 0.5 * Math.cos(Math.PI * rise)) * (0.5 - 0.5 * Math.cos(Math.PI * fall));

    out[i] = v;
    max = Math.max(max, Math.abs(v));
  }

  const gain = max > 0 ? r.peak / max : 0;
  return out.map((v) => v * gain);
}

/** Synthesizes every effect as mono PCM at `rate` Hz. Output is deterministic. */
export function makeEffects(rate: number): Record<EffectName, Float32Array> {
  if (!Number.isFinite(rate) || rate <= 0) throw new RangeError('rate must be a positive number');

  return {
    // Hollow pop: strong paddle-face resonance with a short plastic tick.
    hit: render(rate, 11, {
      duration: 0.14,
      peak: 0.55,
      attack: 0.0008,
      modes: [[1180, 1, 0.014], [1930, 0.4, 0.007], [590, 0.4, 0.018], [3250, 0.15, 0.003]],
      noise: { amp: 0.7, decay: 0.004, low: 700, high: 5000 },
    }),
    // Lower, rounder and quieter, with almost no tick.
    dink: render(rate, 23, {
      duration: 0.11,
      peak: 0.28,
      attack: 0.002,
      modes: [[860, 1, 0.012], [1390, 0.2, 0.006], [430, 0.35, 0.015]],
      noise: { amp: 0.25, decay: 0.004, low: 400, high: 2200 },
    }),
    // Bright crack over a low body thump.
    smash: render(rate, 37, {
      duration: 0.22,
      peak: 0.72,
      attack: 0.0004,
      modes: [[1290, 1, 0.018], [2170, 0.6, 0.01], [3680, 0.35, 0.005], [240, 0.6, 0.03]],
      noise: { amp: 1.8, decay: 0.009, low: 500, high: 8000 },
    }),
    // Thin plastic shell on a hard surface: higher, drier and shorter.
    bounce: render(rate, 53, {
      duration: 0.09,
      peak: 0.34,
      attack: 0.0006,
      modes: [[1640, 1, 0.007], [2720, 0.45, 0.004], [760, 0.35, 0.009]],
      noise: { amp: 0.5, decay: 0.0025, low: 900, high: 6000 },
    }),
    // Muffled mesh rustle with a faint cord thud.
    net: render(rate, 71, {
      duration: 0.32,
      peak: 0.3,
      attack: 0.012,
      modes: [[135, 0.12, 0.035]],
      noise: { amp: 1, decay: 0.085, low: 180, high: 1100 },
      flutter: 0.7,
    }),
  };
}
