import { useEffect, useRef } from 'react';
import { calm, clamp, createStage, damp, whileVisible, type Pose, type Stage } from './scene';

const L = 1.05; // thigh and shin length
const LEGS = [
  { id: 'FL', phase: 0 }, { id: 'BR', phase: 0 }, // trot: diagonal legs move together
  { id: 'FR', phase: 0.5 }, { id: 'BL', phase: 0.5 },
];
const STRIDE = 1.15; // ground covered while a foot is down
const STAND = 1.72; // hip height

/** Robot dog that walks along its strip towards the cursor and looks at it; without a mouse it patrols. */
const Dog = ({ className }: { className?: string }) => {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = canvas.current;
    if (!cv) return;
    let stage: Stage | null = null;
    let stop = () => {};
    const gone = new AbortController();
    const mouse = { x: 0, y: 0, on: false };
    const move = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      mouse.on = true;
    };
    let forget = 0;
    const touch = (e: TouchEvent) => {
      mouse.x = e.touches[0].clientX;
      mouse.y = e.touches[0].clientY;
      mouse.on = true;
      clearTimeout(forget);
      forget = window.setTimeout(() => (mouse.on = false), 3000); // then it goes back to its patrol
    };
    const begin = async () => {
      const s = await createStage(cv, 'dog', [0, 3.2, 10], gone.signal);
      if (gone.signal.aborted) return s.dispose();
      stage = s;
      let w = 0;
      let h = 0;
      let scale = 1;
      const size = () => {
        w = cv.clientWidth;
        h = cv.clientHeight;
        scale = h / 4.25;
        s.fit(w, h, scale);
      };
      size();
      const ro = new ResizeObserver(size);
      ro.observe(cv);
      const st = { x: 0, v: 0, yaw: 0.9, phase: 0, gait: 0, headYaw: 0, headPitch: 0, patrol: 1 };
      const still = calm();
      const step = (dt: number, t: number) => {
        const r = cv.getBoundingClientRect();
        const half = Math.max(0.1, w / scale / 2 - 2.3);
        const near = mouse.on && mouse.y > r.top - 260 && mouse.y < r.bottom + 160;
        const mx = (mouse.x - r.left - w / 2) / scale;
        if (!near && Math.abs(st.x - st.patrol * half) < 0.3) st.patrol *= -1;
        const goal = near ? clamp(mx, -half, half) : st.patrol * half;
        const gap = goal - st.x;
        const want = still ? 0 : clamp(gap * 1.1, near ? -2.6 : -1.1, near ? 2.6 : 1.1) * (Math.abs(gap) < 0.25 ? 0 : 1);
        st.v = damp(st.v, want, 3.2, dt);
        st.x += st.v * dt;
        const speed = Math.abs(st.v);
        st.gait = damp(st.gait, speed > 0.12 ? 1 : 0, 6, dt);
        st.phase = (st.phase + dt * (st.gait > 0.05 ? Math.max(speed / STRIDE / 2, 0.55) : 0)) % 1;
        // walking: side-on to the viewer; standing: turned towards the viewer
        const face = speed > 0.12 ? Math.sign(st.v) * 1.22 : clamp(Math.sign(st.yaw) * 0.85, -0.85, 0.85);
        st.yaw = damp(st.yaw, face, 3.4, dt);
        const bob = still ? 0 : st.gait * 0.035 * Math.sin(st.phase * Math.PI * 4) + (1 - st.gait) * 0.02 * Math.sin(t * 1.8);
        const body = STAND + 0.14 + bob;
        const pose: Pose = {
          'rig.px': st.x, 'rig.py': -1.55, 'rig.ry': st.yaw,
          'dog.py': body, 'dog.rx': 0.02 * st.gait * Math.sin(st.phase * Math.PI * 4 + 1), 'dog.rz': 0.02 * st.gait * Math.sin(st.phase * Math.PI * 2),
        };
        for (const { id, phase } of LEGS) {
          const p = (st.phase + phase) % 1;
          const reach = (STRIDE / 2) * st.gait * clamp(speed / 1.2, 0.45, 1);
          // first half: the foot stays on the ground and moves back; second half: it swings forward in the air
          const down = p < 0.5;
          const q = down ? p * 2 : (p - 0.5) * 2;
          const z = (down ? 1 - 2 * q : -Math.cos(Math.PI * q)) * reach + (id[0] === 'F' ? 0.05 : -0.05);
          const lift = down ? 0 : Math.sin(Math.PI * q) * 0.34 * st.gait;
          const y = -(body - 0.04 - 0.1) + lift;
          const d = Math.min(Math.hypot(z, y), 2 * L - 0.01);
          const knee = Math.PI - Math.acos(clamp((2 * L * L - d * d) / (2 * L * L), -1, 1));
          // rotation about +X takes "down" towards -Z; the knee bends the shin forward again
          pose[`thigh${id}.rx`] = Math.atan2(-z, -y) + knee / 2;
          pose[`calf${id}.rx`] = -knee;
        }
        // head: look at the cursor, else ahead with a slow glance around
        let hy = still ? 0 : 0.25 * Math.sin(t * 0.7) * (1 - st.gait);
        let hp = 0;
        if (near) {
          const a = Math.atan2(mx - st.x - Math.sin(st.yaw) * 1.6, 2.4);
          hy = clamp(a - st.yaw, -0.75, 0.75);
          hp = clamp((mouse.y - (r.top + h * 0.42)) / 420, -0.45, 0.35);
        }
        st.headYaw = damp(st.headYaw, hy, 5, dt);
        st.headPitch = damp(st.headPitch, hp, 5, dt);
        pose['head.rx'] = st.headPitch;
        pose['head.ry'] = st.headYaw;
        s.draw(pose, drawn);
      };
      let drawn: (() => void) | undefined = () => {
        cv.style.opacity = '1';
        drawn = undefined;
      };
      step(0.016, 0);
      const end = still ? () => {} : whileVisible(cv, step);
      stop = () => {
        end();
        ro.disconnect();
      };
    };
    // the model loads when the section comes near
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      begin().catch(() => {}); // no WebGL or no network: the page works without the dog
    }, { rootMargin: '3500px' });
    io.observe(cv);
    window.addEventListener('pointermove', move, { passive: true });
    window.addEventListener('touchstart', touch, { passive: true });
    window.addEventListener('touchmove', touch, { passive: true });
    return () => {
      gone.abort();
      io.disconnect();
      clearTimeout(forget);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('touchstart', touch);
      window.removeEventListener('touchmove', touch);
      stop();
      stage?.dispose();
    };
  }, []);
  return <canvas ref={canvas} aria-hidden className={`block w-full opacity-0 transition-opacity duration-700 ${className ?? ''}`} />;
};
export default Dog;
