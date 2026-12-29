// Deterministic randomness for animation: the same time gives the same value (so frames can be recomputed from t),
// but nothing repeats on a fixed period the way summed sines do.

/** Pseudo-random 0..1 for an integer (and optional seed). */
export const hash = (n: number, seed = 0) => {
  let h = Math.imul((n | 0) ^ Math.imul(seed | 0, 0x27d4eb2d), 0x9e3779b1);
  h ^= h >>> 15;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
};

/** Smooth 1D value noise, 0..1, with continuous slope. */
export const noise = (x: number, seed = 0) => {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * f * (f * (f * 6 - 15) + 10);
  return hash(i, seed) * (1 - u) + hash(i + 1, seed) * u;
};

/** Two octaves: broad drift plus finer wander, 0..1. */
export const fbm = (x: number, seed = 0) => (noise(x, seed) * 2 + noise(x * 2.3 + 17.1, seed + 1)) / 3;

/** Centered version, -1..1. */
export const snoise = (x: number, seed = 0) => fbm(x, seed) * 2 - 1;
