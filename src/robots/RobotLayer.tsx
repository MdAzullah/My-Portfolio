import { useEffect, useRef, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import * as THREE from 'three';
import { buildAntenna, buildArm, buildBlock, buildDog, buildDrone, buildPackage, buildPlane, buildRover, makeBeam, makeRing, makeShadow } from './models';
import { modestDevice, robotStore } from './store';
import { PFD } from '../components/Pfd';
import { snoise } from '../lib/noise';

// ---------- Drone tuning (PD controller, screen pixels) ----------
const KP = 9; // spring gain (1/s²): higher = snappier
const KD = 4.4; // damping (1/s): zeta = KD / (2·√KP) ≈ 0.73 → small overshoot, then settles
const MAX_SPEED = 1500; // px/s
const MAX_TILT = (25 * Math.PI) / 180; // rad
const TILT_PER_ACCEL = 1 / 9000; // rad per px/s² of acceleration
const HOVER_OFFSET = { x: 56, y: -80 }; // px from the pointer: beside and above
const IDLE_LAND_MS = 8000;
const DRONE_SCALE = 54;
const SPOOL_UP_S = 0.35; // props spin up before lift-off
const LANDING_SPEED = 220; // px/s cap on final approach
const LANDING_ZONE = 140; // px from the pad where final approach starts
const BIG_TARGET = { w: 420, h: 140 }; // larger than this (cards): keep following the cursor, aim the light at it
const OFFSCREEN_MARGIN = 160; // px: the drone never strays further than this outside the viewport

// ---------- Section robots ----------
const ARM_L1 = 250;
const ARM_L2 = 250;
const SURVEY_DURATION_S = 2.6; // whole lawnmower pattern; constant ground speed derived from path length
const SURVEY_MARGIN = 170; // px the plane flies past each strip before turning
const ARM_VIEW_YAW = 0.3; // must match buildArm view rotation.y (foreshortening compensation)

const INTERACTIVE = 'a, button, [data-scan]';
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt));
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
type Box = { left: number; top: number; right: number; bottom: number; width: number; height: number };
const onScreen = (r: Box, H: number, top = 0) => r.width > 0 && r.bottom > top && r.top < H;
const setLayer = (o: THREE.Object3D, l: number) => o.traverse((c) => c.layers.set(l));
const opacityOf = (m: THREE.Mesh) => m.material as THREE.MeshBasicMaterial;

type Pt = { x: number; y: number };
type ArmStep = { to: Pt; d: number; then?: 'grip' | 'release'; arc?: boolean };

const Pad = ({ size }: { size: number }) => (
  <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden>
    <rect x="2" y="2" width="60" height="60" fill="#1D2226" stroke="#2E363B" strokeWidth="2" />
    <circle cx="32" cy="32" r="21" fill="none" stroke="#FF6A13" strokeWidth="3" />
    <path d="M25 21v22M39 21v22M25 32h14" stroke="#E9ECEA" strokeWidth="4" />
  </svg>
);

export default function RobotLayer() {
  const parked = useSyncExternalStore(robotStore.subscribe, () => robotStore.get().parked);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const spotRef = useRef<HTMLDivElement>(null);
  const cornerRef = useRef<HTMLDivElement>(null);
  const lockRef = useRef<HTMLDivElement>(null);
  const tetherRef = useRef<SVGLineElement>(null);
  const markRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const spot = spotRef.current!;
    const cornerPad = cornerRef.current!;
    const lock = lockRef.current!;
    const lockTag = lock.querySelector('span')!;
    const lockRing = lock.firstElementChild as HTMLElement;
    const mark = markRef.current!;
    const tether = tetherRef.current!;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: !modestDevice(), alpha: true, powerPreference: 'low-power' });
    } catch {
      return; // no WebGL: the page already works without robots
    }
    let dpr = Math.min(window.devicePixelRatio, modestDevice() ? 1.5 : 2);
    renderer.setPixelRatio(dpr);
    renderer.setClearColor(0x000000, 0);
    renderer.autoClear = false;
    robotStore.setAvailable(true);

    let W = window.innerWidth;
    let H = window.innerHeight;
    const header = document.querySelector('header');
    let headerH = header?.offsetHeight ?? 0;
    const camera = new THREE.OrthographicCamera(0, W, 0, -H, -2000, 2000);
    const scene = new THREE.Scene();
    const hemi = new THREE.HemisphereLight(0xffffff, 0x1a1f23, 1.7);
    const sun = new THREE.DirectionalLight(0xffffff, 2.2);
    sun.position.set(-400, 800, 900);
    const rim = new THREE.DirectionalLight(0xffc9a3, 0.7); // warm back light for silhouettes
    rim.position.set(600, 200, -500);
    for (const l of [hemi, sun, rim]) l.layers.enableAll();
    scene.add(hemi, sun, rim);

    const resize = () => {
      W = window.innerWidth;
      H = window.innerHeight;
      headerH = header?.offsetHeight ?? 0;
      renderer.setSize(W, H, false);
      camera.right = W;
      camera.bottom = -H;
      camera.updateProjectionMatrix();
      rectCache?.clear();
      dirty = true;
    };

    // ---------- layout reads: cached document positions, refreshed at most every 400 ms ----------
    // Reading getBoundingClientRect every frame forces a page layout each frame; positions only move on scroll,
    // which is applied from window.scrollY without touching layout.
    const RECT_TTL = 400;
    const rectCache = new Map<Element, { x: number; y: number; w: number; h: number; at: number; fixed: boolean }>();
    const rectOf = (el: Element): Box => {
      const now = performance.now();
      let c = rectCache.get(el);
      if (!c || now - c.at > RECT_TTL) {
        const r = el.getBoundingClientRect();
        const fixed = el === cornerPad;
        c = { x: r.left + (fixed ? 0 : window.scrollX), y: r.top + (fixed ? 0 : window.scrollY), w: r.width, h: r.height, at: now, fixed };
        rectCache.set(el, c);
      }
      const left = c.x - (c.fixed ? 0 : window.scrollX);
      const top = c.y - (c.fixed ? 0 : window.scrollY);
      return { left, top, right: left + c.w, bottom: top + c.h, width: c.w, height: c.h };
    };
    const query = (sel: string) => document.querySelector(sel);

    // ---------- effects: expanding rings (dust, pulses, transmissions) ----------
    type Fx = { m: THREE.Mesh; t: number; dur: number; from: number; to: number; op: number };
    const fx: Fx[] = [];
    const ringPool: THREE.Mesh[] = [];
    const spawnRing = (x: number, y: number, o: { color: number; from: number; to: number; dur: number; op: number; layer: number; squash?: number }) => {
      let m = ringPool.find((r) => !r.visible && opacityOf(r).color.getHex() === o.color);
      if (!m) {
        m = makeRing(o.color);
        ringPool.push(m);
        scene.add(m);
      }
      setLayer(m, o.layer);
      m.visible = true;
      m.position.set(x, -y, 350);
      m.userData.squash = o.squash ?? 1;
      fx.push({ m, t: 0, dur: o.dur, from: o.from, to: o.to, op: o.op });
    };
    const updateFx = (dt: number) => {
      for (let i = fx.length - 1; i >= 0; i--) {
        const f = fx[i];
        f.t += dt;
        const k = clamp(f.t / f.dur, 0, 1);
        opacityOf(f.m).opacity = f.op * (1 - k) * (1 - k);
        const s = f.from + (f.to - f.from) * (1 - (1 - k) ** 3);
        f.m.scale.set(s, s * (f.m.userData.squash as number), 1);
        if (k >= 1) {
          f.m.visible = false;
          fx.splice(i, 1);
        }
      }
      return fx.length > 0;
    };

    // ---------- input ----------
    const coarse = window.matchMedia('(pointer: coarse)').matches;
    const pointer = { x: 0, y: 0, has: false, last: 0, moved: 0, el: null as Element | null };
    let tap: (Pt & { until: number }) | null = null;
    let lastScrollY = window.scrollY;
    let scrollVel = 0;
    let dirty = true;
    const pick = (x: number, y: number) => document.elementFromPoint(x, y)?.closest(INTERACTIVE) ?? null;
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.has = true;
      pointer.last = pointer.moved = performance.now();
      pointer.el = (e.target as Element | null)?.closest?.(INTERACTIVE) ?? null;
      dirty = true;
    };
    // click anywhere: mark the spot as a waypoint (visual acknowledgement only)
    let dogClick: { x: number; y: number; t: number } | null = null;
    const onMouseDown = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || robotStore.get().parked) return;
      dogClick = { x: e.clientX, y: e.clientY, t: performance.now() };
      mark.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0)`;
      mark.classList.remove('go');
      void mark.offsetWidth; // restart the CSS animation
      mark.classList.add('go');
    };
    const onDown = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') return;
      tap = { x: e.clientX, y: e.clientY, until: performance.now() + 2500 };
    };
    const onFocus = (e: FocusEvent) => {
      const el = (e.target as Element | null)?.closest?.(INTERACTIVE);
      if (!el || !(e.target as Element).matches(':focus-visible')) return;
      const r = el.getBoundingClientRect();
      pointer.x = r.left + r.width / 2;
      pointer.y = r.top + r.height / 2;
      pointer.has = true;
      pointer.last = performance.now();
      pointer.el = el;
      dirty = true;
    };
    const onScroll = () => {
      scrollVel = window.scrollY - lastScrollY;
      lastScrollY = window.scrollY;
      if (pointer.has && !coarse) {
        pointer.el = pick(pointer.x, pointer.y);
        pointer.last = performance.now(); // reading with the wheel is activity: don't land
      }
      dirty = true;
    };

    // ---------- drone ----------
    const drone = buildDrone();
    drone.root.scale.setScalar(coarse ? DRONE_SCALE * 0.5 : DRONE_SCALE);
    const parcel = buildPackage();
    parcel.position.set(0, -0.5, 0.05);
    parcel.visible = false;
    drone.body.add(parcel);
    const scanBeam = makeBeam();
    const droneShadow = makeShadow(0.5);
    scene.add(droneShadow, drone.root, scanBeam);
    for (const o of [drone.root, scanBeam, droneShadow]) setLayer(o, 1);
    const heroPad = () => document.querySelector('#drone-pad svg');
    const padPoint = (el: Element): Pt => {
      const r = rectOf(el);
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 - 12 };
    };
    const startOn = heroPad() && heroPad()!.getBoundingClientRect().width > 0 ? heroPad()! : cornerPad;
    const D = {
      ...padPoint(startOn),
      vx: 0, vy: 0, ax: 0, ay: 0, roll: 0, pitch: 0, yaw: 0, rpm: 0, hdg: 0, spool: 0, sh: 0, wind: 0, loiter: 0,
      landed: true as boolean,
      on: startOn as Element | null,
    };
    // package run after a message is really sent: pickup at the button → fly off-screen → come back
    let mission: { phase: 'pickup' | 'carry' | 'away'; t: number; el: Element } | null = null;
    const onSent = (e: Event) => {
      const el = (e as CustomEvent<{ el: Element }>).detail?.el;
      if (el && !robotStore.get().parked) mission = { phase: 'pickup', t: 0, el };
    };
    const tel = { alt: document.getElementById('tel-alt'), spd: document.getElementById('tel-spd'), hdg: document.getElementById('tel-hdg') };
    let telT = 0;
    const gw = new THREE.Vector3();
    // hero flight display (src/components/Pfd.tsx)
    const pfd = {
      hz: document.getElementById('pfd-horizon'),
      roll: document.getElementById('pfd-roll'),
      tape: document.getElementById('pfd-tape'),
      spd: document.getElementById('pfd-spd'),
      alt: document.getElementById('pfd-alt'),
      mode: document.getElementById('pfd-mode'),
    };
    let pfdMode = '';
    let pfdAtt = '';
    // target lock: brackets on what the drone is following, dashed line from its camera
    const L = { x: 0, y: 0, w: 36, h: 36, k: 0, o: 0, placed: false, locked: false, dash: 0, range: 0 };

    const updateDrone = (dt: number, now: number) => {
      const parked = robotStore.get().parked;
      const hp = heroPad();
      const hr = hp ? rectOf(hp) : undefined;
      const heroVisible = !!hr && onScreen(hr, H, headerH);
      let target: Pt | null = null;
      let landOn: Element | null = null;
      let scanEl: Element | null = null;
      let speedCap = MAX_SPEED;

      if (mission && !parked) {
        mission.t += dt;
        if (mission.phase === 'pickup') {
          const r = rectOf(mission.el);
          target = { x: r.left + r.width / 2, y: r.top - 30 };
          if ((Math.hypot(target.x - D.x, target.y - D.y) < 12 && mission.t > 0.4) || mission.t > 2) {
            mission = { ...mission, phase: 'carry', t: 0 };
            parcel.visible = true;
          }
        } else if (mission.phase === 'carry') {
          target = { x: W + 220, y: -220 };
          speedCap = 900;
          if (mission.t > 1.4) mission = { ...mission, phase: 'away', t: 0 };
        } else {
          target = { x: W + 220, y: -220 };
          parcel.visible = false;
          if (mission.t > 1.2) mission = null; // returns to normal flight from off-screen
        }
      } else if (parked) {
        mission = null;
        parcel.visible = false;
        landOn = cornerPad;
      } else if (coarse) {
        target = tap && now < tap.until
          ? { x: tap.x + 30, y: tap.y - 70 }
          : { x: 22, y: H * 0.42 + clamp(scrollVel * 2, -70, 70) }; // phones: ride the flight path in the left margin
      } else if (!pointer.has) landOn = heroVisible ? hp! : cornerPad;
      else if (now - pointer.last > IDLE_LAND_MS) landOn = cornerPad;
      else if (pointer.el?.isConnected) {
        scanEl = pointer.el;
        const r = rectOf(pointer.el);
        if (r.width > BIG_TARGET.w || r.height > BIG_TARGET.h) {
          target = { x: pointer.x + HOVER_OFFSET.x, y: pointer.y + HOVER_OFFSET.y }; // cards: keep following
        } else {
          const y = r.top - 46 >= headerH * 0.5 ? r.top - 46 : r.bottom + 50 <= H - 20 ? r.bottom + 50 : pointer.y - 80;
          target = { x: clamp(r.left + r.width / 2, 40, W - 40), y };
        }
      } else target = { x: pointer.x + HOVER_OFFSET.x, y: pointer.y + HOVER_OFFSET.y };

      // loiter: once the mouse rests, the drone holds station loosely, wandering a little like a real hover
      const resting = !coarse && !mission && !landOn && pointer.has && now - pointer.moved > 900;
      D.loiter = damp(D.loiter, resting ? 1 : 0, resting ? 0.8 : 4, dt);
      if (target && D.loiter > 0.01) {
        target = { x: target.x + snoise(now * 0.00035, 15) * 28 * D.loiter, y: target.y + snoise(now * 0.0004, 16) * 16 * D.loiter };
      }

      if (landOn) {
        if (D.landed && D.on === landOn) {
          Object.assign(D, padPoint(landOn), { vx: 0, vy: 0, ax: 0, ay: 0 });
        } else {
          target = padPoint(landOn);
          if (Math.hypot(target.x - D.x, target.y - D.y) < LANDING_ZONE) speedCap = LANDING_SPEED;
        }
      }
      if (D.landed && target && !(landOn && D.on === landOn)) {
        // take off: spin the props up first, kick up dust
        D.landed = false;
        D.spool = SPOOL_UP_S;
        spawnRing(D.x, D.y + 14, { color: 0xc9cfd2, from: 18, to: 80, dur: 0.7, op: 0.35, layer: 1, squash: 0.3 });
      }

      if (!D.landed) {
        D.x = clamp(D.x, -OFFSCREEN_MARGIN, W + OFFSCREEN_MARGIN);
        D.y = clamp(D.y, -OFFSCREEN_MARGIN, H + OFFSCREEN_MARGIN);
      }
      if (!D.landed && target && D.spool <= 0) {
        const steps = 4;
        const h = dt / steps;
        // gusty wind: slow drift plus short gusts; calms on final approach so landings stay precise
        D.wind = damp(D.wind, landOn || mission ? 0 : 1, 2, dt);
        const wx = (snoise(now * 0.00022, 11) * 150 + snoise(now * 0.0011, 12) * 80) * D.wind;
        const wy = (snoise(now * 0.0003, 13) * 60 + snoise(now * 0.0013, 14) * 45) * D.wind;
        for (let i = 0; i < steps; i++) {
          D.ax = KP * (target.x - D.x) - KD * D.vx;
          D.ay = KP * (target.y - D.y) - KD * D.vy;
          D.vx += (D.ax + wx) * h;
          D.vy += (D.ay + wy) * h;
          const sp = Math.hypot(D.vx, D.vy);
          if (sp > speedCap) {
            D.vx *= speedCap / sp;
            D.vy *= speedCap / sp;
          }
          D.x += D.vx * h;
          D.y += D.vy * h;
        }
        if (landOn && Math.hypot(target.x - D.x, target.y - D.y) < 5 && Math.hypot(D.vx, D.vy) < 60) {
          Object.assign(D, target, { landed: true, on: landOn, vx: 0, vy: 0 });
          spawnRing(D.x, D.y + 14, { color: 0xc9cfd2, from: 18, to: 70, dur: 0.6, op: 0.3, layer: 1, squash: 0.3 });
        }
      }
      if (D.spool > 0) {
        D.spool -= dt;
        D.ax = D.ay = 0;
      }

      const speed = Math.hypot(D.vx, D.vy);
      const accel = Math.hypot(D.ax, D.ay);
      const flying = !D.landed && D.spool <= 0;
      D.roll = damp(D.roll, flying ? clamp(D.ax * TILT_PER_ACCEL, -MAX_TILT, MAX_TILT) : 0, 12, dt);
      D.pitch = damp(D.pitch, flying ? clamp(D.ay * TILT_PER_ACCEL * 0.6, -MAX_TILT / 2, MAX_TILT / 2) : 0, 12, dt);
      D.yaw = damp(D.yaw, flying ? clamp(D.vx / MAX_SPEED, -1, 1) * 0.4 + snoise(now * 0.0003, 17) * 0.35 * D.loiter : 0, 3, dt); // turns gently into the direction of travel
      const climb = Math.max(0, -D.vy);
      D.rpm = damp(D.rpm, D.landed ? 0 : 32 + Math.min(45, accel * 0.006) + climb * 0.02, D.landed ? 2.5 : D.spool > 0 ? 9 : 6, dt);
      if (speed > 8) D.hdg = ((Math.atan2(D.vx, -D.vy) * 180) / Math.PI + 360) % 360;

      // hover drift: two incommensurate sines read as air, not a metronome
      const drift = flying ? 1 : 0;
      const bx = drift * snoise(now * 0.0016, 18) * 2;
      const by = drift * (snoise(now * 0.0019, 19) * 3 + snoise(now * 0.006, 20) * 0.8);
      const lift = D.spool > 0 ? (1 - D.spool / SPOOL_UP_S) * -4 : 0;
      drone.root.position.set(D.x + bx, -(D.y + by + lift), 300);
      drone.body.rotation.set(D.pitch, D.yaw, -D.roll);
      for (const p of drone.props) {
        p.g.rotation.y += p.dir * D.rpm * dt;
        opacityOf(p.disc).opacity = clamp((D.rpm - 12) / 45, 0, 1) * 0.32;
      }
      drone.strobe.visible = !D.landed && now % 1300 < 70;
      // shadow on the page: under the skids when landed, offset and softer in flight
      D.sh = damp(D.sh, flying ? 1 : 0, 4, dt);
      droneShadow.position.set(D.x + D.sh * 22, -(D.y + 16 + D.sh * 46), 10);
      droneShadow.scale.set(64 + D.sh * 14, 14 + D.sh * 6, 1);
      opacityOf(droneShadow).opacity = 0.55 - D.sh * 0.3;

      drone.root.updateMatrixWorld(true);
      drone.gimbal.getWorldPosition(gw);

      // target lock (desktop): snaps around small controls, a reticle at the cursor otherwise
      const smallEl = scanEl && rectOf(scanEl).width <= BIG_TARGET.w && rectOf(scanEl).height <= BIG_TARGET.h;
      const showLock = flying && !coarse && !parked && !mission && pointer.has && !!target;
      if (showLock) {
        const r = smallEl ? rectOf(scanEl!) : null;
        const box = r ? { x: r.left - 6, y: r.top - 6, w: r.width + 12, h: r.height + 12 } : { x: pointer.x - 18, y: pointer.y - 18, w: 36, h: 36 };
        if (!L.placed) Object.assign(L, box, { placed: true });
        L.x = damp(L.x, box.x, 22, dt);
        L.y = damp(L.y, box.y, 22, dt);
        L.w = damp(L.w, box.w, 22, dt);
        L.h = damp(L.h, box.h, 22, dt);
        L.k = damp(L.k, Math.hypot(target!.x - D.x, target!.y - D.y) < 30 ? 1 : 0, 7, dt);
      } else L.k = damp(L.k, 0, 7, dt);
      L.o = damp(L.o, showLock ? 1 : 0, showLock ? 8 : 12, dt);
      if (L.o < 0.01) L.placed = false;
      const pad = (1 - L.k) * 12; // brackets close in as the drone settles on station
      const spin = smallEl ? 0 : (1 - L.k) * 90; // free reticle turns into alignment while acquiring
      lock.style.transform = `translate3d(${L.x - pad}px, ${L.y - pad}px, 0)`;
      lockRing.style.transform = spin > 0.1 ? `rotate(${spin}deg)` : '';
      lock.classList.toggle('on-el', !!smallEl);
      if (!L.locked && L.k > 0.85) {
        L.locked = true;
        lock.classList.remove('locked');
        void lock.offsetWidth;
        lock.classList.add('locked');
      } else if (L.locked && L.k < 0.5) {
        L.locked = false;
        lock.classList.remove('locked');
      }
      L.range = Math.hypot(L.x + L.w / 2 - gw.x, L.y + L.h / 2 + gw.y);
      lock.style.width = `${L.w + pad * 2}px`;
      lock.style.height = `${L.h + pad * 2}px`;
      lock.style.opacity = `${L.o * (0.55 + L.k * 0.45)}`;
      const tOp = L.o * (scanEl ? 0 : 0.55);
      tether.style.opacity = `${tOp}`;
      if (tOp > 0.01) {
        L.dash = (L.dash - dt * 40) % 64; // data flowing down the link
        tether.style.strokeDashoffset = `${L.dash}`;
        tether.setAttribute('x1', `${gw.x}`);
        tether.setAttribute('y1', `${-gw.y}`);
        tether.setAttribute('x2', `${L.x + L.w / 2}`);
        tether.setAttribute('y2', `${L.y + L.h / 2}`);
      }

      // hero flight display: driven by the real attitude, only while it is on screen
      if (heroVisible && pfd.hz) {
        const rollDeg = (D.roll * 180) / Math.PI;
        const pitchDeg = (D.pitch * 180) / Math.PI;
        const att = `${rollDeg.toFixed(1)} ${pitchDeg.toFixed(1)} ${Math.round(D.hdg * 4)}`;
        if (att !== pfdAtt) {
          pfdAtt = att;
          const rot = `rotate(${-rollDeg} ${PFD.CX} ${PFD.CY})`;
          pfd.hz.setAttribute('transform', `${rot} translate(0 ${-pitchDeg * PFD.PX_PER_DEG})`);
          pfd.roll?.setAttribute('transform', rot);
          pfd.tape?.setAttribute('transform', `translate(${-D.hdg * PFD.TAPE_PX_PER_DEG} 0)`);
        }
        const mode = mission ? 'DELIVERY' : D.landed ? (parked ? 'PARKED' : 'LANDED') : D.spool > 0 ? 'TAKEOFF' : landOn ? 'LAND' : 'FOLLOW';
        if (mode !== pfdMode && pfd.mode) pfd.mode.textContent = pfdMode = mode;
      }

      // camera scan light on the hovered item
      const beamMat = opacityOf(scanBeam);
      if (scanEl && flying) {
        let r = rectOf(scanEl);
        if (r.width > BIG_TARGET.w || r.height > BIG_TARGET.h) {
          const w = 240;
          const h = 170;
          const left = clamp(pointer.x - w / 2, r.left, r.right - w);
          const top = clamp(pointer.y - h / 2, r.top, r.bottom - h);
          r = { left, top, right: left + w, bottom: top + h, width: w, height: h };
        }
        const tx = r.left + r.width / 2 - gw.x;
        const ty = -(r.top + r.height / 2) - gw.y;
        const rad = Math.min(r.width, 260) * 0.42;
        scanBeam.visible = true;
        scanBeam.position.copy(gw);
        scanBeam.rotation.z = Math.atan2(tx, -ty);
        scanBeam.scale.set(rad, Math.hypot(tx, ty), rad);
        beamMat.opacity = damp(beamMat.opacity, 0.12, 10, dt);
        Object.assign(spot.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, opacity: '1' });
      } else {
        beamMat.opacity = damp(beamMat.opacity, 0, 10, dt);
        scanBeam.visible = beamMat.opacity > 0.005;
        spot.style.opacity = '0';
      }

      telT -= dt;
      if (telT <= 0) {
        telT = 0.12;
        if (tel.alt) tel.alt.textContent = `${Math.round(Math.max(0, H - D.y))}`.padStart(4, ' ');
        if (tel.spd) tel.spd.textContent = `${Math.round(speed)}`.padStart(4, ' ');
        if (tel.hdg) tel.hdg.textContent = `${Math.round(D.hdg)}`.padStart(3, '0');
        if (L.o > 0.05) lockTag.textContent = `${L.locked ? 'LOCK' : 'ACQ'} ${Math.round(L.range)}`;
        if (heroVisible) {
          if (pfd.spd) pfd.spd.textContent = `${Math.round(speed)}`;
          if (pfd.alt) pfd.alt.textContent = `${Math.round(Math.max(0, H - D.y))}`;
        }
      }
      return !D.landed || D.rpm > 0.5 || beamMat.opacity > 0.005 || !!mission;
    };

    // ---------- About: robot dog ----------
    const dog = buildDog();
    dog.root.scale.setScalar(76);
    const dogShadow = makeShadow(0.6);
    scene.add(dogShadow, dog.root);
    type DogMode = 'sit' | 'stand' | 'walk' | 'scan' | 'bow';
    const G = {
      phase: 'wait' as 'wait' | 'live',
      mode: 'walk' as DogMode,
      modeT: 0,
      modeDur: 0,
      x: 280, // offset from the bay centre; enters from the right
      tx: 0,
      v: 0,
      face: 0, // 0 = facing left (toward the fact sheet), 1 = facing right
      turn: 0,
      sit: 0,
      bow: 0,
      walk: 0,
      yaw: 0.9,
      pitch: 0,
      blinkAt: 0,
      shuffle: { leg: -1, t: 0 },
      nextShuffle: 2,
      seed: Math.random() * 1000,
    };
    const DOG_TURN = Math.PI - 1.1; // root yaw that mirrors the three-quarter view to face right
    const pickMode = (r: number) => {
      // weighted choice of what to do next, each with its own duration
      const roll = Math.random();
      if (roll < 0.34) return { mode: 'sit' as const, dur: 4 + Math.random() * 5 };
      if (roll < 0.52) return { mode: 'stand' as const, dur: 2.5 + Math.random() * 3 };
      if (roll < 0.8) {
        let tx = -30 + Math.random() * 300;
        if (Math.abs(tx - G.x) < 70) tx = G.x > 120 ? G.x - 120 : G.x + 120;
        G.tx = clamp(tx, -30, r);
        return { mode: 'walk' as const, dur: 12 };
      }
      return { mode: 'scan' as const, dur: 2.6 + Math.random() * 1.5 };
    };
    const updateDog = (dt: number, now: number) => {
      const bay = query('[data-bay="dog"]');
      const r = bay ? rectOf(bay) : undefined;
      dog.root.visible = dogShadow.visible = !!r && onScreen(r, H);
      if (!r || !dog.root.visible) return false;
      const parked = robotStore.get().parked;
      if (G.phase === 'wait' && r.top < H * 0.85) {
        G.phase = 'live';
        if (parked) Object.assign(G, { x: 0, mode: 'sit', sit: 1 });
        else Object.assign(G, { mode: 'walk', tx: 0, modeDur: 12 });
      }
      if (G.phase === 'wait') {
        dog.root.visible = dogShadow.visible = false;
        return false;
      }
      const baseX = r.left + r.width / 2;
      const y = r.bottom - 4;
      const range = Math.max(60, W - baseX - 140); // walkable distance to the right of the bay
      const dogX = baseX + G.x;

      // reacts to the visitor: a click on it → play bow; the cursor close by → it stands and watches
      const near = pointer.has && !parked && Math.hypot(pointer.x - dogX, pointer.y - (y - 50)) < 190;
      if (dogClick && now - dogClick.t < 100 && Math.abs(dogClick.x - dogX) < 80 && dogClick.y > y - 120 && dogClick.y < y + 10 && G.mode !== 'walk') {
        dogClick = null;
        Object.assign(G, { mode: 'bow', modeT: 0, modeDur: 1.4 });
      }

      if (parked) G.mode = 'sit';
      else {
        G.modeT += dt;
        if (G.mode === 'walk' && Math.abs(G.tx - G.x) < 2 && Math.abs(G.v) < 8) {
          G.mode = 'sit';
          G.modeT = 0;
          G.modeDur = 3 + Math.random() * 4;
        } else if (G.mode !== 'walk' && G.modeT > G.modeDur) {
          const m = pickMode(range);
          Object.assign(G, { mode: m.mode, modeDur: m.dur, modeT: 0 });
        }
        if (near && (G.mode === 'sit' || G.mode === 'scan')) Object.assign(G, { mode: 'stand', modeT: 0, modeDur: 2.5 });
      }

      // locomotion: accelerate toward the goal; gait phase advances with distance so feet don't slide
      const walking = G.mode === 'walk';
      const want = walking ? clamp((G.tx - G.x) * 2.2, -130, 130) : 0;
      G.v = damp(G.v, want, 3, dt);
      if (walking && Math.abs(G.tx - G.x) > 4) G.face = G.tx > G.x ? 1 : 0;
      else if (near && G.mode !== 'bow') G.face = pointer.x < dogX - 30 ? 0 : pointer.x > dogX + 30 ? 1 : G.face; // turn toward the visitor
      const turnBefore = G.turn;
      G.turn = damp(G.turn, G.face, 5, dt);
      const turning = Math.abs(G.turn - turnBefore) / dt > 0.15;
      const canMove = Math.abs(G.turn - G.face) < 0.15; // finish turning before walking off
      if (canMove) G.x += G.v * dt;
      const speed = Math.abs(G.v);
      G.walk += speed * dt * 0.075 + (turning ? dt * 7 : 0);
      const gait = clamp(speed / 90, 0, 1) || (turning ? 0.5 : 0);

      G.sit = parked ? 1 : damp(G.sit, G.mode === 'sit' ? 1 : 0, 4, dt);
      G.bow = damp(G.bow, G.mode === 'bow' && G.modeT < 1.0 ? 1 : 0, 7, dt);

      // occasional paw shuffle while standing still
      if (!parked && gait < 0.05 && G.sit < 0.2 && G.bow < 0.1) {
        G.nextShuffle -= dt;
        if (G.nextShuffle <= 0 && G.shuffle.leg < 0) {
          G.shuffle = { leg: Math.floor(Math.random() * 4), t: 0 };
          G.nextShuffle = 1.5 + Math.random() * 4;
        }
      }
      if (G.shuffle.leg >= 0) {
        G.shuffle.t += dt;
        if (G.shuffle.t > 0.45) G.shuffle.leg = -1;
      }

      dog.legs.forEach((leg, i) => {
        const ph = G.walk + (leg.front ? 0 : Math.PI) + (leg.side > 0 ? 0 : Math.PI); // trot: diagonal pairs together
        let swing = Math.sin(ph) * 0.45 * gait;
        let lift = Math.max(0, -Math.sin(ph)) * 0.75 * gait;
        if (G.shuffle.leg === i) {
          const k = Math.sin((G.shuffle.t / 0.45) * Math.PI);
          swing += k * 0.18;
          lift += k * 0.5;
        }
        const bowHip = leg.front ? G.bow * 0.75 : -G.bow * 0.15;
        const bowKnee = leg.front ? G.bow * 1.1 : 0;
        leg.hip.rotation.z = swing + (leg.front ? -G.sit * 0.38 : G.sit * 1.15) + bowHip;
        leg.knee.rotation.z = (leg.front ? lift : -lift) + (leg.front ? 0 : -G.sit * 2.2) + bowKnee;
      });
      const breathe = parked ? 0 : snoise(now * 0.0006, G.seed) * 0.006 + Math.sin(now * 0.0025) * 0.006;
      dog.torso.position.y = 0.07 + Math.abs(Math.sin(G.walk)) * 0.035 * gait + breathe;
      dog.torso.rotation.x = Math.sin(G.walk) * 0.03 * gait;
      dog.body.rotation.z = G.sit * 0.38 - G.bow * 0.28;
      dog.body.position.y = 0.55 - G.sit * 0.2 - G.bow * 0.06;
      dog.head.position.y = 0.44 + Math.sin(G.walk * 2) * 0.02 * gait;

      // blinks at random intervals, sometimes twice
      if (now > G.blinkAt + 160) G.blinkAt = now + 1800 + Math.random() * 4200 * (Math.random() < 0.15 ? 0.05 : 1);
      const blink = !parked && Math.abs(now - G.blinkAt) < 75;
      dog.eyes.forEach((e) => (e.scale.y = blink ? 0.15 : 1));
      dog.eyeMat.color.setHex(G.mode === 'scan' ? 0xffd2ad : 0xffb27a);

      dog.root.rotation.y = G.turn * DOG_TURN;
      dog.root.position.set(dogX, -y, 100);
      dogShadow.position.set(dogX - 6, -(y + 2), 5);
      dogShadow.scale.set(150 - Math.abs(Math.sin(G.turn * Math.PI)) * 40, 22, 1);

      // head: watches the cursor when facing it, sweeps like a sensor while scanning, glances around otherwise
      const dir = G.turn > 0.5 ? -1 : 1; // the right-facing pose is (nearly) a mirror of the left-facing one
      const hx = dogX - 40 * dir;
      const hy = y - 60;
      const look = pointer.has && !parked && (G.turn < 0.2 || G.turn > 0.8) && G.mode !== 'walk' && (near || G.mode === 'sit' || G.mode === 'stand');
      let yaw = 0.9 + snoise(now * 0.0004, G.seed + 3) * 0.35;
      let pitch = snoise(now * 0.0005, G.seed + 4) * 0.12;
      if (G.mode === 'scan') {
        yaw = 0.9 + Math.sin(G.modeT * 2.4) * 0.65;
        pitch = 0.1;
      } else if (look) {
        yaw = clamp((dir * (pointer.x - hx)) / 220 + 0.4, -0.5, 1.5);
        pitch = clamp(-(pointer.y - hy) / 400, -0.4, 0.45);
      } else if (G.mode === 'bow') {
        yaw = 0.7;
        pitch = 0.3;
      } else if (walking) yaw = 0.9;
      if (parked) {
        yaw = 0.9;
        pitch = 0;
      }
      G.yaw = damp(G.yaw, yaw, G.mode === 'scan' ? 4 : 6, dt);
      G.pitch = damp(G.pitch, pitch, 6, dt);
      dog.head.rotation.y = G.yaw;
      dog.head.rotation.z = G.pitch;
      return !parked;
    };

    // ---------- Skills: 6-axis arm ----------
    const arm = buildArm(ARM_L1, ARM_L2);
    const block = buildBlock();
    const armShadow = makeShadow(0.6);
    block.visible = false;
    scene.add(armShadow, arm.root, block);
    // grip positions are relative to the arm base (bay bottom-centre), screen axes
    const idle: Pt = { x: -20, y: -arm.shoulderY - 420 }; // stands upright in its bay, elbow toward the plate
    const A = { grip: { ...idle }, steps: [] as ArmStep[], i: 0, t: 0, from: { ...idle }, holding: false, dropT: 0, plate: null as HTMLElement | null, drop: { x: 0, y: 0 } };
    const onPick = (e: Event) => {
      const btn = (e as CustomEvent<{ el: Element }>).detail?.el;
      const bay = document.querySelector('[data-bay="arm"]');
      const plate = document.getElementById('work-plate');
      const br = bay?.getBoundingClientRect();
      if (!btn || !plate || !br || !onScreen(br, H) || robotStore.get().parked) return;
      const base = { x: br.left + br.width / 2, y: br.bottom };
      const b = btn.getBoundingClientRect();
      const p = plate.getBoundingClientRect();
      const rel = (x: number, y: number): Pt => ({ x: x - base.x, y: y - base.y });
      const bx = b.left + b.width / 2;
      const by = b.top + b.height / 2;
      const px = p.left + p.width / 2;
      const py = p.top + 80;
      A.holding = false;
      block.visible = false;
      A.plate?.removeAttribute('data-receiving');
      A.plate = plate;
      plate.setAttribute('data-receiving', '');
      A.drop = rel(px, py);
      A.steps = [
        { to: rel(bx, by - 80), d: 0.42 },
        { to: rel(bx, by - 22), d: 0.16, then: 'grip' },
        { to: rel(bx, by - 100), d: 0.2 },
        { to: rel(px, py - 100), d: 0.6, arc: true },
        { to: rel(px, py - 22), d: 0.18, then: 'release' },
        { to: rel(px, py - 90), d: 0.15 },
        { to: idle, d: 0.5 },
      ];
      A.i = 0;
      A.t = 0;
      A.from = { ...A.grip };
      dirty = true;
    };
    const updateArm = (dt: number) => {
      const bay = query('[data-bay="arm"]');
      const r = bay ? rectOf(bay) : undefined;
      arm.root.visible = armShadow.visible = !!r && onScreen(r, H);
      if (!r || !arm.root.visible) {
        block.visible = false;
        return false;
      }
      const base = { x: r.left + r.width / 2, y: r.bottom };
      let busy = A.i < A.steps.length;
      if (busy) {
        const s = A.steps[A.i];
        A.t += dt;
        const k = ease(clamp(A.t / s.d, 0, 1));
        A.grip = { x: A.from.x + (s.to.x - A.from.x) * k, y: A.from.y + (s.to.y - A.from.y) * k - (s.arc ? Math.sin(Math.PI * k) * 70 : 0) };
        if (A.t >= s.d) {
          if (s.then === 'grip') A.holding = true;
          if (s.then === 'release') {
            A.holding = false;
            A.dropT = 0.3;
            A.plate?.removeAttribute('data-receiving');
            spawnRing(base.x + A.drop.x, base.y + A.drop.y, { color: 0xff6a13, from: 20, to: 110, dur: 0.7, op: 0.6, layer: 0, squash: 0.35 });
          }
          A.i++;
          A.t = 0;
          A.from = { ...A.grip };
        }
      }
      if (robotStore.get().parked && busy) {
        A.steps = [];
        A.grip = { ...idle };
        A.holding = false;
        A.plate?.removeAttribute('data-receiving');
        busy = false;
      }
      // 2-link IK in the screen plane; wrist keeps the gripper pointing down
      const wx = A.grip.x / Math.cos(ARM_VIEW_YAW);
      const wy = -(A.grip.y - arm.gripLen) - arm.shoulderY;
      const d = clamp(Math.hypot(wx, wy), Math.abs(ARM_L1 - ARM_L2) + 20, ARM_L1 + ARM_L2 - 1);
      const c2 = clamp((d * d - ARM_L1 ** 2 - ARM_L2 ** 2) / (2 * ARM_L1 * ARM_L2), -1, 1);
      const t2 = (wx >= 0 ? -1 : 1) * Math.acos(c2); // elbow up on either side
      const t1 = Math.atan2(wy, wx) - Math.atan2(ARM_L2 * Math.sin(t2), ARM_L1 + ARM_L2 * Math.cos(t2));
      arm.shoulder.rotation.z = t1;
      arm.elbow.rotation.z = t2;
      arm.wrist.rotation.z = -(t1 + t2) - Math.PI / 2;
      arm.roll.rotation.x = damp(arm.roll.rotation.x, A.holding ? 0.35 : 0, 6, dt); // wrist roll while carrying
      const open = A.holding ? 30 : busy ? 36 : 14;
      arm.fingers.forEach((f, i) => (f.position.y = damp(f.position.y, (i ? 1 : -1) * open, 14, dt)));
      arm.ledMat.color.setHex(busy ? 0xff6a13 : 0x6f787c);
      arm.root.position.set(base.x, -base.y, 0);
      armShadow.position.set(base.x, -(base.y + 2), -50);
      armShadow.scale.set(170, 30, 1);
      if (A.holding || A.dropT > 0) {
        if (!A.holding) A.dropT -= dt;
        block.visible = A.holding || A.dropT > 0;
        block.position.set(base.x + A.grip.x, -(base.y + A.grip.y + 20), 40);
      } else block.visible = false;
      return busy || A.dropT > 0;
    };

    // ---------- Experience: rover on the PCB trace ----------
    const rover = buildRover();
    rover.root.scale.setScalar(34);
    const roverBeam = makeBeam(0xffe2c4, 0.1);
    const roverShadow = makeShadow(0.6);
    const sweep = new THREE.Group(); // LiDAR: faint range ring + rotating sector
    sweep.add(new THREE.Mesh(new THREE.RingGeometry(0.97, 1, 48), new THREE.MeshBasicMaterial({ color: 0xff6a13, transparent: true, opacity: 0.12, depthWrite: false })));
    sweep.add(new THREE.Mesh(new THREE.RingGeometry(0.15, 1, 24, 1, 0, 0.6), new THREE.MeshBasicMaterial({ color: 0xff6a13, transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide })));
    // dust kicked up by the wheels
    const DUST = 36;
    const dustPos = new Float32Array(DUST * 3);
    const dustCol = new Float32Array(DUST * 3);
    const dustLife = new Float32Array(DUST);
    const dustVel = new Float32Array(DUST * 2);
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    dustGeo.setAttribute('color', new THREE.BufferAttribute(dustCol, 3));
    const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ size: 3.5, vertexColors: true, sizeAttenuation: false, depthWrite: false }));
    scene.add(roverShadow, sweep, rover.root, roverBeam, dust);
    let dustNext = 0;
    const R = { y: -1, heading: 0, lit: -1 };
    let stopCache: { at: number; items: HTMLElement[]; stops: number[] } | null = null;
    const updateRover = (dt: number, now: number) => {
      const ol = query('[data-bay="rover"]') as HTMLElement | null;
      const r = ol ? rectOf(ol) : undefined;
      const vis = !!r && onScreen(r, H);
      rover.root.visible = roverShadow.visible = sweep.visible = dust.visible = vis;
      if (!ol || !r || !vis) {
        roverBeam.visible = false;
        return false;
      }
      if (!stopCache || performance.now() - stopCache.at > RECT_TTL) {
        const items = [...ol.querySelectorAll<HTMLElement>(':scope > li')];
        stopCache = { at: performance.now(), items, stops: items.map((li) => li.offsetTop + 14) };
      }
      const { items, stops } = stopCache;
      if (!stops.length) return false;
      const parked = robotStore.get().parked;
      const line = clamp(H * 0.55 - r.top, stops[0], stops[stops.length - 1]);
      let target = line;
      for (const s of stops) if (Math.abs(line - s) < 70) target = s;
      if (parked) target = stops[0];
      const prev = R.y < 0 ? target : R.y;
      R.y = parked ? target : damp(prev, target, 5, dt);
      const vel = (R.y - prev) / Math.max(dt, 1e-3);
      const moving = Math.abs(vel) > 12;
      R.heading = damp(R.heading, moving ? (vel > 0 ? -Math.PI / 2 : Math.PI / 2) : 0, 8, dt);
      rover.wheels.forEach((w) => (w.rotation.y += vel * dt * 0.06));
      // suspension: chassis bobs over the "terrain" while driving
      const m = clamp(Math.abs(vel) / 200, 0, 1);
      rover.chassis.position.y = Math.sin(now * 0.025) * 0.02 * m;
      rover.chassis.rotation.x = Math.sin(now * 0.017) * 0.04 * m;
      rover.head.rotation.y = damp(rover.head.rotation.y, moving ? Math.sin(now * 0.002) * 0.9 : -0.5, 4, dt);
      const lit = !parked && !moving ? stops.findIndex((s) => Math.abs(R.y - s) < 6) : -1;
      if (lit !== R.lit) {
        items.forEach((li, i) => li.classList.toggle('lit', i === lit));
        R.lit = lit;
      }
      rover.lampMat.color.set(lit >= 0 ? 0xfff3e0 : 0x5a5f62);
      const x = r.left + 1;
      const y = r.top + R.y;
      rover.root.position.set(x, -y, 80);
      rover.root.rotation.z = R.heading;
      roverShadow.position.set(x + 3, -(y + 6), 5);
      roverShadow.scale.set(64, 44, 1);
      sweep.visible = !parked;
      sweep.position.set(x, -y, 4);
      sweep.scale.setScalar(64);
      sweep.children[1].rotation.z -= dt * 3.2;
      roverBeam.visible = lit >= 0;
      if (lit >= 0) {
        roverBeam.position.set(x + 20, -y, 70);
        roverBeam.rotation.z = Math.PI / 2;
        roverBeam.scale.set(46, 170, 46);
      }
      // dust
      dustNext -= dt;
      if (moving && dustNext <= 0) {
        dustNext = 0.03;
        const i = dustLife.findIndex((l) => l <= 0);
        if (i >= 0) {
          const back = vel > 0 ? -1 : 1; // behind the direction of travel (screen y)
          dustLife[i] = 0.7;
          dustPos[i * 3] = x + (Math.random() - 0.5) * 28;
          dustPos[i * 3 + 1] = -(y + back * 16);
          dustPos[i * 3 + 2] = 3;
          dustVel[i * 2] = (Math.random() - 0.5) * 50;
          dustVel[i * 2 + 1] = -back * (20 + Math.random() * 30);
        }
      }
      let anyDust = false;
      for (let i = 0; i < DUST; i++) {
        if (dustLife[i] <= 0) {
          dustCol.fill(0, i * 3, i * 3 + 3);
          continue;
        }
        anyDust = true;
        dustLife[i] -= dt;
        dustPos[i * 3] += dustVel[i * 2] * dt;
        dustPos[i * 3 + 1] += dustVel[i * 2 + 1] * dt;
        const a = clamp(dustLife[i] / 0.7, 0, 1) * 0.45; // fade toward the page colour
        dustCol[i * 3] = 0.078 + (0.62 - 0.078) * a;
        dustCol[i * 3 + 1] = 0.09 + (0.6 - 0.09) * a;
        dustCol[i * 3 + 2] = 0.1 + (0.58 - 0.1) * a;
      }
      dustGeo.attributes.position.needsUpdate = true;
      dustGeo.attributes.color.needsUpdate = true;
      return moving || anyDust || !parked;
    };

    // ---------- Projects: fixed-wing survey, one back-and-forth pattern; each pass reveals a strip ----------
    const plane = buildPlane();
    plane.root.scale.setScalar(56);
    plane.root.visible = false;
    const planeShadow = makeShadow(0.4);
    const footprint = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0xff6a13, transparent: true, opacity: 0.08, depthWrite: false }));
    const edge = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0xff6a13, transparent: true, opacity: 0.7, depthWrite: false }));
    footprint.visible = edge.visible = planeShadow.visible = false;
    scene.add(planeShadow, footprint, edge, plane.root);
    const SV = { state: 'wait' as 'wait' | 'armed' | 'fly' | 'done', d: 0 };
    const strips = () => [...document.querySelectorAll<HTMLElement>('[data-strip]')];
    const hideStrip = (el: HTMLElement, i: number) => (el.style.clipPath = i % 2 ? 'inset(0 0 0 100%)' : 'inset(0 100% 0 0)');
    const endSurvey = () => {
      strips().forEach((el) => (el.style.clipPath = ''));
      plane.root.visible = planeShadow.visible = footprint.visible = edge.visible = false;
      SV.state = 'done';
    };
    const updateSurvey = (dt: number) => {
      if (SV.state === 'done') return false;
      const list = strips();
      if (!list.length) return false;
      if (robotStore.get().parked || W < 768) {
        endSurvey();
        return false;
      }
      const rs = list.map(rectOf);
      // hide the strips while they are still below the fold, so nobody watches cards disappear
      if (SV.state === 'wait' && rs[0].top < H + 240) {
        list.forEach(hideStrip);
        SV.state = 'armed';
      }
      if (SV.state === 'armed' && rs[0].top < H * 0.72) {
        SV.state = 'fly';
        SV.d = 0;
      }
      if (SV.state !== 'fly') return false;

      // lawnmower path: passes joined by semicircular turns, flown at one constant ground speed
      type Leg = { len: number; at: (u: number) => { x: number; y: number; hdg: number }; pass?: number; turn?: number };
      const legs: Leg[] = [];
      rs.forEach((r, i) => {
        const dir = i % 2 ? -1 : 1;
        const y = r.top + r.height / 2;
        const x0 = dir > 0 ? r.left - SURVEY_MARGIN : r.right + SURVEY_MARGIN;
        const x1 = dir > 0 ? r.right + SURVEY_MARGIN : r.left - SURVEY_MARGIN;
        legs.push({ len: Math.abs(x1 - x0), pass: i, at: (u) => ({ x: x0 + (x1 - x0) * u, y, hdg: dir > 0 ? 0 : Math.PI }) });
        const next = rs[i + 1];
        if (next) {
          const y1 = next.top + next.height / 2;
          const R = (y1 - y) / 2;
          const cy = y + R;
          legs.push({
            len: Math.PI * R,
            turn: dir,
            at: (u) => {
              const a = -Math.PI / 2 + Math.PI * u;
              return { x: x1 + dir * Math.cos(a) * R, y: cy + Math.sin(a) * R, hdg: Math.atan2(-Math.cos(a), -dir * Math.sin(a)) };
            },
          });
        }
      });
      const total = legs.reduce((t, l) => t + l.len, 0);
      SV.d += (total / SURVEY_DURATION_S) * dt;
      if (SV.d >= total) {
        endSurvey();
        return false;
      }
      let d = SV.d;
      let leg = legs[0];
      for (const l of legs) {
        leg = l;
        if (d <= l.len) break;
        d -= l.len;
      }
      const u = clamp(d / leg.len, 0, 1);
      const { x, y, hdg } = leg.at(u);
      // reveal: strips already flown are fully shown; the current pass uncovers up to the plane
      list.forEach((el, i) => {
        if (leg.pass === undefined ? i <= (legs.indexOf(leg) - 1) / 2 : i < leg.pass) el.style.clipPath = '';
      });
      if (leg.pass !== undefined) {
        const r = rs[leg.pass];
        const dir = leg.pass % 2 ? -1 : 1;
        const pct = clamp(dir > 0 ? (x - r.left) / r.width : (r.right - x) / r.width, 0, 1) * 100;
        list[leg.pass].style.clipPath = dir > 0 ? `inset(0 ${100 - pct}% 0 0)` : `inset(0 0 0 ${100 - pct}%)`;
        const over = x > r.left && x < r.right;
        footprint.visible = edge.visible = over;
        footprint.position.set(x - dir * 30, -y, 20);
        footprint.scale.set(60, r.height, 1);
        edge.position.set(x, -y, 21);
        edge.scale.set(2, r.height, 1);
      } else footprint.visible = edge.visible = false;
      plane.root.visible = planeShadow.visible = true;
      plane.root.position.set(x, -y, 400);
      plane.root.rotation.z = hdg;
      plane.body.rotation.x = damp(plane.body.rotation.x, leg.turn ? 0.65 * leg.turn : 0, 6, dt); // bank into the U-turn
      plane.prop.rotation.x += dt * 60;
      planeShadow.position.set(x + 26, -(y + 44), 15);
      planeShadow.scale.set(110, 36, 1);
      planeShadow.rotation.z = hdg;
      return true;
    };

    // ---------- Contact: tracking antenna ----------
    const ant = buildAntenna();
    ant.root.scale.setScalar(80);
    const antShadow = makeShadow(0.6);
    scene.add(antShadow, ant.root);
    const timers: number[] = [];
    const onTransmit = () => {
      const bay = document.querySelector('[data-bay="antenna"]')?.getBoundingClientRect();
      if (!bay || !onScreen(bay, H) || robotStore.get().parked) return;
      const x = bay.left + bay.width / 2;
      const y = bay.bottom - 130;
      for (let k = 0; k < 3; k++) timers.push(window.setTimeout(() => spawnRing(x, y, { color: 0xff6a13, from: 16, to: 95, dur: 1, op: 0.5, layer: 0 }), k * 220));
      dirty = true;
    };
    const updateAntenna = (dt: number) => {
      const bay = query('[data-bay="antenna"]');
      const r = bay ? rectOf(bay) : undefined;
      ant.root.visible = antShadow.visible = !!r && onScreen(r, H);
      if (!r || !ant.root.visible) return false;
      const x = r.left + r.width / 2;
      const y = r.bottom - 6;
      ant.root.position.set(x, -y, 60);
      antShadow.position.set(x, -(y + 2), 5);
      antShadow.scale.set(130, 24, 1);
      // keep the dish on the drone
      const dx = D.x - x;
      const dy = D.y - (y - 130);
      const parked = robotStore.get().parked;
      const pan = parked ? -Math.PI / 2 + 0.5 : -Math.PI / 2 + Math.atan2(dx, Math.abs(dy) + 100);
      const tilt = parked ? 0.6 : clamp(Math.atan2(-dy, Math.abs(dx) + 50), -0.2, 1.3);
      ant.head.rotation.y = damp(ant.head.rotation.y, pan, 4, dt);
      ant.tilt.rotation.z = damp(ant.tilt.rotation.z, tilt, 4, dt);
      return !parked;
    };

    // ---------- loop ----------
    let raf = 0;
    let last = performance.now();
    // adaptive quality: if frames keep running long, lower resolution, then drop decorative effects
    const fxMaterials = () =>
      [droneShadow, dogShadow, armShadow, roverShadow, planeShadow, antShadow, dust, ...sweep.children].map((o) => (o as THREE.Mesh).material as THREE.Material);
    let rendered = 0;
    let slow = 0;
    let lowFx = false;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const raw = now - last;
      const dt = Math.min(raw / 1000, 1 / 30);
      last = now;
      if (!document.hidden && raw < 500) {
        rendered++;
        if (raw > 25) slow++;
        if (rendered >= 90) {
          if (slow > 45) {
            if (dpr > 1) {
              dpr = Math.max(1, dpr - 0.5);
              renderer.setPixelRatio(dpr);
              resize();
            } else if (!lowFx) {
              lowFx = true;
              fxMaterials().forEach((m) => (m.visible = false));
            }
          }
          rendered = slow = 0;
        }
      }
      const busy = [updateDrone(dt, now), updateDog(dt, now), updateArm(dt), updateRover(dt, now), updateSurvey(dt), updateAntenna(dt), updateFx(dt)].some(Boolean);
      scrollVel *= 0.9;
      if (!(busy || dirty || coarse)) return; // idle: skip GPU work
      dirty = false;
      renderer.setScissorTest(false);
      renderer.clear();
      // section robots stay below the header; the drone may fly over it
      renderer.setScissorTest(true);
      renderer.setScissor(0, 0, W, Math.max(0, H - headerH));
      camera.layers.set(0);
      renderer.render(scene, camera);
      renderer.setScissorTest(false);
      camera.layers.set(1);
      renderer.render(scene, camera);
    };

    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onDown, { passive: true });
    window.addEventListener('pointerdown', onMouseDown, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('focusin', onFocus);
    window.addEventListener('skill-pick', onPick);
    window.addEventListener('message-sent', onSent);
    window.addEventListener('message-sent', onTransmit);
    window.addEventListener('message-transmit', onTransmit);
    const unsub = robotStore.subscribe(() => (dirty = true));
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      timers.forEach(clearTimeout);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerdown', onMouseDown);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('focusin', onFocus);
      window.removeEventListener('skill-pick', onPick);
      window.removeEventListener('message-sent', onSent);
      window.removeEventListener('message-sent', onTransmit);
      window.removeEventListener('message-transmit', onTransmit);
      unsub();
      endSurvey();
      document.querySelectorAll('.lit').forEach((el) => el.classList.remove('lit'));
      A.plate?.removeAttribute('data-receiving');
      renderer.dispose();
      robotStore.setAvailable(false);
    };
  }, []);

  return createPortal(
    <>
      <canvas ref={canvasRef} aria-hidden className="pointer-events-none fixed inset-0 z-40 h-full w-full" />
      <div
        ref={spotRef}
        aria-hidden
        className="pointer-events-none fixed z-[41] opacity-0 transition-opacity duration-200"
        style={{ background: 'radial-gradient(ellipse at 50% 35%, rgba(255,241,226,0.16), rgba(255,241,226,0.05) 45%, transparent 72%)', mixBlendMode: 'screen' }}
      />
      <svg aria-hidden className="pointer-events-none fixed inset-0 z-[41] h-full w-full overflow-visible">
        <line ref={tetherRef} stroke="#FF6A13" strokeWidth="1" strokeDasharray="3 5" style={{ opacity: 0 }} />
      </svg>
      <div ref={lockRef} aria-hidden className="target-lock pointer-events-none fixed left-0 top-0 z-[41]" style={{ opacity: 0 }}>
        <div className="absolute inset-0"><i /><i /><i /><i /><b /></div>
        <span />
      </div>
      <div ref={markRef} aria-hidden className="wp-mark pointer-events-none fixed left-0 top-0 z-[41]" />
      <div ref={cornerRef} aria-hidden className="pointer-events-none fixed bottom-3 right-3 z-[39]">
        <Pad size={64} />
      </div>
      {parked && (
        <button
          type="button"
          onClick={() => robotStore.setParked(false)}
          className="group fixed bottom-6 right-[5.25rem] z-[39] flex items-center gap-2 border border-signal bg-ground/95 px-3 py-2 font-display text-sm font-semibold uppercase tracking-wide text-ink hover:bg-signal hover:text-ground"
        >
          Robots parked · <span className="text-signal group-hover:text-ground">Fly</span>
        </button>
      )}
    </>,
    document.body,
  );
}
