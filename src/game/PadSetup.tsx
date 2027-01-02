import { useEffect, useRef, useState } from 'react';
import { first, bindOf, readPad, saveBind, STICKS, type Bind, type Sticks } from './pad';

const NAMES: Record<keyof Sticks, [string, string]> = { up: ['Up, down', 'Push the throttle up'], turn: ['Turn', 'Turn right'], ahead: ['Forward, back', 'Push forward'], side: ['Left, right', 'Push right'] };

/** Shows the connected controller live and lets every function be put on any stick, for transmitters with their own axis order. */
const PadSetup = ({ onClose }: { onClose: () => void }) => {
  const [id, setId] = useState<string | null>(null);
  const [wait, setWait] = useState<keyof Sticks | null>(null);
  const bars = useRef<Partial<Record<keyof Sticks, HTMLElement | null>>>({});
  const asked = useRef<{ k: keyof Sticks; from: number[] } | null>(null);
  useEffect(() => {
    let raf = 0;
    let known: string | null = null;
    const look = () => {
      raf = requestAnimationFrame(look);
      const p = first();
      if ((p?.id ?? null) !== known) setId((known = p?.id ?? null));
      if (!p) return;
      const a = asked.current;
      if (a) {
        const i = p.axes.findIndex((n, j) => Math.abs(n - a.from[j]) > 0.55);
        if (i >= 0) {
          const next: Bind = { ...bindOf(p), [a.k]: { axis: i, dir: p.axes[i] > a.from[i] ? 1 : -1 } };
          saveBind(p, next);
          asked.current = null;
          setWait(null);
        }
      }
      const s = readPad(p);
      for (const k of STICKS) if (bars.current[k]) bars.current[k]!.style.transform = `translateX(${s[k] * 100}%)`;
    };
    look();
    return () => cancelAnimationFrame(raf);
  }, []);
  const ask = (k: keyof Sticks) => {
    const p = first();
    if (!p) return;
    asked.current = { k, from: [...p.axes] };
    setWait(k);
  };
  const standard = () => {
    const p = first();
    if (p) saveBind(p, null);
    asked.current = null;
    setWait(null);
  };
  return (
    <div className="text-left">
      <h2 className="text-2xl font-semibold tracking-[-0.04em]">Joystick</h2>
      {id ? (
        <>
          <p className="mt-1 truncate text-sm text-mute">{id}</p>
          <ul className="mt-4 grid gap-2">
            {STICKS.map((k) => (
              <li key={k} className="flex items-center gap-3 rounded-2xl bg-ground px-3.5 py-2.5">
                <span className="w-28 shrink-0 text-sm font-medium">{NAMES[k][0]}</span>
                <span className="relative h-2 flex-1 overflow-hidden rounded-full bg-white"><i ref={(el) => { bars.current[k] = el; }} className="absolute inset-y-0 left-1/2 w-1/2 -ml-[25%] rounded-full bg-safety" /></span>
                <button type="button" onClick={() => ask(k)} className={`h-9 shrink-0 rounded-full px-3.5 text-sm font-medium ${wait === k ? 'bg-safety' : 'bg-white hover:bg-line'}`}>{wait === k ? NAMES[k][1] : 'Assign'}</button>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm leading-relaxed text-mute">Wrong stick or direction? Press Assign, then move that stick once the way the button says.</p>
        </>
      ) : (
        <p className="mt-2 leading-relaxed text-ink/80">Connect a game controller, or a drone transmitter by USB in joystick mode, then move any stick or press a button.</p>
      )}
      <div className="mt-5 flex gap-2">
        <button type="button" className="btn-secondary !h-11 !px-5 !text-base" onClick={onClose}>Done</button>
        {id && <button type="button" className="h-11 rounded-full bg-ground px-5 font-medium hover:bg-line" onClick={standard}>Standard</button>}
      </div>
    </div>
  );
};
export default PadSetup;
