import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Eye, RotateCcw, Volume2, VolumeX, X } from 'lucide-react';
import { createGame, type Game, type Hud, type Phase, type Sticks } from './game';
import { hum } from './sound';

const KEYS: Record<string, [keyof Sticks, number]> = {
  KeyW: ['up', 1], KeyS: ['up', -1], Space: ['up', 1], KeyA: ['turn', -1], KeyD: ['turn', 1],
  ArrowUp: ['ahead', 1], ArrowDown: ['ahead', -1], ArrowLeft: ['side', -1], ArrowRight: ['side', 1],
};
const BEST = 'flight-best';
const clock = (t: number) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
const readBest = () => {
  try {
    return Number(localStorage.getItem(BEST)) || 0;
  } catch {
    return 0;
  }
};

/** One stick of the transmitter for touch screens. Springs back to the middle. */
const Stick = ({ label, onMove }: { label: string; onMove: (x: number, y: number) => void }) => {
  const knob = useRef<HTMLSpanElement>(null);
  const move = (e: React.PointerEvent<HTMLDivElement>, end = false) => {
    const r = e.currentTarget.getBoundingClientRect();
    let x = end ? 0 : (e.clientX - r.left - r.width / 2) / (r.width * 0.36);
    let y = end ? 0 : (e.clientY - r.top - r.height / 2) / (r.height * 0.36);
    const d = Math.hypot(x, y);
    if (d > 1) [x, y] = [x / d, y / d];
    if (knob.current) knob.current.style.transform = `translate(${x * 2.4}rem, ${y * 2.4}rem)`;
    const soft = (n: number) => (Math.abs(n) < 0.12 ? 0 : n); // a still thumb stays still
    onMove(soft(x), soft(-y));
  };
  return (
    <div
      role="presentation"
      aria-label={label}
      className="stick"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        move(e);
      }}
      onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && move(e)}
      onPointerUp={(e) => move(e, true)}
      onPointerCancel={(e) => move(e, true)}
    >
      <span ref={knob} className="stick-knob" />
      <span className="stick-label">{label}</span>
    </div>
  );
};

const GameView = ({ onClose }: { onClose: () => void }) => {
  const dialog = useRef<HTMLDialogElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const game = useRef<Game | null>(null);
  const sticks = useRef<Sticks>({ up: 0, turn: 0, ahead: 0, side: 0 });
  const sound = useRef<ReturnType<typeof hum> | null>(null);
  const read = useRef<Record<string, HTMLElement | null>>({});
  const marker = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<{ phase: Phase | 'loading' | 'failed'; gate: number }>({ phase: 'loading', gate: 0 });
  const [result, setResult] = useState({ time: 0, off: 0, best: 0, record: false });
  const [loud, setLoud] = useState(false);
  const [touch] = useState(() => !window.matchMedia('(hover: hover) and (pointer: fine)').matches);

  useLayoutEffect(() => {
    const d = dialog.current!;
    const root = document.documentElement;
    const bar = window.innerWidth - root.clientWidth;
    d.showModal();
    root.style.overflow = 'hidden';
    root.style.paddingRight = `${bar}px`;
    return () => {
      root.style.overflow = root.style.paddingRight = '';
      d.close();
    };
  }, []);

  useEffect(() => {
    let gone = false;
    let known = '';
    const put = (k: string, text: string) => {
      const el = read.current[k];
      if (el && el.textContent !== text) el.textContent = text;
    };
    const tell = (h: Hud) => {
      put('time', clock(h.time));
      put('gate', `${h.gate} / ${h.gates}`);
      put('height', h.height.toFixed(1));
      put('speed', h.speed.toFixed(1));
      put('off', `${h.off.toFixed(1)} m`);
      put('battery', String(Math.ceil(h.battery)));
      const cell = read.current.cell;
      if (cell) {
        cell.style.transform = `scaleX(${h.battery / 100})`;
        cell.style.background = h.battery < 25 ? '#E5341D' : '#FF6A13';
      }
      const m = marker.current;
      if (m) {
        m.style.opacity = h.aim.hidden ? '0' : '1';
        m.style.transform = `translate3d(${h.aim.x}px, ${h.aim.y}px, 0)`;
        const out = !Number.isNaN(h.aim.angle);
        m.dataset.out = String(out);
        if (out) (m.firstElementChild as HTMLElement).style.transform = `rotate(${h.aim.angle}rad)`;
        put('away', `${Math.round(h.aim.away)} m`);
      }
      sound.current?.set(game.current?.effort() ?? 0);
      const now = `${h.phase}${h.gate}`;
      if (now === known) return;
      known = now;
      if (h.phase === 'done') {
        const old = readBest();
        const record = !old || h.time < old;
        try {
          if (record) localStorage.setItem(BEST, String(h.time));
        } catch {
          /* storage blocked: no best time */
        }
        setResult({ time: h.time, off: h.off, best: record ? h.time : old, record });
      }
      setState({ phase: h.phase, gate: h.gate });
    };
    createGame(canvas.current!, sticks.current, tell).then((g) => {
      if (gone) g.dispose();
      else game.current = g;
    }, () => !gone && setState({ phase: 'failed', gate: 0 }));

    const down = new Set<string>();
    const apply = () => {
      const s = { up: 0, turn: 0, ahead: 0, side: 0 };
      down.forEach((k) => (s[KEYS[k][0]] = Math.max(-1, Math.min(1, s[KEYS[k][0]] + KEYS[k][1]))));
      Object.assign(sticks.current, s);
    };
    const key = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code in KEYS) {
        e.preventDefault(); // no scrolling, and Space does not press the last button
        if (e.type === 'keydown') down.add(e.code);
        else down.delete(e.code);
        apply();
      } else if (e.type === 'keydown' && !e.repeat) {
        if (e.code === 'KeyR') game.current?.restart();
        if (e.code === 'KeyC') game.current?.toggleView();
      }
    };
    const blur = () => {
      down.clear();
      apply();
    };
    window.addEventListener('keydown', key, true);
    window.addEventListener('keyup', key, true);
    window.addEventListener('blur', blur);
    return () => {
      gone = true;
      window.removeEventListener('keydown', key, true);
      window.removeEventListener('keyup', key, true);
      window.removeEventListener('blur', blur);
      game.current?.dispose();
      game.current = null;
      sound.current?.stop();
      sound.current = null;
    };
  }, []);

  const toggleSound = () => {
    if (loud) sound.current?.stop();
    sound.current = loud ? null : hum();
    setLoud(!loud);
  };
  const again = () => game.current?.restart();
  const see = (k: string) => (el: HTMLElement | null) => {
    read.current[k] = el;
  };
  const { phase, gate } = state;
  const over = phase === 'done' || phase === 'empty';
  const button = 'grid size-12 place-items-center rounded-full bg-white text-ink transition-colors hover:bg-ink hover:text-white';

  return (
    <dialog ref={dialog} aria-label="Drone flight game" className="game" onCancel={(e) => { e.preventDefault(); onClose(); }}>
      <canvas ref={canvas} className="absolute inset-0 size-full" />
      <div ref={marker} aria-hidden className="game-aim"><i /><b ref={see('away')} /></div>

      <div className={`absolute left-3 flex gap-1.5 md:left-5 ${touch ? 'top-[4.1rem] max-[700px]:top-[4.1rem] min-[701px]:top-3' : 'top-3 md:top-5'}`}>
        <p className="game-pill"><span>Gate</span><b ref={see('gate')}>0 / 9</b></p>
        <p className="game-pill"><span>Time</span><b ref={see('time')} className="min-w-[3.6rem]">0:00.0</b></p>
      </div>
      <div className="absolute right-3 top-3 flex gap-1.5 md:right-5 md:top-5">
        <button type="button" className={button} onClick={toggleSound} aria-pressed={loud} aria-label="Motor sound">{loud ? <Volume2 className="size-5" aria-hidden /> : <VolumeX className="size-5" aria-hidden />}</button>
        <button type="button" className={button} onClick={() => game.current?.toggleView()} aria-label="Change camera"><Eye className="size-5" aria-hidden /></button>
        <button type="button" className={button} onClick={again} aria-label="Start again"><RotateCcw className="size-5" aria-hidden /></button>
        <button type="button" className={`${button} !bg-ink !text-white hover:!bg-safety hover:!text-ink`} onClick={onClose} aria-label="Close the game"><X className="size-5" aria-hidden /></button>
      </div>
      <div className={`absolute flex gap-1.5 ${touch ? 'left-3 top-[7.4rem] min-[701px]:left-5 min-[701px]:top-[4.1rem]' : 'bottom-5 left-1/2 -translate-x-1/2'}`}>
        <p className="game-pill"><span>Height</span><b className="min-w-[2.2rem]" ref={see('height')}>0.0</b><span>m</span></p>
        <p className="game-pill max-[420px]:hidden"><span>Speed</span><b className="min-w-[2.2rem]" ref={see('speed')}>0.0</b><span>m/s</span></p>
        <p className="game-pill"><span>Battery</span><b className="min-w-[1.9rem]" ref={see('battery')}>100</b><span className="h-2 w-14 overflow-hidden rounded-full bg-ground"><i ref={see('cell')} className="block h-full origin-left rounded-full bg-safety" /></span></p>
      </div>

      {touch && !over && (
        <>
          <div className="absolute bottom-5 left-4"><Stick label="Up · turn" onMove={(x, y) => Object.assign(sticks.current, { turn: x, up: y })} /></div>
          <div className="absolute bottom-5 right-4"><Stick label="Fly" onMove={(x, y) => Object.assign(sticks.current, { side: x, ahead: y })} /></div>
        </>
      )}

      <div aria-live="polite" className="pointer-events-none absolute inset-0 grid place-items-center p-4">
        {phase === 'loading' && <p className="game-pill">Preparing the test site…</p>}
        {phase === 'failed' && <p className="game-pill">The game could not start on this device.</p>}
        {phase === 'crash' && <p className="game-pill !bg-safety !text-base">Crashed: back to the last gate, 3 seconds added</p>}
        {phase === 'ready' && (
          <div className={`game-card ${touch ? 'max-[700px]:mb-[13rem] max-[700px]:self-end' : ''}`}>
            <h2 className="text-3xl font-semibold tracking-[-0.045em] md:text-4xl">Fly the course</h2>
            <p className="mt-2 leading-relaxed text-ink/80">Pass the 9 orange gates before the battery runs out, then land on the H.</p>
            {touch ? (
              <p className="mt-3 font-medium">Push the left stick up to take off.</p>
            ) : (
              <>
                <ul className="mt-5 grid grid-cols-2 gap-x-8 gap-y-2.5 text-left text-[0.95rem]">
                  <li><kbd>W</kbd><kbd>S</kbd> up, down</li><li><kbd>↑</kbd><kbd>↓</kbd> forward, back</li>
                  <li><kbd>A</kbd><kbd>D</kbd> turn</li><li><kbd>←</kbd><kbd>→</kbd> left, right</li>
                  <li><kbd>C</kbd> camera</li><li><kbd>R</kbd> start again</li>
                </ul>
                <p className="mt-5 font-medium">Press <kbd>W</kbd> to take off</p>
              </>
            )}
          </div>
        )}
        {phase === 'fly' && gate === 9 && <p className="game-pill mt-[16vh] self-start !bg-safety !text-base">All gates passed: land on the H <b ref={see('off')} className="min-w-[3.4rem] text-right" /></p>}
        {over && (
          <div className="game-card pointer-events-auto">
            <h2 className="text-3xl font-semibold tracking-[-0.045em] md:text-4xl">{phase === 'done' ? (result.record ? 'Landed, best time' : 'Landed') : 'Battery empty'}</h2>
            {phase === 'done' ? (
              <dl className="mt-5 grid grid-cols-3 gap-2 text-left">
                {[['Time', clock(result.time)], ['From centre', `${Math.round(result.off * 100)} cm`], ['Best', clock(result.best)]].map(([k, v]) => <div key={k} className="rounded-2xl bg-ground px-3.5 py-3"><dt className="text-sm text-mute">{k}</dt><dd className="tabular text-xl font-semibold tracking-[-0.03em]">{v}</dd></div>)}
              </dl>
            ) : (
              <p className="mt-2 leading-relaxed text-ink/80">You passed {gate} of 9 gates. Every gate gives a little charge, so keep moving.</p>
            )}
            <div className="mt-5 flex justify-center gap-2">
              <button type="button" autoFocus className="btn-primary" onClick={again}>Fly again</button>
              <button type="button" className="btn-secondary" onClick={onClose}>Close</button>
            </div>
          </div>
        )}
      </div>
    </dialog>
  );
};
export default GameView;
