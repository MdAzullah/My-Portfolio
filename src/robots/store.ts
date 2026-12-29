// Shared state between the React UI and the robot layer (no React re-render per frame).
const KEY = 'robots-parked';

const readParked = () => {
  try {
    const v = localStorage.getItem(KEY);
    if (v !== null) return v === '1';
  } catch {
    /* storage blocked: fall through */
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
};

let state = { parked: readParked(), available: false };
const subs = new Set<() => void>();

export const robotStore = {
  get: () => state,
  subscribe(f: () => void) {
    subs.add(f);
    return () => {
      subs.delete(f);
    };
  },
  setParked(parked: boolean) {
    state = { ...state, parked };
    try {
      localStorage.setItem(KEY, parked ? '1' : '0');
    } catch {
      /* ignore */
    }
    subs.forEach((f) => f());
  },
  setAvailable(available: boolean) {
    state = { ...state, available };
    subs.forEach((f) => f());
  },
};

export const hasWebGL = () => {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
};
