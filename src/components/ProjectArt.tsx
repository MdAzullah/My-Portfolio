// Animated schematic headers for the project cards. Pure SVG, so they work without WebGL.
// Illustrations only: no numbers, nothing presented as real data.
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { modestDevice, robotStore } from '../robots/store';
import { fbm, hash, snoise } from '../lib/noise';

const GRID = '#2E363B';
const MUTE = '#8E989C';
const INK = '#E9ECEA';
const OR = '#FF6A13';
const PANEL = '#1D2226';
const HOVER_SPEED = 2.4;
const FRAME_MS = 1000 / (modestDevice() ? 15 : 24);

/** Seconds of animation time. Runs only while visible; eases up on hover/focus; frozen when parked or reduced motion. */
function useTicker(ref: React.RefObject<SVGSVGElement>) {
  // random start: each visit shows a different moment of each scene
  const [start] = useState(() => 4 + Math.random() * 300);
  const [t, setT] = useState(start);
  const time = useRef(start);
  const parked = useSyncExternalStore(robotStore.subscribe, () => robotStore.get().parked);
  useEffect(() => {
    const el = ref.current;
    if (!el || parked || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const card = el.closest('article') ?? el;
    let raf = 0;
    let last = 0;
    let speed = 1;
    let target = 1;
    let drawn = 0;
    const loop = (now: number) => {
      const dt = last ? Math.min((now - last) / 1000, 0.05) : 0;
      last = now;
      speed += (target - speed) * (1 - Math.exp(-dt * 4));
      time.current += dt * speed;
      // slow schematics read the same at 30 fps; halves the redraw cost next to the 3D layer
      if (now - drawn >= FRAME_MS) {
        drawn = now;
        setT(time.current);
      }
      raf = requestAnimationFrame(loop);
    };
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !raf) {
        last = 0;
        raf = requestAnimationFrame(loop);
      } else if (!e.isIntersecting && raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    });
    io.observe(el);
    const fast = () => (target = HOVER_SPEED);
    const slow = () => (target = 1);
    card.addEventListener('pointerenter', fast);
    card.addEventListener('pointerleave', slow);
    card.addEventListener('focusin', fast);
    card.addEventListener('focusout', slow);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
      card.removeEventListener('pointerenter', fast);
      card.removeEventListener('pointerleave', slow);
      card.removeEventListener('focusin', fast);
      card.removeEventListener('focusout', slow);
    };
  }, [ref, parked]);
  return t;
}

/** Static parts (bg) sit in their own SVG that never changes; only the moving layer is repainted. */
const Frame = ({ children, svgRef, bg }: { children: ReactNode; svgRef: React.RefObject<SVGSVGElement>; bg?: ReactNode }) => (
  <div className="relative size-full">
    {bg && (
      <svg viewBox="0 0 400 160" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full" aria-hidden>
        {bg}
      </svg>
    )}
    <svg ref={svgRef} viewBox="0 0 400 160" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full [will-change:transform]" aria-hidden>
      {children}
    </svg>
  </div>
);
const Label = ({ x, y, children, color = MUTE, anchor = 'start' }: { x: number; y: number; children: ReactNode; color?: string; anchor?: 'start' | 'end' | 'middle' }) => (
  <text x={x} y={y} fill={color} fontFamily="IBM Plex Mono, monospace" fontSize="10" letterSpacing="0.06em" textAnchor={anchor}>
    {children}
  </text>
);
const Grid = ({ step = 40 }: { step?: number }) => (
  <g stroke={GRID} strokeWidth="1">
    {Array.from({ length: 400 / step + 1 }, (_, i) => <line key={`v${i}`} x1={i * step} y1="0" x2={i * step} y2="160" />)}
    {Array.from({ length: 160 / 32 + 1 }, (_, i) => <line key={`h${i}`} x1="0" y1={i * 32} x2="400" y2={i * 32} />)}
  </g>
);

// ---------- AeroVane: flight log scrolls past a drone at the playhead; faults appear at random moments ----------
const SCROLL = 34; // px of log per second
const FAULTS = ['EKF', 'VIBE', 'GPS', 'BATT'];
const FAULT_GAP = 6.5; // mean seconds between faults; each one lands at a random time inside its slot
const faultAt = (k: number) => k * FAULT_GAP + 1.5 + hash(k, 21) * (FAULT_GAP - 2);
function Telemetry() {
  const ref = useRef<SVGSVGElement>(null);
  const t = useTicker(ref);
  const hx = 330;
  const u = (x: number) => (t * SCROLL + x - hx) / 100; // log time under screen x
  const alt = (x: number) => 76 - snoise(u(x) * 0.8, 3) * 62 - snoise(u(x) * 3.4, 4) * 9; // noise clusters near the middle, so scale it up
  const bat = (x: number) => 112 + x * 0.04 + snoise(u(x) * 2, 5) * 3;
  const pts = (f: (x: number) => number) => Array.from({ length: 46 }, (_, i) => `${i * 8},${f(i * 8).toFixed(1)}`).join(' ');
  const hy = alt(hx);
  const slope = (alt(hx + 4) - alt(hx - 4)) / 8;
  const wobble = snoise(t * 1.7, 6) * 6;
  const first = Math.max(0, Math.floor((t - 12) / FAULT_GAP));
  const faults: { k: number; x: number; label: string; age: number }[] = [];
  for (let k = first; k <= Math.floor(t / FAULT_GAP) + 1; k++) {
    const age = t - faultAt(k);
    const x = hx - age * SCROLL;
    if (age >= 0 && x > -40) faults.push({ k, x, label: FAULTS[Math.floor(hash(k, 22) * FAULTS.length)], age });
  }
  return (
    <Frame
      svgRef={ref}
      bg={
        <>
          <Grid />
          <Label x={10} y={20} color={OR}>ALT</Label>
          <Label x={10} y={148}>BAT</Label>
          <Label x={390} y={20} anchor="end">MAVLINK</Label>
        </>
      }
    >
      <polyline points={pts(bat)} fill="none" stroke={MUTE} strokeWidth="1.5" strokeDasharray="5 4" opacity="0.8" />
      <polyline points={pts(alt)} fill="none" stroke={OR} strokeWidth="2" strokeLinejoin="round" />
      {faults.map((f) => (
        <g key={f.k} transform={`translate(${f.x} 0)`}>
          <line x1="0" y1="20" x2="0" y2="150" stroke={OR} strokeWidth="1" strokeDasharray="2 3" opacity="0.7" />
          <path d="M0 14 l6 10 h-12z" fill={OR} />
          <Label x={8} y={24} color={OR}>{f.label}</Label>
          {f.age < 0.8 && <circle cx="0" cy={alt(f.x)} r={4 + f.age * 22} fill="none" stroke={OR} strokeWidth="1.5" opacity={1 - f.age / 0.8} />}
        </g>
      ))}
      <line x1={hx} y1="0" x2={hx} y2="160" stroke={MUTE} strokeWidth="1" opacity="0.5" />
      <g transform={`translate(${hx} ${hy - 16 + wobble * 0.3}) rotate(${Math.atan(slope) * 40 + wobble})`}>
        <line x1="-11" y1="0" x2="11" y2="0" stroke={INK} strokeWidth="2" />
        {[-12, 12].map((x) => <ellipse key={x} cx={x} cy="-3" rx="7" ry="2" fill="none" stroke={INK} strokeWidth="1.2" opacity="0.8" />)}
        <rect x="-4" y="-3" width="8" height="6" fill={OR} />
      </g>
      <circle cx={hx} cy={hy} r="3" fill={OR} />
    </Frame>
  );
}

// ---------- AMR: robot explores the room on a slightly different loop every lap, at an uneven pace ----------
const ROOM = { x0: 20, y0: 14, x1: 380, y1: 146 };
const BOXES = [
  { x0: 150, y0: 52, x1: 202, y1: 92 },
  { x0: 290, y0: 62, x1: 318, y1: 92 },
];
const RAYS = 10;
const STEP = 0.09; // rad of path per LiDAR sample
// each lap: its own loop size plus a wander; sized to stay clear of both obstacles
const robotAt = (a: number, lap: number) => {
  const w = snoise(a * 1.1, lap + 50) * 6;
  return { x: 200 + Math.cos(a) * (136 + hash(lap, 51) * 14 + w), y: 80 + Math.sin(a) * (46 + hash(lap, 52) * 6 + w * 0.6) };
};
function castRay(ox: number, oy: number, dx: number, dy: number) {
  let best = 200;
  const slab = (b: { x0: number; y0: number; x1: number; y1: number }, inside: boolean) => {
    const tx0 = (b.x0 - ox) / dx;
    const tx1 = (b.x1 - ox) / dx;
    const ty0 = (b.y0 - oy) / dy;
    const ty1 = (b.y1 - oy) / dy;
    if (inside) return Math.min(Math.max(tx0, tx1), Math.max(ty0, ty1)); // exit distance from inside the room
    const tn = Math.max(Math.min(tx0, tx1), Math.min(ty0, ty1));
    const tf = Math.min(Math.max(tx0, tx1), Math.max(ty0, ty1));
    return tn <= tf && tn > 0 ? tn : Infinity;
  };
  best = Math.min(best, slab(ROOM, true));
  for (const b of BOXES) best = Math.min(best, slab(b, false));
  return best;
}
function LidarMap() {
  const ref = useRef<SVGSVGElement>(null);
  const t = useTicker(ref);
  const cache = useRef(new Map<number, string>());
  const a = t * 0.32 + snoise(t * 0.18, 53) * 0.3; // speeds up and slows down, never reverses
  const lap = Math.floor(a / (Math.PI * 2));
  const lapStart = lap * Math.PI * 2;
  const samples = Math.floor((a - lapStart) / STEP);
  const chunks: string[] = [];
  let hits = '';
  for (let k = 0; k <= samples; k++) {
    const key = lap * 1000 + k;
    let s = cache.current.get(key);
    if (s === undefined) {
      const sa = lapStart + k * STEP;
      const p = robotAt(sa, lap);
      s = '';
      for (let r = 0; r < RAYS; r++) {
        const ang = sa * 1.7 + (r / RAYS) * Math.PI * 2 + hash(key, 54) * 0.6;
        const dx = Math.cos(ang) || 1e-6;
        const dy = Math.sin(ang) || 1e-6;
        const d = castRay(p.x, p.y, dx, dy);
        if (d < 200 && hash(key * RAYS + r, 55) > 0.12) s += `M${(p.x + dx * d - 1).toFixed(1)} ${(p.y + dy * d - 1).toFixed(1)}h2v2h-2z`; // some returns drop out, as on a real scan
      }
      cache.current.set(key, s);
      if (cache.current.size > 400) cache.current.delete(cache.current.keys().next().value!);
    }
    hits += s;
    if ((k + 1) % 12 === 0) {
      chunks.push(hits); // finished chunk: same string every frame, so React leaves its DOM alone
      hits = '';
    }
  }
  const p = robotAt(a, lap);
  const q = robotAt(a + 0.02, lap);
  const heading = (Math.atan2(q.y - p.y, q.x - p.x) * 180) / Math.PI;
  const live = Array.from({ length: RAYS }, (_, r) => {
    const ang = a * 1.7 + (r / RAYS) * Math.PI * 2;
    const dx = Math.cos(ang) || 1e-6;
    const dy = Math.sin(ang) || 1e-6;
    const d = Math.min(castRay(p.x, p.y, dx, dy), 200);
    return `M${p.x.toFixed(1)} ${p.y.toFixed(1)}L${(p.x + dx * d).toFixed(1)} ${(p.y + dy * d).toFixed(1)}`;
  }).join('');
  return (
    <Frame svgRef={ref} bg={<Label x={10} y={11}>SLAM · LIDAR</Label>}>
      <path d={live} stroke={OR} strokeWidth="1" opacity="0.28" />
      {chunks.map((d, i) => <path key={`${lap}-${i}`} d={d} fill={INK} opacity="0.75" />)}
      <path d={hits} fill={INK} opacity="0.75" />
      <g transform={`translate(${p.x} ${p.y}) rotate(${heading})`}>
        <rect x="-8" y="-6" width="16" height="12" rx="2" fill={PANEL} stroke={INK} strokeWidth="1.2" />
        <circle cx="0" cy="0" r="2.5" fill={OR} />
        <rect x="6" y="-4" width="3" height="8" fill={OR} />
      </g>
    </Frame>
  );
}

// ---------- Guardian Beacon: a different walk through the streets each time; SOS at a random moment ----------
const ROUTES: [number, number][][] = [
  [[40, 128], [40, 70], [150, 70], [150, 30], [270, 30], [270, 110], [200, 110]],
  [[90, 150], [90, 70], [270, 70], [270, 130]],
  [[300, 30], [150, 30], [150, 70], [40, 70], [40, 140]],
  [[330, 110], [270, 110], [270, 70], [90, 70], [90, 120]],
  [[10, 110], [90, 110], [90, 70], [150, 70], [150, 30], [240, 30]],
];
const lengthOf = (r: [number, number][]) => r.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - r[i][0], p[1] - r[i][1]), 0);
function pointOnRoute(route: [number, number][], f: number) {
  let d = f * lengthOf(route);
  for (let i = 1; i < route.length; i++) {
    const [x0, y0] = route[i - 1];
    const [x1, y1] = route[i];
    const l = Math.hypot(x1 - x0, y1 - y0);
    if (d <= l) return { x: x0 + ((x1 - x0) * d) / l, y: y0 + ((y1 - y0) * d) / l, seg: i };
    d -= l;
  }
  const [x, y] = route[route.length - 1];
  return { x, y, seg: route.length - 1 };
}
function SosMap() {
  const ref = useRef<SVGSVGElement>(null);
  const t = useTicker(ref);
  const CYCLE = 9;
  const ep = Math.floor(t / CYCLE);
  const c = (t % CYCLE) / CYCLE;
  const base = ROUTES[Math.floor(hash(ep, 31) * ROUTES.length)];
  const route = hash(ep, 32) > 0.5 ? [...base].reverse() : base;
  const sosAt = 0.5 + hash(ep, 33) * 0.2; // SOS pressed part-way, wherever the walker is
  const move = Math.min(c / sosAt, 1);
  const n = 1 + Math.floor(hash(ep, 34) * 3);
  const f = clamp01(move - (0.05 / n) * Math.sin(move * Math.PI * 2 * n)); // uneven walking pace
  const end = Math.min(0.95, 0.75 + hash(ep, 35) * 0.25); // stops when the SOS is pressed, rarely at the end
  const p = pointOnRoute(route, f * end);
  const trail = [...route.slice(0, p.seg), [p.x, p.y]].map((q) => q.join(',')).join(' ');
  const sos = c > sosAt;
  const k = sos ? (c - sosAt) / (1 - sosAt) : 0;
  const phone = { x: 352, y: 34 };
  const msg = clamp01((k - 0.2) / 0.4);
  return (
    <Frame
      svgRef={ref}
      bg={
        <>
          <g stroke={GRID} strokeWidth="9" strokeLinecap="square" fill="none">
            <path d="M40 150V70H150V30H300M150 70H330M270 30V140M90 70V150M200 110H330M0 110H90" />
          </g>
          <g stroke={PANEL} strokeWidth="1" strokeDasharray="4 5" fill="none">
            <path d="M40 150V70H150V30H300M150 70H330M270 30V140" />
          </g>
          <Label x={10} y={20}>GPS · GSM</Label>
        </>
      }
    >
      <polyline points={trail} fill="none" stroke={OR} strokeWidth="2" strokeDasharray="1 4" strokeLinecap="round" />
      {sos && [0, 0.33, 0.66].map((o) => {
        const r = ((k * 2.2 + o) % 1) * 30;
        return <circle key={o} cx={p.x} cy={p.y} r={6 + r} fill="none" stroke={OR} strokeWidth="1.5" opacity={1 - r / 30} />;
      })}
      <circle cx={p.x} cy={p.y} r="5" fill={OR} stroke={INK} strokeWidth="1.5" />
      {sos && (
        <>
          <line x1={p.x} y1={p.y} x2={phone.x} y2={phone.y} stroke={OR} strokeWidth="1" strokeDasharray="3 4" opacity="0.6" />
          <circle cx={p.x + (phone.x - p.x) * msg} cy={p.y + (phone.y - p.y) * msg} r="3" fill={INK} opacity={msg > 0 && msg < 1 ? 1 : 0} />
          <Label x={p.x + 10} y={p.y - 9} color={OR}>SOS</Label>
        </>
      )}
      <g transform={`translate(${phone.x - 9} ${phone.y - 15})`}>
        <rect width="18" height="30" rx="3" fill={PANEL} stroke={msg >= 1 ? OR : MUTE} strokeWidth="1.5" />
        <rect x="4" y="5" width="10" height="16" fill={msg >= 1 ? OR : GRID} opacity={msg >= 1 ? 0.9 : 1} />
      </g>
    </Frame>
  );
}
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

// ---------- Smart home: each relay channel switches on and off on its own schedule ----------
const TRACES = [
  'M128 62H188L204 46H262',
  'M128 74H214L226 86H262',
  'M128 86H196L214 104H262',
  'M128 98H178L204 124H262',
];
function Pcb() {
  const ref = useRef<SVGSVGElement>(null);
  const t = useTicker(ref);
  const on = (i: number) => clamp01((fbm(t * 0.2 + i * 7.3, 60 + i) - 0.5) * 10 + 0.5);
  return (
    <Frame
      svgRef={ref}
      bg={
        <>
          <rect x="24" y="14" width="352" height="132" rx="6" fill="#16201B" stroke={GRID} strokeWidth="1.5" />
          {[[36, 26], [364, 26], [36, 134], [364, 134]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="4" fill="none" stroke={MUTE} strokeWidth="1.2" />)}
          <rect x="62" y="50" width="66" height="60" rx="2" fill={PANEL} stroke={MUTE} strokeWidth="1.2" />
          {Array.from({ length: 6 }, (_, i) => <line key={i} x1="56" y1={56 + i * 10} x2="62" y2={56 + i * 10} stroke={MUTE} />)}
          <Label x={95} y={84} anchor="middle" color={INK}>ESP32</Label>
          <Label x={50} y={138}>4-LAYER · KICAD</Label>
        </>
      }
    >
      {TRACES.map((d, i) => (
        <g key={d}>
          <path d={d} fill="none" stroke="#5a5040" strokeWidth="2.5" />
          <path d={d} fill="none" stroke={OR} strokeWidth="2.5" strokeDasharray="5 15" strokeDashoffset={-t * (30 + i * 5)} opacity={0.12 + on(i) * 0.88} />
          <rect x="230" y={[40, 80, 98, 118][i]} width="12" height="12" fill={PANEL} stroke={MUTE} strokeWidth="1" />
          <rect x="262" y={[34, 74, 92, 112][i]} width="54" height="24" rx="2" fill={PANEL} stroke={on(i) > 0.5 ? OR : MUTE} strokeWidth="1.2" />
          <circle cx="330" cy={[46, 86, 104, 124][i]} r="4" fill={OR} opacity={0.15 + on(i) * 0.85} />
          <Label x={289} y={[50, 90, 108, 128][i]} anchor="middle">{`K${i + 1}`}</Label>
        </g>
      ))}
    </Frame>
  );
}

// ---------- File search: each run, threads get a different share of work and finish at different times ----------
function Threads() {
  const ref = useRef<SVGSVGElement>(null);
  const t = useTicker(ref);
  return (
    <Frame svgRef={ref}>
      {[0, 1, 2, 3].map((lane) => {
        const y = 22 + lane * 34;
        const P = 5.2 + lane * 0.45;
        const tt = t + lane * 1.3;
        const run = Math.floor(tt / P);
        const k = (tt % P) / P;
        const speed = 0.8 + hash(run, 70 + lane) * 0.9;
        const stall = Math.max(0, snoise(tt * 0.9, 80 + lane)) * 0.08; // waits on disk now and then
        const head = clamp01(k * speed * 1.1 - stall) * 330;
        return (
          <g key={lane}>
            <Label x={14} y={y + 13}>{`T${lane}`}</Label>
            {Array.from({ length: 10 }, (_, i) => {
              const x = 44 + i * 33;
              const scanned = x + 24 < 44 + head;
              const hit = scanned && hash(run * 16 + i, 90 + lane) > 0.8;
              return <rect key={i} x={x} y={y} width="24" height="18" rx="1.5" fill={hit ? OR : scanned ? '#2a3237' : PANEL} stroke={hit ? OR : GRID} strokeWidth="1" />;
            })}
            {head < 330 && <line x1={44 + head} y1={y - 4} x2={44 + head} y2={y + 22} stroke={INK} strokeWidth="1.5" />}
          </g>
        );
      })}
    </Frame>
  );
}

// ---------- Bank: transactions of random size and direction arrive at irregular moments ----------
const TX_GAP = 1.9;
const txAt = (n: number) => n * TX_GAP + hash(n, 100) * 1.4;
const txValue = (n: number) => (hash(n, 101) > 0.45 ? 1 : -1) * (0.15 + hash(n, 102) * 0.8);
function Ledger() {
  const ref = useRef<SVGSVGElement>(null);
  const t = useTicker(ref);
  const n0 = Math.floor(t / TX_GAP);
  const n = txAt(n0) <= t ? n0 : n0 - 1;
  const age = t - txAt(n);
  const slide = 1 - (1 - Math.min(age / 0.6, 1)) ** 3;
  const flash = Math.max(0, 1 - age / 0.5);
  return (
    <Frame svgRef={ref}>
      <g transform="translate(330 22)">
        <rect x="0" y="12" width="40" height="30" rx="3" fill={PANEL} stroke={flash > 0 ? OR : MUTE} strokeWidth="1.2" />
        <path d="M8 12V6a12 12 0 0 1 24 0v6" fill="none" stroke={MUTE} strokeWidth="2" />
        <circle cx="20" cy="27" r={3.5 + flash * 2} fill={OR} />
      </g>
      <clipPath id="ledger-clip"><rect x="30" y="14" width="270" height="132" /></clipPath>
      <g clipPath="url(#ledger-clip)">
        {Array.from({ length: 6 }, (_, row) => {
          const v = txValue(n - row);
          const y = 14 + (row - 1 + slide) * 26;
          return (
            <g key={n - row} transform={`translate(0 ${y})`} opacity={row === 0 ? slide : 1}>
              <rect x="30" y="0" width="270" height="20" fill={PANEL} />
              <path d={v > 0 ? 'M42 14l5-6 5 6' : 'M42 6l5 6 5-6'} fill="none" stroke={v > 0 ? OR : MUTE} strokeWidth="1.8" />
              <rect x="62" y="7" width={40 + hash(n - row, 103) * 50} height="6" fill={GRID} />
              <rect x={290 - Math.abs(v) * 120} y="6" width={Math.abs(v) * 120} height="8" fill={v > 0 ? OR : MUTE} opacity={v > 0 ? 0.85 : 0.6} />
            </g>
          );
        })}
      </g>
    </Frame>
  );
}

const ART = { telemetry: Telemetry, lidar: LidarMap, sos: SosMap, pcb: Pcb, threads: Threads, ledger: Ledger } as const;
export type ArtKind = keyof typeof ART;

export default function ProjectArt({ kind }: { kind: ArtKind }) {
  const A = ART[kind];
  return <A />;
}
