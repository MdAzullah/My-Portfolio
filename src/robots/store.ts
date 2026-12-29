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

let state = { parked: readParked(), available: false, skipped: '' as '' | 'slow network' | 'data saver' | 'low-power device', wanted: false };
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
  /** Robots were not loaded automatically; the header offers to load them anyway. */
  setSkipped(skipped: typeof state.skipped) {
    state = { ...state, skipped };
    subs.forEach((f) => f());
  },
  requestLoad() {
    state = { ...state, skipped: '', wanted: true };
    subs.forEach((f) => f());
  },
  setAvailable(available: boolean) {
    state = { ...state, available };
    subs.forEach((f) => f());
  },
};

type NetInfo = { saveData?: boolean; effectiveType?: string };
/** Reason to skip the 140 KB 3D layer on first load, or '' to load it. */
export const skipReason = (): typeof state.skipped => {
  const c = (navigator as Navigator & { connection?: NetInfo }).connection;
  if (c?.saveData) return 'data saver';
  if (c?.effectiveType && /2g$/.test(c.effectiveType)) return 'slow network';
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  if ((navigator.hardwareConcurrency || 8) <= 2 || (mem !== undefined && mem <= 1)) return 'low-power device';
  return '';
};
/** Weaker hardware: start the 3D layer at a lower resolution. */
export const modestDevice = () => (navigator.hardwareConcurrency || 8) <= 4 || ((navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8) <= 4;

export const hasWebGL = () => {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
};
