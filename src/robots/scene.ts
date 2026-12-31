import { heroLanded } from '../lib/heroLanded';
import { BASE } from '../data/content';

/**
 * Joint values by name, e.g. { 'head.ry': 0.2, 'rig.px': 1 }: r = rotation, p = position, then the axis.
 * Joint names come from blender/robots.py; `rig` holds the whole robot. 1 unit = 100 mm, front is +Z, up is +Y.
 */
export type Pose = Record<string, number>;
export type StageOptions = { model: 'drone' | 'dog' | 'arm'; url: string; dpr: number; camera: [number, number, number] };
export type ToWorker =
  | { type: 'start'; canvas: OffscreenCanvas; options: StageOptions }
  | { type: 'fit'; w: number; h: number; scale: number }
  | { type: 'draw'; pose: Pose };

export type Stage = {
  /** Canvas size in CSS pixels and how many of them one unit takes. */
  fit: (w: number, h: number, scale: number) => void;
  /** Draws a pose. Skipped while the previous one is still being drawn, so a slow device never falls behind. */
  draw: (pose: Pose, drawn?: () => void) => void;
  dispose: () => void;
};

let queue: Promise<unknown> = Promise.resolve();

/** One small transparent picture with a robot from public/robots, drawn in a background thread. Robots start one after another, after the landing. */
export async function createStage(canvas: HTMLCanvasElement, model: StageOptions['model'], camera: StageOptions['camera'], signal: AbortSignal): Promise<Stage> {
  await heroLanded;
  const options: StageOptions = { model, camera, dpr: Math.min(window.devicePixelRatio, 2), url: new URL(`${BASE}robots/${model}.glb`, location.href).href };
  const run = queue.then(() => {
    signal.throwIfAborted();
    return start(canvas, options, signal);
  });
  queue = run.catch(() => {});
  return run;
}

async function start(canvas: HTMLCanvasElement, options: StageOptions, signal: AbortSignal): Promise<Stage> {
  const worker = 'transferControlToOffscreen' in canvas ? new Worker(new URL('./robot.worker.ts', import.meta.url), { type: 'module' }) : null;
  const answer = () => new Promise<string>((r) => {
    worker!.onmessage = (e) => r(e.data);
    worker!.onerror = () => r('failed');
  });
  if (!worker || (await answer()) !== 'able') {
    worker?.terminate();
    const engine = await (await import('./engine')).createEngine(canvas, options);
    return { fit: engine.fit, draw: (pose, drawn) => { engine.render(pose); drawn?.(); }, dispose: engine.dispose };
  }
  if (signal.aborted) {
    worker.terminate();
    signal.throwIfAborted();
  }
  const send = (m: ToWorker, move: Transferable[] = []) => worker.postMessage(m, move);
  const off = canvas.transferControlToOffscreen();
  const ready = answer();
  send({ type: 'start', canvas: off, options }, [off]);
  if ((await ready) !== 'ready') {
    worker.terminate();
    throw new Error('robot');
  }
  let busy = false;
  let drew = 0;
  let after: (() => void) | undefined;
  worker.onmessage = () => {
    busy = false;
    after?.();
  };
  return {
    fit: (w, h, scale) => send({ type: 'fit', w, h, scale }),
    draw(pose, drawn) {
      const now = performance.now();
      if (busy || (!drawn && now - drew < 12)) return; // fast screens: the model itself needs no more than 60 to 80 pictures a second; saves battery
      drew = now;
      busy = true;
      after = drawn;
      send({ type: 'draw', pose });
    },
    dispose: () => worker.terminate(),
  };
}

/** Calls `step` every frame while `el` is on screen. Returns a stop function. */
export function whileVisible(el: Element, step: (dt: number, now: number) => void) {
  let raf = 0;
  let last = 0;
  const tick = (now: number) => {
    raf = requestAnimationFrame(tick);
    const dt = last ? Math.min((now - last) / 1000, 0.05) : 0;
    last = now;
    step(dt, now / 1000);
  };
  const io = new IntersectionObserver(([e]) => {
    if (e.isIntersecting && !raf) {
      last = 0;
      raf = requestAnimationFrame(tick);
    } else if (!e.isIntersecting && raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  });
  io.observe(el);
  return () => {
    io.disconnect();
    cancelAnimationFrame(raf);
  };
}

export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
/** Moves `a` towards `b` at an even rate whatever the frame rate. */
export const damp = (a: number, b: number, rate: number, dt: number) => b + (a - b) * Math.exp(-rate * dt);
export const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
export const hasMouse = () => window.matchMedia('(hover: hover) and (pointer: fine)').matches;
