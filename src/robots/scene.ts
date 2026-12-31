import { heroLanded } from '../lib/heroLanded';
import { BASE } from '../data/content';

/**
 * Joint values by name, e.g. { 'head.ry': 0.2, 'rig.px': 1 }: r = rotation, p = position, then the axis.
 * Joint names come from blender/robots.py; `rig` holds the whole robot. 1 unit = 100 mm, front is +Z, up is +Y.
 */
export type Pose = Record<string, number>;
type Model = 'drone' | 'dog' | 'arm';
export type StageOptions = { model: Model; dpr: number; camera: [number, number, number] };
export type ToWorker =
  | { type: 'load'; url: string }
  | { type: 'probe' }
  | { type: 'start'; canvas: OffscreenCanvas; options: StageOptions }
  | { type: 'fit'; w: number; h: number; scale: number }
  | { type: 'draw'; pose: Pose };
export type FromWorker = 'awake' | 'loaded' | 'failed' | 'able' | 'unable' | 'ready' | 'drawn';

export type Stage = {
  /** Canvas size in CSS pixels and how many of them one unit takes. */
  fit: (w: number, h: number, scale: number) => void;
  /** Draws a pose. Skipped while the previous one is still being drawn, so a slow device never falls behind. */
  draw: (pose: Pose, drawn?: () => void) => void;
  dispose: () => void;
};

const modelUrl = (model: Model) => new URL(`${BASE}robots/${model}.glb`, location.href).href;
const answer = (worker: Worker, ...wanted: FromWorker[]) => new Promise<FromWorker>((done) => {
  const hear = (e: MessageEvent<FromWorker>) => {
    if (e.data !== 'failed' && !wanted.includes(e.data)) return;
    worker.removeEventListener('message', hear);
    done(e.data);
  };
  worker.addEventListener('message', hear);
  worker.addEventListener('error', () => done('failed'), { once: true });
});

type Prepared = { worker: Promise<Worker>; loaded: Promise<FromWorker> };
let codeHere: Promise<unknown> | null = null; // the first robot fetches the shared 3D code; the others wait for it and then find it in the browser's cache
const prepared = new Map<Model, Prepared>();
/** Starts a robot's background thread and download. Costs the page and the graphics card nothing. */
function prepare(model: Model): Prepared | null {
  if (!('transferControlToOffscreen' in HTMLCanvasElement.prototype)) return null;
  let p = prepared.get(model);
  if (!p) {
    const make = () => {
      const w = new Worker(new URL('./robot.worker.ts', import.meta.url), { type: 'module' });
      codeHere ??= answer(w, 'awake');
      const loaded = answer(w, 'loaded');
      w.postMessage({ type: 'load', url: modelUrl(model) } satisfies ToWorker);
      return { w, loaded };
    };
    const made = codeHere ? codeHere.then(make) : Promise.resolve(make());
    p = { worker: made.then((m) => m.w), loaded: made.then((m) => m.loaded) };
    prepared.set(model, p);
  }
  return p;
}

let all: Promise<void> | null = null;
/** Fetches all robots while the big drone is still flying, so they can appear right after it has landed. One by one: they share their code. */
export const prepareRobots = () => (all ??= (async () => {
  new Image().src = `${BASE}robots/drone.webp`; // shown until the live small drone is ready
  for (const model of ['drone', 'arm', 'dog'] as const) await prepare(model)?.loaded;
})());

type Job = { canvas: HTMLCanvasElement; run: () => Promise<unknown> };
const waiting: Job[] = [];
let working = false;
const onScreen = ({ canvas }: Job) => {
  const r = canvas.getBoundingClientRect();
  return r.width > 0 && r.bottom > 0 && r.right > 0 && r.top < window.innerHeight;
};
/** Robots start one after another; the one the visitor is looking at goes first. */
async function work() {
  if (working) return;
  working = true;
  while (waiting.length) {
    const next = waiting.find(onScreen) ?? waiting[0];
    waiting.splice(waiting.indexOf(next), 1);
    await next.run();
  }
  working = false;
}

/** One small transparent picture with a robot from public/robots, drawn in a background thread. Drawing starts after the landing. */
export async function createStage(canvas: HTMLCanvasElement, model: Model, camera: StageOptions['camera'], signal: AbortSignal): Promise<Stage> {
  await Promise.resolve(); // React's development mode mounts twice: the first round is cancelled by now
  signal.throwIfAborted();
  const early = prepare(model);
  await heroLanded;
  if (early) await early.loaded; // a robot still downloading does not hold up the others
  const options: StageOptions = { model, camera, dpr: Math.min(window.devicePixelRatio, 2) };
  return new Promise<Stage>((ok, no) => {
    waiting.push({ canvas, run: () => start(canvas, options, signal).then(ok, no) });
    void work();
  });
}

async function start(canvas: HTMLCanvasElement, options: StageOptions, signal: AbortSignal): Promise<Stage> {
  signal.throwIfAborted();
  const worker = await prepare(options.model)?.worker;
  prepared.delete(options.model); // used up: a later start gets a new one
  const send = (m: ToWorker, move: Transferable[] = []) => worker?.postMessage(m, move);
  let able = false;
  if (worker) {
    const reply = answer(worker, 'able', 'unable');
    send({ type: 'probe' });
    able = (await reply) === 'able';
  }
  if (!worker || !able) {
    worker?.terminate();
    const { createEngine, loadModel } = await import('./engine');
    const engine = await createEngine(canvas, options, loadModel(modelUrl(options.model)));
    return { fit: engine.fit, draw: (pose, drawn) => { engine.render(pose); drawn?.(); }, dispose: engine.dispose };
  }
  if (signal.aborted) {
    worker.terminate();
    signal.throwIfAborted();
  }
  const off = canvas.transferControlToOffscreen();
  const ready = answer(worker, 'ready');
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
