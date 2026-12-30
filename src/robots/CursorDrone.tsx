import { useEffect, useRef } from 'react';
import { createStage, damp, clamp, type Stage } from './scene';

const SIZE = 190; // canvas side in px
const OFF = { x: 92, y: -78 }; // where it hovers relative to the cursor: beside it, never on what is being read
const LOCK = 'a, button, input, textarea, [data-lock]';

/** Small drone that flies after the cursor, and a target marker that locks onto links, buttons and cards. */
const CursorDrone = () => {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const mark = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current;
    const cv = canvas.current;
    const tg = mark.current;
    if (!el || !cv || !tg) return;
    let stage: Stage | null = null;
    let raf = 0;
    let gone = false;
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
    let last = 0;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const s = stage;
      if (!s) return;
      const dt = last ? Math.min((now - last) / 1000, 0.04) : 0.016;
      last = now;
      const W = window.innerWidth;
      const H = window.innerHeight;
      // stay on screen: hover on the other side of the cursor near the right and top edges
      const gx = m.on ? m.x + (m.x + OFF.x + 70 > W ? -OFF.x : OFF.x) : W - 80;
      const gy = m.on ? (m.y + OFF.y < 110 ? m.y + 88 : m.y + OFF.y) : H - 90;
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
      const { drone } = s.joints;
      drone.rotation.set(0.1 + p.pitch, p.yaw, p.roll, 'ZXY');
      p.spin += dt * 46;
      for (let i = 0; i < 4; i++) s.joints[`prop${i}`].rotation.y = (i % 2 ? -1 : 1) * p.spin + i;
      s.render();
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
    createStage(cv, 'drone').then((s) => {
      if (gone) return s.dispose();
      stage = s;
      s.camera.position.set(0, 4.2, 10);
      s.camera.lookAt(0, 0, 0);
      s.fit(SIZE, SIZE, SIZE / 9.2);
      raf = requestAnimationFrame(tick);
    }).catch(() => {});
    const vis = () => {
      cancelAnimationFrame(raf);
      last = 0;
      if (!document.hidden && stage) raf = requestAnimationFrame(tick);
    };
    window.addEventListener('pointermove', move, { passive: true });
    document.documentElement.addEventListener('pointerleave', leave);
    document.addEventListener('visibilitychange', vis);
    return () => {
      gone = true;
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', move);
      document.documentElement.removeEventListener('pointerleave', leave);
      document.removeEventListener('visibilitychange', vis);
      stage?.dispose();
    };
  }, []);
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-40 overflow-hidden">
      <div ref={mark} className="target absolute left-0 top-0 opacity-0"><i /><i /><i /><i /></div>
      <div ref={box} className="absolute left-0 top-0 will-change-transform" style={{ width: SIZE, height: SIZE, transform: 'translate3d(-400px,0,0)' }}>
        <canvas ref={canvas} className="size-full" />
      </div>
    </div>
  );
};
export default CursorDrone;
