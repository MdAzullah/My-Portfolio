import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { BASE } from '../data/content';
import { droneParts, type PartId } from '../data/droneParts';
import PartDetails from './PartDetails';
import anchors from '../data/droneAnchors.json';
import { heroLanded, markLanded } from '../lib/heroLanded';
import { alphaVideo } from '../lib/alphaVideo';
import { fetchVideo, loadVideo } from '../lib/loadVideo';
import { prepareRobots } from '../robots/scene';
import { modest, smallPictures, reducedMotion, verySlow } from '../lib/device';

/**
 * Hero drone, rendered in Blender (Portfolio-3D/film2.py):
 *  1. it flies in from a random side of the page: a transparent video, moved across the page here,
 *  2. it lands on the H pad and the propellers stop,
 *  3. scrolling then takes it apart, and scrolling back puts it together,
 *  4. a click on the assembled drone lets it take off, hover for a moment and land again.
 * The anatomy follows the scroll through a spring, so wheel steps never show as jerks.
 */
const SIDES = ['left', 'right', 'top', 'bottom'] as const;
const FLIGHT = 3.3; // seconds
const CUT = 0.68; // share of the picture height kept in the flight video (encode-flight.mjs)
const ANAT = 110;
const HOVER = 4.5; // seconds in the air after a click
const HOVER_PICS = 6; // half a turn of the propellers
const PATIENCE = 11000; // ms: after this the drone is shown standing on the pad instead of an empty pad
const AHEAD = 10; // frames decoded in advance; decoded frames are large, so only a few are kept

const track = anchors as Record<string, number[][]>;

/** at: frame of the anatomy where the part has clearly come off. x/y: label position in percent of the picture. Texts: data/droneParts.ts. */
const PLACES = {
  gps: { at: 30, x: 100, y: 5, right: true },
  fc: { at: 40, x: 100, y: 17, right: true },
  companion: { at: 50, x: 100, y: 29, right: true },
  motor: { at: 88, x: 0, y: 24, right: false },
  battery: { at: 60, x: 0, y: 72, right: false },
  camera: { at: 70, x: 100, y: 72, right: true },
};
const LABELS = droneParts.map((p) => ({ part: p.id, name: p.name, note: p.note, film: p.film, ...PLACES[p.id] }));
/** Middle of the part itself, seen from the point its line leads to (percent of the picture). */
const middle = (l: (typeof LABELS)[number]) => {
  const end = track[l.part][ANAT - 1];
  return [l.film[0] - end[0], l.film[1] - end[1]];
};
type Early = { side: (typeof SIDES)[number]; url: string; film: Promise<{ blob: Blob; took: number }>; stop: () => void };

/** The robots' files go before the bulk of the take-apart pictures; never waits longer than 6 s. */
const robotsLoaded = () => (modest() ? Promise.resolve() : Promise.race([prepareRobots(), new Promise<void>((r) => setTimeout(r, 6000))]));

/** Show one still picture in place of the film. */
const wantsStill = () => reducedMotion() || verySlow();
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (t: number) => t * t * (3 - 2 * t);
/** Share of the way flown at time u: cruise, gentle braking, then a short hover. The rendered drone leans to this same curve (film2.py). */
const CRUISE = 0.28;
const BRAKE = 0.54;
const flown = (u: number) => {
  const s = clamp((u - CRUISE) / BRAKE);
  return (Math.min(u, CRUISE) + BRAKE * (s / 2 + Math.sin(Math.PI * s) / (2 * Math.PI))) / (CRUISE + BRAKE / 2);
};

/** Resolves once the page draws evenly (12 quick pictures in a row), after a second at the latest: a busy start-up must not show in the flight. */
const steady = () => new Promise<void>((done) => {
  const born = performance.now();
  let last = born;
  let even = 0;
  const look = (now: number) => {
    even = now - last < 30 ? even + 1 : 0;
    last = now;
    if (even >= 12 || now - born > 1000) done();
    else requestAnimationFrame(look);
  };
  requestAnimationFrame(look);
});

/** The numbered pictures that follow the scroll. A rough set arrives first, then the ones in between; only a few stay decoded. */
class Clip {
  private blobs: (Blob | undefined)[] = [];
  private maps = new Map<number, ImageBitmap | null>(); // null: being decoded
  private started?: Promise<void>;
  constructor(private dir: string, readonly count: number, private signal: AbortSignal) {}
  /** Starts the download once; later calls return the same promise. */
  load(lanes = 6) {
    return (this.started ??= this.fetchAll(lanes));
  }
  private async fetchAll(lanes: number) {
    // every fourth picture during the flight, enough to start scrolling; the ones in between after the landing
    const asked = new Set<number>();
    for (const steps of [[8, 4], [2, 1]]) {
      const order = steps[0] === 8 ? [0, this.count - 1] : [];
      for (const step of steps) for (let i = 0; i < this.count; i += step) if (!asked.has(i) && !order.includes(i)) order.push(i);
      order.forEach((i) => asked.add(i));
      await this.fetchThese(order, lanes);
      await heroLanded;
      await robotsLoaded();
    }
  }
  private async fetchThese(order: number[], lanes: number) {
    await Promise.all(Array.from({ length: lanes }, async () => {
      for (let i = order.shift(); i !== undefined && !this.signal.aborted; i = order.shift()) {
        try {
          const r = await fetch(`${this.dir}/${String(i).padStart(3, '0')}.webp`, { signal: this.signal, priority: 'low' } as RequestInit); // the robots' files may overtake
          if (r.ok) this.blobs[i] = await r.blob();
        } catch {
          /* lost picture: its neighbour is shown */
        }
      }
    }));
  }
  /** Nearest picture that has arrived, or -1. */
  private near(i: number) {
    for (let d = 0; d < this.count; d++) {
      if (this.blobs[i - d]) return i - d;
      if (this.blobs[i + d]) return i + d;
    }
    return -1;
  }
  /** Best decoded picture for frame i, and the one after it when that is ready too. `dir` tells which neighbours to prepare. */
  get(i: number, dir: number): { n: number; map: ImageBitmap; next?: ImageBitmap } | null {
    for (let k = -2; k <= AHEAD; k++) this.decode(this.near(clamp(i + k * (dir || 1), 0, this.count - 1)));
    let best: { n: number; map: ImageBitmap; next?: ImageBitmap } | null = null;
    for (const [n, map] of this.maps) if (map && (!best || Math.abs(n - i) < Math.abs(best.n - i))) best = { n, map };
    for (const [n, map] of this.maps) {
      if (map && n !== best?.n && Math.abs(n - i) > AHEAD + 8) {
        map.close();
        this.maps.delete(n);
      }
    }
    if (best) best.next = this.maps.get(best.n + 1) ?? undefined;
    return best;
  }
  private decode(i: number) {
    const b = this.blobs[i];
    if (!b || this.maps.has(i)) return;
    this.maps.set(i, null);
    createImageBitmap(b).then((m) => {
      if (this.signal.aborted) m.close();
      else this.maps.set(i, m);
    }, () => {});
  }
  free() {
    this.maps.forEach((m) => m?.close());
    this.maps.clear();
  }
}

const DroneFilm = () => {
  const [still] = useState(wantsStill);
  const [size] = useState(() => (smallPictures() ? 'sm' : 'lg'));
  const dir = `${BASE}drone/${size}`;
  const box = useRef<HTMLDivElement>(null);
  const main = useRef<HTMLCanvasElement>(null);
  const shade = useRef<HTMLImageElement>(null);
  const plane = useRef<HTMLCanvasElement>(null);
  const hint = useRef<HTMLParagraphElement>(null);
  const rail = useRef<HTMLDivElement>(null);
  const count = useRef<HTMLSpanElement>(null);
  const tip = useRef<HTMLParagraphElement>(null);
  const float = useRef<HTMLCanvasElement>(null);
  const go = useRef<HTMLButtonElement>(null);
  const placed = useRef(0); // anatomy picture on screen now
  const [open, setOpen] = useState<PartId | null>(null); // part shown large

  /** Where a part is on the screen now; null while it is still inside the drone or out of view. */
  const whereIs = useCallback((id: PartId) => {
    const r = box.current?.getBoundingClientRect();
    const l = LABELS.find((q) => q.part === id)!;
    if (!r || placed.current < l.at || r.bottom < 0 || r.top > window.innerHeight) return null;
    const [x, y] = track[id][Math.round(placed.current)];
    const [dx, dy] = middle(l);
    return { x: r.left + ((x + dx) / 100) * r.width, y: r.top + ((y + dy) / 100) * r.height, w: (l.film[2] / 100) * r.width, h: (l.film[3] / 100) * r.height };
  }, []);

  useEffect(() => {
    const root = box.current;
    const cv = main.current;
    const pl = plane.current;
    if (!root || !cv || !pl) return;
    const parts = LABELS.map((l) => ({ l, li: root.querySelector<HTMLElement>(`[data-part="${l.part}"]`)!, line: root.querySelector<SVGGElement>(`[data-lead="${l.part}"]`)!, hit: root.querySelector<HTMLElement>(`[data-hit="${l.part}"]`)!, mid: middle(l) }));
    const place = (f: number) => {
      const i = Math.min(ANAT - 2, Math.floor(f));
      const k = f - i;
      placed.current = f;
      for (const { l, li, line, hit, mid } of parts) {
        const [a, b] = [track[l.part][i], track[l.part][i + 1]];
        const o = clamp((f - l.at) / 8);
        li.style.opacity = line.style.opacity = String(o);
        li.style.visibility = hit.style.visibility = o > 0.3 ? 'visible' : 'hidden'; // also keeps them out of the Tab order
        li.style.transform = `translateX(${(1 - smooth(o)) * (l.right ? 14 : -14)}px)`;
        if (f < l.at) continue; // not visible yet
        const x = `${a[0] + (b[0] - a[0]) * k}%`;
        const y = `${a[1] + (b[1] - a[1]) * k}%`;
        hit.style.left = `${a[0] + (b[0] - a[0]) * k + mid[0]}%`;
        hit.style.top = `${a[1] + (b[1] - a[1]) * k + mid[1]}%`;
        for (const s of line.children) {
          if (s.tagName === 'text') {
            s.setAttribute('x', x);
            s.setAttribute('y', y);
          } else if (s.tagName === 'circle') {
            s.setAttribute('cx', x);
            s.setAttribute('cy', y);
          } else {
            s.setAttribute('x2', x);
            s.setAttribute('y2', y);
          }
        }
      }
    };
    let partsOff = -1;
    let closeUps = false;
    /** Rail under the picture: how far apart it is, and how many labelled parts are off. */
    const progress = (f: number) => {
      rail.current?.style.setProperty('--p', String(f / (ANAT - 1)));
      const n = LABELS.filter((l) => f >= l.at).length;
      if (n !== partsOff && count.current) {
        count.current.textContent = `${(partsOff = n)}/${LABELS.length} parts`;
        if (tip.current) tip.current.style.opacity = n ? '1' : '0';
        if (n === 1 && !closeUps) {
          closeUps = true; // first picture of each close-up, so a click opens it at once
          for (const p of droneParts) new Image().src = `${BASE}drone/parts/${p.id}/00.webp`;
        }
      }
    };
    if (still) {
      place(ANAT - 1);
      markLanded();
      return;
    }
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    const abort = new AbortController();
    const early = (window as Window & { __flight?: Early }).__flight; // download begun by index.html
    const side = early?.side ?? SIDES[Math.floor(Math.random() * SIDES.length)];
    const drift = Math.random() * 2 - 1; // where along that side it appears
    const flightUrl = `${dir}/${side}.mp4`;
    const asked = performance.now();
    const film = early?.url === flightUrl ? early.film : fetchVideo(flightUrl, abort.signal).then((blob) => ({ blob, took: performance.now() - asked }));
    const fly = alphaVideo(pl, film.then((f) => f.blob), abort.signal);
    let flight: 'loading' | 'ready' | 'failed' = 'loading';
    const land = document.createElement('video');
    // one after the other: the landing downloads while the drone is already flying
    let touchdown = false;
    const skip = new AbortController();
    const landing = film.then(({ blob, took }) => fetchVideo(`${dir}/land.mp4`, skip.signal).then((b) => ({ b, blob, took })));
    const landLoaded = loadVideo(land, landing.then((l) => l.b), abort.signal);
    const anat = new Clip(`${dir}/anat`, ANAT, abort.signal);
    const pin = root.closest<HTMLElement>('.hero-pin')!;
    const lane = root.closest<HTMLElement>('.film-track')!;
    const held = lane.firstElementChild as HTMLElement;

    // refreshed further down the page: no arrival, the drone already stands on the pad
    let stage: 'wait' | 'fly' | 'land' | 'scroll' | 'up' | 'hover' = 'wait';
    let time = 0;
    let hover = 0;
    let pos = 0; // anatomy frame, fractional
    let vel = 0;
    let shown = -1;
    let restful = false;
    // take-off on a click
    const hov = float.current!;
    const air = hov.getContext('2d')!;
    const start = go.current!;
    const up = document.createElement('video');
    const pics: ImageBitmap[] = [];
    let lift: Promise<void> | null = null; // its files
    let canLift = false;
    let wish = false; // clicked
    let lifted = false; // this landing follows a take-off
    let home = 0; // scroll position at the click
    let aloft = 0; // seconds of hovering so far
    let mix = 1; // below 1: blending from the landing video into the first picture
    const born = performance.now();
    let from = { x: 0, y: 0, scale: 1, arc: 0 };
    let raf = 0;
    let last = 0;
    let visible = true;
    let seen = false;
    let below = 0; // how far the page was scrolled when the pad came into view

    cv.width = size === 'lg' ? 1000 : 640;
    cv.height = Math.round((cv.width * 5) / 6);
    const draw = (m: ImageBitmap | HTMLVideoElement, alpha = 1) => {
      ctx.globalAlpha = alpha;
      ctx.drawImage(m, 0, 0, cv.width, cv.height);
    };
    /** Anatomy position asked for by the scroll, 0 to 1. */
    const wanted = () => {
      // phones and tablets: the picture alone is held on screen while its track scrolls past
      const run = lane.offsetHeight - held.offsetHeight;
      if (run > 300) return clamp((held.getBoundingClientRect().top - lane.getBoundingClientRect().top - 20) / (run * 0.8));
      const hold = pin.offsetHeight - window.innerHeight;
      if (hold > 400 && window.innerWidth >= 600) return clamp((window.scrollY - 60) / (hold * 0.74)); // the rest of the hold is for reading the labels
      const r = root.getBoundingClientRect(); // no hold: as the picture travels up the screen
      return clamp((window.innerHeight * 0.7 - (r.top + r.height / 2)) / (window.innerHeight * 0.34));
    };
    /** The drone on the pad, taken apart by the scroll from here on. */
    /** Files of the take-off: after everything the scroll needs, or as soon as the pointer comes near. */
    const loadLift = () => (lift ??= (async () => {
      await Promise.all([
        loadVideo(up, `${dir}/takeoff.mp4`, abort.signal),
        ...Array.from({ length: HOVER_PICS }, async (_, i) => {
          const r = await fetch(`${dir}/hover/${i}.webp`, { signal: abort.signal });
          pics[i] = await createImageBitmap(await r.blob());
        }),
        touchdown ? null : loadVideo(land, `${dir}/land.mp4`, abort.signal), // the arrival was skipped
      ]);
      hov.width = pics[0].width;
      hov.height = pics[0].height;
      canLift = true;
    })().catch(() => {})); // lost: the drone stays on its pad
    /** Hovering: the propellers turn in the pictures, the drifting and leaning is done here. */
    const float_ = (now: number) => {
      const t = aloft;
      const e = smooth(clamp(t / 0.8)) * smooth(clamp((HOVER - t) / 0.8)); // starts and ends exactly where the films meet
      air.clearRect(0, 0, hov.width, hov.height);
      air.drawImage(pics[Math.floor(now / 16.7) % HOVER_PICS], 0, 0);
      const x = Math.sin(t * 1.25) * 1.5 + Math.sin(t * 2.9) * 0.3;
      const y = Math.sin(t * 1.9) * 1.6 - 1.2;
      hov.style.transform = `translate3d(${x * e}%, ${y * e}%, 0) rotate(${Math.cos(t * 1.25) * 1.1 * e}deg)`;
      hov.style.visibility = 'visible';
    };
    const settle = () => {
      stage = 'scroll';
      shown = -1;
      lifted = wish = false;
      up.pause();
      hov.style.visibility = 'hidden';
      void anat.load().then(loadLift);
      markLanded();
      pl.style.visibility = 'hidden';
      fly.dispose();
      if (flight === 'loading' || !touchdown) {
        // skipped before it was complete: free the line for what is on screen now
        early?.stop();
        skip.abort();
        void robotsLoaded().then(() => anat.load());
      } else void anat.load();
    };
    const tick = (now: number) => {
      raf = 0;
      const dt = last ? Math.min((now - last) / 1000, 0.05) : 0;
      last = now;
      const hurry = (lifted ? Math.abs(window.scrollY - home) > 60 : window.scrollY - below > 40 + below) ? 2.4 : 1; // already scrolling: land quickly
      if (stage === 'wait') {
        if (!seen && window.scrollY < window.innerHeight * 0.6) {
          /* the pad is mostly below the edge or behind the phone menu: fly when it can be seen */
        } else if (window.scrollY > window.innerHeight * 0.6 + below || flight === 'failed' || (flight === 'loading' && now - born > PATIENCE)) settle();
        else if (flight === 'ready') {
          // start just outside the edge of the window
          const r = root.getBoundingClientRect();
          const W = window.innerWidth;
          const H = window.innerHeight;
          const w = r.width * 0.92;
          const h = r.height * 0.62;
          const cx = r.left + r.width / 2;
          const cy = r.top + r.height * 0.33;
          // smaller means further away: from the top it comes from behind the pad, from the bottom past the viewer
          from = side === 'left' ? { x: -cx - w / 2, y: drift * H * 0.22 - H * 0.08, scale: 0.8, arc: -0.07 * H }
            : side === 'right' ? { x: W - cx + w / 2, y: drift * H * 0.22 - H * 0.08, scale: 0.8, arc: -0.07 * H }
            : side === 'top' ? { x: drift * W * 0.3, y: -cy - h / 2, scale: 0.6, arc: 0 }
            : { x: drift * W * 0.25, y: H - cy + h * 0.75, scale: 1.3, arc: 0 };
          stage = 'fly';
          fly.video.play().catch(() => (flight = 'failed')); // e.g. battery saver: the drone is then simply on the pad
        }
      } else if (stage === 'fly') {
        if (flight === 'failed') {
          settle();
          raf = requestAnimationFrame(tick);
          return;
        }
        fly.video.playbackRate = hurry;
        // own even clock, held close to the video's
        if (fly.video.currentTime > 0) time += dt * hurry + (fly.video.currentTime - time) * Math.min(1, dt * 6);
        if (fly.video.ended) time = FLIGHT;
        fly.draw();
        const u = clamp(time / FLIGHT);
        const rest = 1 - flown(u);
        const arc = Math.sin(Math.PI * flown(u)) * from.arc;
        pl.style.transform = `translate3d(${from.x * rest}px, ${from.y * rest + arc}px, 0) scale(${1 + (from.scale - 1) * rest})`;
        pl.style.visibility = 'visible';
        if (shade.current) shade.current.style.opacity = String(smooth(clamp((u - 0.55) / 0.45)));
        if (u === 1 || fly.video.ended) {
          if (touchdown) {
            stage = 'land';
            land.play().catch(settle);
          } else {
            // slow network: hover above the pad until the landing has arrived
            hover += dt;
            pl.style.transform = `translate3d(${Math.sin(hover * 1.3) * 2}px, ${Math.sin(hover * 2.1) * 4}px, 0)`;
            if (hover > 4) settle();
          }
        }
      } else if (stage === 'up') {
        up.playbackRate = hurry;
        if (up.currentTime > 0) draw(up);
        if (up.ended) {
          stage = 'hover';
          aloft = 0;
          ctx.clearRect(0, 0, cv.width, cv.height); // the pad with the drone's shadow is underneath
          if (shade.current) shade.current.style.opacity = '1';
          float_(now);
        }
      } else if (stage === 'hover') {
        aloft = hurry > 1 ? Math.max(aloft + dt, HOVER - 0.8) : aloft + dt;
        float_(now);
        if (aloft >= HOVER) {
          stage = 'land';
          land.play().catch(settle);
        }
      } else if (stage === 'land') {
        land.playbackRate = hurry;
        if (land.currentTime > 0 || land.ended) {
          draw(land);
          pl.style.visibility = hov.style.visibility = 'hidden';
        } else if (lifted) float_(now);
        if (land.ended) {
          mix = 0;
          settle();
        }
      } else {
        const goal = wanted() * (ANAT - 1);
        // critically damped spring: starts and stops softly, never overshoots
        const k = 18; // about a tenth of a second behind the scroll
        vel += (k * k * (goal - pos) - 2 * k * vel) * dt;
        pos = clamp(pos + vel * dt, 0, ANAT - 1);
        const i = Math.floor(pos);
        const best = anat.get(i, Math.sign(goal - pos));
        // between two pictures: blend them, so the motion has no steps
        const part = best?.n === i && best.next ? pos - i : 0;
        const key = best ? best.n + part : -1;
        if (best && (Math.abs(key - shown) > 0.004 || mix < 1)) {
          mix = Math.min(1, mix + dt * 3);
          draw(best.map, mix < 1 ? 0.12 : 1);
          if (part > 0.004 && best.next && mix === 1) draw(best.next, part);
          shown = key;
          place(pos);
          progress(pos);
        }
        if (wish && canLift && pos < 0.6) {
          stage = 'up';
          lifted = true;
          home = window.scrollY;
          land.pause();
          land.currentTime = up.currentTime = 0;
          up.play().catch(settle);
        }
      }
      // assembled and at rest: it can be started, and the page says so
      const idle = stage === 'scroll' && pos < 1.5;
      if (idle !== restful) {
        restful = idle;
        start.style.visibility = idle ? 'visible' : 'hidden';
        if (hint.current) hint.current.style.opacity = idle ? '1' : '0';
      }
      if (visible) raf = requestAnimationFrame(tick);
      else last = 0;
    };
    // what is needed first downloads first
    landLoaded.then(() => {
      // first use of a video on a canvas is slow: do it on a spare canvas, not at the moment of touchdown
      const spare = document.createElement('canvas');
      spare.width = spare.height = 16;
      spare.getContext('2d')?.drawImage(land, 0, 0, 16, 16);
      touchdown = true;
      if (!modest()) void prepareRobots(); // they download during the flight
      void anat.load(4); // the take-apart pictures arrive during the flight, ready for the first scroll
    }, () => {}); // lost: after hovering, the drone is simply on the pad
    Promise.all([fly.ready, film]).then(async ([, { took }]) => {
      // the landing takes about 0.56 of the flight's download time and has 3.3 s: on slow networks leave a little later
      await Promise.race([landLoaded.catch(() => {}), new Promise((r) => setTimeout(r, Math.max(0, took * 0.6 - FLIGHT * 1000)))]);
      pl.style.opacity = '0.01';
      pl.style.visibility = 'visible';
      await steady();
      pl.style.visibility = 'hidden';
      pl.style.opacity = '';
      if (abort.signal.aborted || stage !== 'wait') return; // skipped by scrolling meanwhile
      flight = 'ready';
    }, () => (flight = 'failed'));
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (e.intersectionRatio >= 0.35 && !seen) {
        seen = true;
        below = window.scrollY;
      }
      if (!seen && window.scrollY < 40) {
        markLanded(); // short screen: the pad is below the edge. The flight waits until it is scrolled into view, the robots do not
      } else if (!visible && stage !== 'scroll') {
        land.pause();
        settle(); // left before the landing, e.g. through the menu: the robots further down must not wait for it
      }
      if (visible && !raf) raf = requestAnimationFrame(tick);
    }, { threshold: [0, 0.35], rootMargin: window.innerWidth < 768 ? '0px 0px -76px' : '0px' });
    io.observe(root);
    const ask = () => {
      wish = true;
      void loadLift();
    };
    const near = () => void loadLift();
    start.addEventListener('click', ask);
    start.addEventListener('pointerenter', near);
    place(0);
    return () => {
      abort.abort();
      skip.abort();
      io.disconnect();
      cancelAnimationFrame(raf);
      fly.dispose();
      land.pause();
      up.pause();
      pics.forEach((p) => p.close());
      start.removeEventListener('click', ask);
      start.removeEventListener('pointerenter', near);
      anat.free();
    };
  }, [still, dir, size]);

  return (
    <div className="film-track relative min-w-0">
      <div className="film-hold">
      <div ref={box} className="drone-film relative mx-auto aspect-[6/5] w-full" role="group" aria-label="Quadcopter on a landing pad and its parts (illustrative 3D model)">
        <img src={still ? `${dir}/anat/${ANAT - 1}.webp` : `${dir}/plates/000.webp`} alt="" className="film-layer" {...{ fetchpriority: 'high' }} />
        {!still && <img ref={shade} src={`${dir}/plates/001.webp`} alt="" className="film-layer opacity-0" />}
        <canvas ref={main} aria-hidden className="film-layer" />
        <svg className="pointer-events-none absolute inset-0 size-full" aria-hidden>
          {LABELS.map((l, i) => (
            <g key={l.part} data-lead={l.part} style={{ opacity: 0 }}>
              {[['#E8EAEC', 2.6], ['#526068', 1]].map(([color, w]) => <line key={w} x1={`${l.right ? l.x - 27 : l.x + (l.part === 'motor' ? 9 : 23)}%`} y1={`${l.y + (l.part === 'motor' ? 8.5 : 2.4)}%`} stroke={color as string} strokeWidth={w} className="hidden md:block" />)}
              <circle className="[r:8.5px] md:[r:3.5px]" fill="#FF6A13" stroke="#E8EAEC" strokeWidth="1.5" />
              <text className="md:hidden" textAnchor="middle" dy="4" fontSize="12" fontWeight="700" fill="#14191C">{i + 1}</text>
            </g>
          ))}
        </svg>
        <ul className="film-parts absolute inset-x-0 top-full mt-14 grid grid-cols-2 gap-x-4 gap-y-3 md:static md:mt-0 md:block">
          {LABELS.map((l, i) => (
            <li key={l.part} data-part={l.part} className={`relative pl-7 md:absolute md:pl-0 ${l.right ? 'md:right-0 md:text-right' : 'md:left-0'}`} style={{ '--y': `${l.y}%`, opacity: 0 } as CSSProperties}>
              <button type="button" onClick={() => setOpen(l.part)} aria-haspopup="dialog" className="part-label text-left md:[text-align:inherit]">
              <span aria-hidden className="absolute left-0 top-0.5 flex size-5 items-center justify-center rounded-full bg-safety text-xs font-bold md:hidden">{i + 1}</span>
              <span className="block text-[0.95rem] font-semibold leading-tight tracking-[-0.02em] md:text-base">{l.name}</span>
              <span className="block text-sm leading-tight text-mute">{l.note}</span>
              </button>
            </li>
          ))}
        </ul>
        {!still && <canvas ref={float} aria-hidden className="pointer-events-none invisible absolute inset-x-0 top-0 z-20 w-full will-change-transform" style={{ height: `${CUT * 100}%`, transformOrigin: '50% 55%' }} />}
        {!still && <button ref={go} type="button" aria-label="Let the drone take off and hover" className="part-hit" style={{ left: '49%', top: '53%', width: '62%', height: '42%' }} />}
        {/* the parts themselves; the labels above do the same for keyboard and screen reader */}
        {LABELS.map((l) => <button key={l.part} type="button" tabIndex={-1} aria-hidden data-hit={l.part} onClick={() => setOpen(l.part)} className="part-hit" style={{ width: `${l.film[2] + 1}%`, height: `${l.film[3] + 1}%` }} />)}
        {!still && <canvas ref={plane} aria-hidden className="pointer-events-none invisible absolute inset-x-0 top-0 z-20 w-full will-change-transform" style={{ height: `${CUT * 100}%`, transformOrigin: `50% ${50 / CUT}%` }} />}
      </div>
      {!still && (
        <div className="relative mx-auto mt-2 max-w-[22rem] pt-6">
          <p ref={hint} className="absolute inset-x-0 -top-1 text-center text-sm text-mute opacity-0 transition-opacity duration-500">Select the drone to fly it, scroll to take it apart</p>
          <p ref={tip} className="absolute inset-x-0 -top-1 text-center text-sm text-mute opacity-0 transition-opacity duration-500">Select a part to see it up close</p>
          <div ref={rail} aria-hidden className="anat-rail flex items-center gap-3 text-xs text-mute">
            <span>Assembled</span>
            <span className="relative h-[3px] flex-1 overflow-hidden rounded-full bg-line">
              <span className="absolute inset-0 origin-left bg-signal" style={{ transform: 'scaleX(var(--p, 0))' }} />
              {LABELS.map((l) => <i key={l.part} className="absolute top-0 h-full w-px bg-ground" style={{ left: `${(l.at / (ANAT - 1)) * 100}%` }} />)}
            </span>
            <span ref={count} className="w-14 text-right tabular-nums">0/{LABELS.length} parts</span>
          </div>
        </div>
      )}
      </div>
      {open && <PartDetails id={open} from={whereIs} onPick={setOpen} onClose={() => setOpen(null)} />}
    </div>
  );
};
export default DroneFilm;
