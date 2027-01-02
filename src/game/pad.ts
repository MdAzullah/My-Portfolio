/** Game controllers, and RC transmitters connected by USB (they show up as a joystick). */
export type Sticks = { up: number; turn: number; ahead: number; side: number };
export type Bind = Record<keyof Sticks, { axis: number; dir: 1 | -1 }>;
export const STICKS: (keyof Sticks)[] = ['up', 'turn', 'ahead', 'side'];

const KEY = 'flight-sticks:';
// both sticks as on a mode 2 transmitter
const GAMEPAD: Bind = { turn: { axis: 0, dir: 1 }, up: { axis: 1, dir: -1 }, side: { axis: 2, dir: 1 }, ahead: { axis: 3, dir: -1 } };
const RADIO: Bind = { side: { axis: 0, dir: 1 }, ahead: { axis: 1, dir: 1 }, up: { axis: 2, dir: 1 }, turn: { axis: 3, dir: 1 } };

const cache = new Map<string, Bind>();
export const first = (): Gamepad | null => [...(navigator.getGamepads?.() ?? [])].find((p) => p?.connected && p.axes.length >= 2) ?? null;
export const bindOf = (p: Gamepad): Bind => {
  let b = cache.get(p.id);
  if (!b) {
    try {
      b = JSON.parse(localStorage.getItem(KEY + p.id) ?? 'null') ?? undefined;
    } catch {
      /* storage blocked or damaged: standard assignment */
    }
    b ??= p.mapping === 'standard' ? GAMEPAD : RADIO;
    cache.set(p.id, b);
  }
  return b;
};
export const saveBind = (p: Gamepad, b: Bind | null) => {
  cache.delete(p.id);
  if (b) cache.set(p.id, b);
  try {
    if (b) localStorage.setItem(KEY + p.id, JSON.stringify(b));
    else localStorage.removeItem(KEY + p.id);
  } catch {
    /* for this visit only */
  }
};
const soft = (n: number) => {
  const a = Math.abs(n);
  if (a < 0.07) return 0;
  const k = Math.min(1, (a - 0.07) / 0.9);
  return Math.sign(n) * (k * 0.55 + k * k * k * 0.45); // fine around the middle, full at the end
};
export const readPad = (p: Gamepad): Sticks => {
  const b = bindOf(p);
  const at = (k: keyof Sticks) => soft((p.axes[b[k].axis] ?? 0) * b[k].dir);
  return { up: at('up'), turn: at('turn'), ahead: at('ahead'), side: at('side') };
};
