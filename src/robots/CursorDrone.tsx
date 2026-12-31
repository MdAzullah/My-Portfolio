import { useEffect, useRef } from 'react';
import { BASE } from '../data/content';
import { createStage, damp, clamp, hasMouse, type Pose, type Stage } from './scene';

const TOUCH = !hasMouse();
const SMALL = TOUCH && Math.min(window.innerWidth, window.innerHeight) < 400;
const SIZE = SMALL ? 100 : TOUCH ? 128 : 190; // canvas side in px
const OFF = TOUCH ? { x: 62, y: -74 } : { x: 92, y: -78 }; // where it hovers relative to the cursor: beside it, never on what is being read
const LOCK = 'a, button, input, textarea, [data-lock]';

/** Small drone that flies after the cursor, and a target marker that locks onto links, buttons and cards. */
const CursorDrone = () => {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const mark = useRef<HTMLDivElement>(null);
  const still = useRef<HTMLImageElement>(null); // flies until the live model is ready
  useEffect(() => {
    const el = box.current;
    const cv = canvas.current;
    const tg = mark.current;
    if (!el || !cv || !tg) return;
    let stage: Stage | null = null;
    let raf = 0;
    let first: (() => void) | undefined = () => {
      if (still.current) still.current.style.display = 'none';
      first = undefined;
    };
    const gone = new AbortController();
    const m = { x: 0, y: 0, on: false, over: null as Element | null };
    const p = { x: window.innerWidth + 120, y: 160, vx: 0, vy: 0, roll: 0, pitch: 0, yaw: -0.5, spin: 0 };
    const t = { x: 0, y: 0, w: 30, h: 30, o: 0 };
    const move = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      if (!m.on) {
        t.x = e.clientX;
        t.y = e.clientY;
      }
      m.x = e.clientX;
      m.y = e.clientY;
      m.on = true;
      m.over = (e.target as Element | null)?.closest?.(LOCK) ?? null;
    };
    const leave = () => (m.on = false);
    // touch: it flies to the finger, also while scrolling, and goes back to its corner afterwards
    let home = 0;
    const touch = (e: TouchEvent) => {
      const f = e.touches[0];
      if (!f) return;
      clearTimeout(home);
      if (!m.on) {
        t.x = f.clientX;
        t.y = f.clientY;
      }
      m.x = f.clientX;
      m.y = f.clientY;
      m.on = true;
      if (e.type === 'touchstart') m.over = (e.target as Element | null)?.closest?.(LOCK) ?? null;
      else m.over = null;
    };
    const lift = () => (home = window.setTimeout(leave, 1600));
    let scrolled = window.scrollY;
    /** The page rushing past pushes the resting drone a little, so it tilts and settles again. */
    const drag = () => {
      if (TOUCH && !m.on) p.vy -= clamp((window.scrollY - scrolled) * 5, -260, 260);
      scrolled = window.scrollY;
    };
    let last = 0;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = last ? Math.min((now - last) / 1000, 0.04) : 0.016;
      last = now;
      const W = window.innerWidth;
      const H = window.innerHeight;
      // stay on screen: hover on the other side of the cursor near the right and top edges
      const gx = m.on ? m.x + (m.x + OFF.x + 70 > W ? -OFF.x : OFF.x) : W - (SMALL ? 42 : TOUCH ? 56 : 80);
      const gy = m.on ? (m.y + OFF.y < 110 ? m.y + 88 : m.y + OFF.y) : H - (window.innerWidth < 768 ? 116 : TOUCH ? 64 : 90);
      const bob = Math.sin(now / 620) * 5;
      const ax = (gx - p.x) * 26 - p.vx * 8.6;
      const ay = (gy + bob - p.y) * 26 - p.vy * 8.6;
      p.vx = clamp(p.vx + ax * dt, -2200, 2200);
      p.vy = clamp(p.vy + ay * dt, -2200, 2200);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      // a real quadcopter leans into the direction it accelerates and travels
      p.roll = damp(p.roll, clamp(-p.vx / 1500 - ax / 26000, -0.6, 0.6), 9, dt);
      p.pitch = damp(p.pitch, clamp(p.vy / 3200, -0.25, 0.3), 7, dt);
      // the nose (camera) turns towards the target
      p.yaw = damp(p.yaw, clamp((m.x - p.x) / 160, -0.75, 0.75), 4, dt);
      p.spin += dt * 46;
      const pose: Pose = { 'drone.rx': 0.1 + p.pitch, 'drone.ry': p.yaw, 'drone.rz': p.roll };
      for (let i = 0; i < 4; i++) pose[`prop${i}.ry`] = (i % 2 ? -1 : 1) * p.spin + i;
      stage?.draw(pose, first);
      el.style.transform = `translate3d(${p.x - SIZE / 2}px, ${p.y - SIZE / 2}px, 0)`;
      // target marker
      const r = m.on && m.over?.isConnected ? m.over.getBoundingClientRect() : null;
      const lock = r && r.width < W * 0.7 && r.height < H * 0.85;
      const k = lock ? { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width + 14, h: r.height + 12 } : { x: m.x, y: m.y, w: 34, h: 34 };
      t.x = damp(t.x, k.x, 20, dt);
      t.y = damp(t.y, k.y, 20, dt);
      t.w = damp(t.w, k.w, 16, dt);
      t.h = damp(t.h, k.h, 16, dt);
      t.o = damp(t.o, m.on ? 1 : 0, 8, dt);
      tg.style.opacity = String(t.o);
      tg.style.transform = `translate3d(${t.x - t.w / 2}px, ${t.y - t.h / 2}px, 0)`;
      tg.style.width = `${t.w}px`;
      tg.style.height = `${t.h}px`;
    };
    createStage(cv, 'drone', [0, 4.2, 10], gone.signal).then((s) => {
      if (gone.signal.aborted) return s.dispose();
      stage = s;
      s.fit(SIZE, SIZE, SIZE / 9.2);
    }).catch(() => {}); // the picture keeps flying
    raf = requestAnimationFrame(tick);
    const vis = () => {
      cancelAnimationFrame(raf);
      last = 0;
      if (!document.hidden) raf = requestAnimationFrame(tick);
    };
    window.addEventListener('pointermove', move, { passive: true });
    window.addEventListener('touchstart', touch, { passive: true });
    window.addEventListener('touchmove', touch, { passive: true });
    window.addEventListener('touchend', lift, { passive: true });
    window.addEventListener('touchcancel', lift, { passive: true });
    window.addEventListener('scroll', drag, { passive: true });
    document.documentElement.addEventListener('pointerleave', leave);
    document.addEventListener('visibilitychange', vis);
    return () => {
      gone.abort();
      cancelAnimationFrame(raf);
      clearTimeout(home);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('touchstart', touch);
      window.removeEventListener('touchmove', touch);
      window.removeEventListener('touchend', lift);
      window.removeEventListener('touchcancel', lift);
      window.removeEventListener('scroll', drag);
      document.documentElement.removeEventListener('pointerleave', leave);
      document.removeEventListener('visibilitychange', vis);
      stage?.dispose();
    };
  }, []);
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-40 overflow-hidden">
      <div ref={mark} className="target absolute left-0 top-0 opacity-0"><i /><i /><i /><i /></div>
      <div ref={box} className="absolute left-0 top-0 will-change-transform" style={{ width: SIZE, height: SIZE, transform: 'translate3d(-400px,0,0)' }}>
        <img ref={still} src={`${BASE}robots/drone.webp`} alt="" className="absolute inset-0 size-full" />
        <canvas ref={canvas} className="relative size-full" />
      </div>
    </div>
  );
};
export default CursorDrone;
