import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Eye, Gamepad2, Menu, RotateCcw, Volume2, VolumeX, X } from 'lucide-react';
import { createGame, drawMap, type Game, type Hud, type Options, type Phase } from './game';
import { EDGE } from './land';
import { MISSIONS, type MissionId } from './missions';
import { first, readPad, STICKS, type Sticks } from './pad';
import PadSetup from './PadSetup';
import { hum } from './sound';

const KEYS: Record<string, [keyof Sticks, number]> = {
  KeyW: ['up', 1], KeyS: ['up', -1], Space: ['up', 1], KeyA: ['turn', -1], KeyD: ['turn', 1],
  ArrowUp: ['ahead', 1], ArrowDown: ['ahead', -1], ArrowLeft: ['side', -1], ArrowRight: ['side', 1],
};
const clock = (t: number) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
const load = <T,>(k: string, or: T): T => {
  try {
    return (JSON.parse(localStorage.getItem(k) ?? 'null') as T | null) ?? or;
  } catch {
    return or;
  }
};
const save = (k: string, v: unknown) => {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {
    /* storage blocked: for this visit only */
  }
};
type Best = Partial<Record<MissionId, number>>;
const MAP = 168;
const none = (): Sticks => ({ up: 0, turn: 0, ahead: 0, side: 0 });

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

/** Two or three choices side by side. */
const Choice = ({ label, options, value, onPick }: { label: string; options: string[]; value: number; onPick: (i: number) => void }) => (
  <div role="group" aria-label={label} className="flex items-center justify-between gap-3">
    <span className="text-sm font-medium text-mute">{label}</span>
    <span className="flex rounded-full bg-ground p-1">
      {options.map((o, i) => <button key={o} type="button" aria-pressed={i === value} onClick={() => onPick(i)} className={`h-9 rounded-full px-3.5 text-sm font-medium transition-colors ${i === value ? 'bg-ink text-white' : 'text-mute hover:text-ink'}`}>{o}</button>)}
    </span>
  </div>
);

const GameView = ({ onClose }: { onClose: () => void }) => {
  const dialog = useRef<HTMLDialogElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const map = useRef<HTMLCanvasElement>(null);
  const game = useRef<Game | null>(null);
  const keys = useRef<Sticks>(none());
  const thumbs = useRef<Sticks>(none());
  const sound = useRef<ReturnType<typeof hum> | null>(null);
  const read = useRef<Record<string, HTMLElement | null>>({});
  const marker = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<{ phase: Phase | 'loading' | 'failed'; done: number; goals: number }>({ phase: 'loading', done: 0, goals: 0 });
  const [result, setResult] = useState({ time: 0, off: 0, best: 0, record: false });
  const [loud, setLoud] = useState(false);
  const [setup, setSetup] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pad, setPad] = useState(false); // a controller is connected
  const [mission, setMission] = useState<MissionId>('free');
  const [options, setOptions] = useState<Options>(() => load('flight-options', { light: 'day', sport: false, windy: false }));
  const [best, setBest] = useState<Best>(() => load('flight-bests', {}));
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
    let flashes = 0;
    let picture: HTMLCanvasElement | null = null;
    let pressed: boolean[] = [];
    let drawn = 0;
    let beep = 0;
    const put = (k: string, text: string) => {
      const el = read.current[k];
      if (el && el.textContent !== text) el.textContent = text;
    };
    const style = (k: string, name: 'transform' | 'opacity' | 'background' | 'display', v: string) => {
      const el = read.current[k];
      if (el && el.style[name] !== v) el.style[name] = v;
    };
    /** Map with north up, the drone as an arrow in the middle of what is around it. */
    const chart = (h: Hud) => {
      const c = map.current;
      const g = c?.getContext('2d');
      if (!c || !g || !picture) return;
      const q = c.width;
      const zoom = 2.1;
      const k = (q / (EDGE + 15) / 2) * zoom; // pixels a metre
      g.clearRect(0, 0, q, q);
      g.save();
      g.translate(q / 2, q / 2);
      g.drawImage(picture, -q * zoom / 2 - h.x * k, -q * zoom / 2 + h.z * k, q * zoom, q * zoom);
      const spot = (x: number, z: number, color: string, r: number) => {
        let [a, b] = [(x - h.x) * k, (h.z - z) * k];
        const d = Math.hypot(a, b);
        const m = q / 2 - r - 3;
        if (d > m) [a, b] = [(a / d) * m, (b / d) * m];
        g.fillStyle = color;
        g.strokeStyle = '#14191C';
        g.lineWidth = q / 110;
        g.beginPath();
        g.arc(a, b, r, 0, 7);
        g.fill();
        g.stroke();
      };
      spot(0, 0, '#14191C', q / 34);
      h.dots.forEach((d) => spot(d.x, d.z, d.done ? '#38C172' : '#FFFFFF', q / 44));
      if (h.target) spot(h.target.x, h.target.z, '#FF6A13', q / 28);
      g.rotate(h.yaw);
      g.fillStyle = '#FFFFFF';
      g.beginPath();
      g.moveTo(0, -q / 17);
      g.lineTo(q / 26, q / 24);
      g.lineTo(0, q / 48);
      g.lineTo(-q / 26, q / 24);
      g.closePath();
      g.fill();
      g.stroke();
      g.restore();
    };
    const buttons = () => {
      const p = first();
      if (!p) return;
      const now = p.buttons.map((b) => b.pressed);
      const hit = (i: number) => now[i] && !pressed[i];
      if (hit(3)) game.current?.toggleView();
      if (hit(2) || hit(8)) game.current?.restart();
      if (hit(9)) game.current?.menu();
      if (hit(0)) document.querySelector<HTMLButtonElement>('.game [data-main]')?.click();
      pressed = now;
    };
    const tell = (h: Hud) => {
      buttons();
      put('time', clock(h.time));
      put('goal', `${h.done} / ${h.goals}`);
      put('height', h.height.toFixed(h.height < 10 ? 1 : 0));
      put('speed', h.speed.toFixed(h.speed < 10 ? 1 : 0));
      put('home', `${Math.round(h.off)} m`);
      style('battery', 'display', h.battery < 0 ? 'none' : '');
      if (h.battery >= 0) {
        put('percent', String(Math.ceil(h.battery)));
        style('cell', 'transform', `scaleX(${(h.battery / 100).toFixed(3)})`);
        style('cell', 'background', h.battery < 25 ? '#E5341D' : '#FF6A13');
      }
      put('note', h.complete ? `${h.note}  ${h.off.toFixed(1)} m` : h.note);
      style('noteBox', 'opacity', h.note && (h.phase === 'fly' || h.phase === 'ready') ? '1' : '0');
      style('hold', 'transform', `scaleX(${h.hold.toFixed(3)})`);
      style('beacon', 'display', h.signal < 0 || h.phase === 'menu' ? 'none' : '');
      if (h.signal >= 0) {
        put('signal', String(Math.round(h.signal * 100)));
        style('strength', 'transform', `scaleX(${h.signal.toFixed(3)})`);
        const t = performance.now();
        if (h.phase === 'fly' && t > beep) {
          beep = t + 1500 - h.signal * 1330;
          sound.current?.beep(h.signal);
        }
      }
      if (h.flash !== flashes) {
        if (h.flash > flashes) read.current.flash?.animate([{ opacity: 0.9 }, { opacity: 0 }], 420);
        flashes = h.flash;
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
      if (h.phase !== 'menu' && ++drawn % 2 === 0) chart(h);
      sound.current?.set(game.current?.effort() ?? 0);
      const now = `${h.phase}${h.done}${h.mission}`;
      if (now === known) return;
      known = now;
      if (h.phase === 'done') {
        setBest((b) => {
          const old = b[h.mission] ?? 0;
          const record = !old || h.time < old;
          setResult({ time: h.time, off: h.off, best: record ? h.time : old, record });
          const next = record ? { ...b, [h.mission]: h.time } : b;
          save('flight-bests', next);
          return next;
        });
      }
      setState({ phase: h.phase, done: h.done, goals: h.goals });
    };
    /** Keyboard, touch and controller together. */
    const input = () => {
      const p = first();
      const s = p ? readPad(p) : none();
      for (const k of STICKS) s[k] = Math.max(-1, Math.min(1, s[k] + keys.current[k] + thumbs.current[k]));
      return s;
    };
    // the message first, then the work
    const late = setTimeout(() => createGame(canvas.current!, input, tell, options).then((g) => {
      if (gone) return g.dispose();
      game.current = g;
      if (import.meta.env.DEV) Object.assign(window, { flight: g });
      picture = drawMap(320);
    }, () => !gone && setState({ phase: 'failed', done: 0, goals: 0 })), 60);

    const down = new Set<string>();
    const apply = () => {
      const s = none();
      down.forEach((k) => (s[KEYS[k][0]] = Math.max(-1, Math.min(1, s[KEYS[k][0]] + KEYS[k][1]))));
      keys.current = s;
    };
    const key = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const flying = game.current && game.current.phase() !== 'menu';
      if (e.code in KEYS && flying) {
        e.preventDefault(); // no scrolling, and Space does not press the last button
        if (e.type === 'keydown') down.add(e.code);
        else down.delete(e.code);
        apply();
      } else if (e.type === 'keydown' && !e.repeat && flying) {
        if (e.code === 'KeyR') game.current?.restart();
        if (e.code === 'KeyC') game.current?.toggleView();
        if (e.code === 'KeyM') game.current?.menu();
      } else if (e.type === 'keyup') {
        down.delete(e.code);
        apply();
      }
    };
    const blur = () => {
      down.clear();
      apply();
    };
    const pads = () => setPad(!!first());
    pads();
    window.addEventListener('keydown', key, true);
    window.addEventListener('keyup', key, true);
    window.addEventListener('blur', blur);
    window.addEventListener('gamepadconnected', pads);
    window.addEventListener('gamepaddisconnected', pads);
    return () => {
      gone = true;
      clearTimeout(late);
      window.removeEventListener('keydown', key, true);
      window.removeEventListener('keyup', key, true);
      window.removeEventListener('blur', blur);
      window.removeEventListener('gamepadconnected', pads);
      window.removeEventListener('gamepaddisconnected', pads);
      game.current?.dispose();
      game.current = null;
      sound.current?.stop();
      sound.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the options of the menu are handed over at every start
  }, []);

  const toggleSound = () => {
    if (loud) sound.current?.stop();
    sound.current = loud ? null : hum();
    setLoud(!loud);
  };
  const set = (o: Partial<Options>) => {
    const next = { ...options, ...o };
    setOptions(next);
    save('flight-options', next);
  };
  const start = () => {
    setBusy(true); // another light builds the land again: say so first
    setTimeout(() => {
      game.current?.start(mission, options);
      setBusy(false);
    }, 40);
  };
  const again = () => game.current?.restart();
  const menu = () => game.current?.menu();
  const see = (k: string) => (el: HTMLElement | null) => {
    read.current[k] = el;
  };
  const { phase, done, goals } = state;
  const over = phase === 'done' || phase === 'empty';
  const flying = phase === 'ready' || phase === 'fly' || phase === 'crash';
  const name = MISSIONS.find((m) => m.id === mission)!.name;
  const button = 'grid size-11 place-items-center rounded-full bg-white text-ink transition-colors hover:bg-ink hover:text-white md:size-12';

  return (
    <dialog ref={dialog} aria-label="Drone flight simulator" className="game" onCancel={(e) => { e.preventDefault(); if (setup) setSetup(false); else if (phase === 'menu' || phase === 'loading' || phase === 'failed') onClose(); else menu(); }}>
      <canvas ref={canvas} className="absolute inset-0 size-full" />
      <div ref={marker} aria-hidden className="game-aim" style={{ opacity: 0 }}><i /><b ref={see('away')} /></div>
      <div ref={see('flash')} aria-hidden className="pointer-events-none absolute inset-0 bg-white opacity-0" />

      <div className="absolute right-3 top-3 flex gap-1.5 md:right-5 md:top-5">
        {(flying || over) && <button type="button" className={button} onClick={menu} aria-label="Menu"><Menu className="size-5" aria-hidden /></button>}
        <button type="button" className={button} onClick={toggleSound} aria-pressed={loud} aria-label="Motor sound">{loud ? <Volume2 className="size-5" aria-hidden /> : <VolumeX className="size-5" aria-hidden />}</button>
        {flying && <button type="button" className={button} onClick={() => game.current?.toggleView()} aria-label="Change camera"><Eye className="size-5" aria-hidden /></button>}
        {flying && <button type="button" className={button} onClick={again} aria-label="Start again"><RotateCcw className="size-5" aria-hidden /></button>}
        <button type="button" className={`${button} !bg-ink !text-white hover:!bg-safety hover:!text-ink`} onClick={onClose} aria-label="Close the game"><X className="size-5" aria-hidden /></button>
      </div>

      <div className={`game-hud ${flying || over ? '' : 'invisible'}`}>
        <canvas ref={map} width={MAP * 2} height={MAP * 2} aria-label="Map" className="game-map" />
        <div className="game-row">
          <p className="game-pill"><span>{mission === 'free' ? 'Sights' : 'Goal'}</span><b ref={see('goal')} /></p>
          <p className="game-pill"><span>Time</span><b ref={see('time')} className="min-w-[3.5rem]" /></p>
          <p ref={see('battery')} className="game-pill"><span>Battery</span><b className="min-w-[1.8rem]" ref={see('percent')} /><span className="h-2 w-12 overflow-hidden rounded-full bg-ground"><i ref={see('cell')} className="block h-full origin-left rounded-full bg-safety" /></span></p>
          <p ref={see('beacon')} className="game-pill" style={{ display: 'none' }}><span>Beacon</span><b className="min-w-[1.8rem]" ref={see('signal')} /><span className="h-2 w-16 overflow-hidden rounded-full bg-ground"><i ref={see('strength')} className="block h-full origin-left rounded-full bg-[#2FA864]" /></span></p>
        </div>
        <div className="game-row">
          <p className="game-pill"><span>Height</span><b className="min-w-[1.9rem]" ref={see('height')} /><span>m</span></p>
          <p className="game-pill"><span>Speed</span><b className="min-w-[1.9rem]" ref={see('speed')} /><span>m/s</span></p>
          <p className="game-pill max-[700px]:hidden"><span>To the H</span><b className="min-w-[2.9rem]" ref={see('home')} /></p>
        </div>
      </div>
      <div ref={see('noteBox')} aria-live="polite" className="game-note" style={{ opacity: 0 }}><p ref={see('note')} /><i ref={see('hold')} /></div>

      {touch && flying && (
        <>
          <div className="absolute bottom-5 left-4"><Stick label="Up · turn" onMove={(x, y) => Object.assign(thumbs.current, { turn: x, up: y })} /></div>
          <div className="absolute bottom-5 right-4"><Stick label="Fly" onMove={(x, y) => Object.assign(thumbs.current, { side: x, ahead: y })} /></div>
        </>
      )}

      {phase === 'menu' && !setup && (
        <div className="game-menu game-menu-main">
          <h2 className="text-3xl font-semibold leading-none tracking-[-0.05em] md:text-[2.6rem]">Choose a flight</h2>
          <div role="radiogroup" aria-label="Flight" className="game-modes mt-5 grid gap-1.5">
            {MISSIONS.map((m) => (
              <button key={m.id} type="button" role="radio" aria-checked={m.id === mission} onClick={() => setMission(m.id)} className={`rounded-2xl px-4 py-3 text-left transition-colors ${m.id === mission ? 'bg-ink text-white' : 'bg-ground hover:bg-line'}`}>
                <span className="flex items-baseline justify-between gap-3 font-semibold tracking-[-0.02em]">{m.name}{best[m.id] ? <span className="tabular text-sm font-medium opacity-70">Best {clock(best[m.id]!)}</span> : null}</span>
                {m.id === mission && <span className="mt-0.5 block text-sm leading-snug text-white/75">{m.text}</span>}
              </button>
            ))}
          </div>
          <div className="mt-4 grid gap-2">
            <Choice label="Flying" options={['Calm', 'Sport']} value={+options.sport} onPick={(i) => set({ sport: !!i })} />
            <Choice label="Light" options={['Day', 'Sunset']} value={options.light === 'day' ? 0 : 1} onPick={(i) => set({ light: i ? 'evening' : 'day' })} />
            <Choice label="Wind" options={['Light', 'Strong']} value={+options.windy} onPick={(i) => set({ windy: !!i })} />
          </div>
          <div className="mt-5 flex gap-2">
            <button type="button" data-main className="btn-primary flex-1" onClick={start} disabled={busy}>{busy ? 'Preparing…' : 'Take off'}</button>
            <button type="button" className={`inline-flex h-12 items-center gap-2 rounded-full px-4 font-medium transition-colors md:h-14 ${pad ? 'bg-[#DDF3E5]' : 'bg-ground'} hover:bg-line`} onClick={() => setSetup(true)}><Gamepad2 className="size-5" aria-hidden /> Joystick</button>
          </div>
        </div>
      )}
      {setup && <div className="game-menu"><PadSetup onClose={() => { setSetup(false); setPad(!!first()); }} /></div>}

      <div className="pointer-events-none absolute inset-0 grid place-items-center p-4">
        {phase === 'loading' && <p className="game-pill">Building the land…</p>}
        {phase === 'failed' && <p className="game-pill">The simulator could not start on this device.</p>}
        {phase === 'crash' && <p className="game-pill !bg-safety !text-base">Crashed: going back a moment, 3 seconds added</p>}
        {phase === 'ready' && (
          <div className={`game-card ${touch ? 'max-[700px]:mb-[12rem] max-[700px]:self-end' : ''}`}>
            <h2 className="text-3xl font-semibold tracking-[-0.045em]">{name}</h2>
            {touch ? (
              <p className="mt-2 font-medium">Push the left stick up to take off.</p>
            ) : (
              <>
                <ul className="mt-4 grid grid-cols-2 gap-x-8 gap-y-2.5 text-left text-[0.95rem]">
                  <li><kbd>W</kbd><kbd>S</kbd> up, down</li><li><kbd>↑</kbd><kbd>↓</kbd> forward, back</li>
                  <li><kbd>A</kbd><kbd>D</kbd> turn</li><li><kbd>←</kbd><kbd>→</kbd> left, right</li>
                  <li><kbd>C</kbd> camera</li><li><kbd>R</kbd> again <kbd className="ml-2">M</kbd> menu</li>
                </ul>
                <p className="mt-5 font-medium">{pad ? 'Push the throttle stick up, or press ' : 'Press '}<kbd>W</kbd> to take off</p>
              </>
            )}
          </div>
        )}
        {over && (
          <div className="game-card pointer-events-auto">
            <h2 className="text-3xl font-semibold tracking-[-0.045em] md:text-4xl">{phase === 'done' ? (result.record ? 'Landed, best time' : 'Landed') : 'Battery empty'}</h2>
            {phase === 'done' ? (
              <dl className="mt-5 grid grid-cols-3 gap-2 text-left">
                {[['Time', clock(result.time)], ['From centre', `${Math.round(result.off * 100)} cm`], ['Best', clock(result.best)]].map(([k, v]) => <div key={k} className="rounded-2xl bg-ground px-3.5 py-3"><dt className="text-sm text-mute">{k}</dt><dd className="tabular text-xl font-semibold tracking-[-0.03em]">{v}</dd></div>)}
              </dl>
            ) : (
              <p className="mt-2 leading-relaxed text-ink/80">{name}: {done} of {goals} done. Fly straighter and gentler to save charge.</p>
            )}
            <div className="mt-5 flex justify-center gap-2">
              <button type="button" autoFocus data-main className="btn-primary" onClick={again}>Fly again</button>
              <button type="button" className="btn-secondary" onClick={menu}>Menu</button>
            </div>
          </div>
        )}
      </div>
    </dialog>
  );
};
export default GameView;
