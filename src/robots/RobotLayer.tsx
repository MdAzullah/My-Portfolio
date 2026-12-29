import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import * as THREE from 'three';
import { buildArm, buildBlock, buildDog, buildDrone, buildPlane, buildRover, makeBeam } from './models';
import { robotStore } from './store';

// ---------- Drone tuning (PD controller, screen pixels) ----------
const KP = 9; // spring gain (1/s²): higher = snappier
const KD = 4.4; // damping (1/s): zeta = KD / (2·√KP) ≈ 0.73 → small overshoot, then settles
const MAX_SPEED = 1500; // px/s
const MAX_TILT = (25 * Math.PI) / 180; // rad
const TILT_PER_ACCEL = 1 / 9000; // rad per px/s² of acceleration
const HOVER_OFFSET = { x: 56, y: -80 }; // px from the pointer: beside and above
const IDLE_LAND_MS = 8000;
const DRONE_SCALE = 54;

// ---------- Section robots ----------
const ARM_L1 = 250;
const ARM_L2 = 250;
const ARM_VIEW_YAW = 0.3; // must match buildArm view rotation.y (foreshortening compensation)
const SURVEY_PASS_S = 0.75; // one mapping pass; 2 passes + turn < 2 s
const SURVEY_TURN_S = 0.2;

const INTERACTIVE = 'a, button, [data-scan]';
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt));
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const onScreen = (r: DOMRect, H: number, top = 0) => r.width > 0 && r.bottom > top && r.top < H;
const setLayer = (o: THREE.Object3D, l: number) => o.traverse((c) => c.layers.set(l));

type Pt = { x: number; y: number };
type ArmStep = { to: Pt; d: number; then?: 'grip' | 'release' };

const Pad = ({ size }: { size: number }) => (
  <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden>
    <rect x="2" y="2" width="60" height="60" fill="#1D2226" stroke="#2E363B" strokeWidth="2" />
    <circle cx="32" cy="32" r="21" fill="none" stroke="#FF6A13" strokeWidth="3" />
    <path d="M25 21v22M39 21v22M25 32h14" stroke="#E9ECEA" strokeWidth="4" />
  </svg>
);

export default function RobotLayer() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const spotRef = useRef<HTMLDivElement>(null);
  const cornerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const spot = spotRef.current!;
    const cornerPad = cornerRef.current!;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    } catch {
      return; // no WebGL: the page already works without robots
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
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
    hemi.layers.enableAll();
    sun.layers.enableAll();
    scene.add(hemi, sun);

    const resize = () => {
      W = window.innerWidth;
      H = window.innerHeight;
      headerH = header?.offsetHeight ?? 0;
      renderer.setSize(W, H, false);
      camera.right = W;
      camera.bottom = -H;
      camera.updateProjectionMatrix();
      dirty = true;
    };

    // ---------- input ----------
    const coarse = window.matchMedia('(pointer: coarse)').matches;
    const pointer = { x: 0, y: 0, has: false, last: 0, el: null as Element | null };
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
      pointer.last = performance.now();
      pointer.el = (e.target as Element | null)?.closest?.(INTERACTIVE) ?? null;
      dirty = true;
    };
    const onDown = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') return;
      tap = { x: e.clientX, y: e.clientY, until: performance.now() + 2500 };
    };
    const onScroll = () => {
      scrollVel = window.scrollY - lastScrollY;
      lastScrollY = window.scrollY;
      if (pointer.has && !coarse) pointer.el = pick(pointer.x, pointer.y);
      dirty = true;
    };

    // ---------- drone ----------
    const drone = buildDrone();
    drone.root.scale.setScalar(coarse ? DRONE_SCALE * 0.5 : DRONE_SCALE);
    const scanBeam = makeBeam();
    scene.add(drone.root, scanBeam);
    setLayer(drone.root, 1);
    setLayer(scanBeam, 1);
    const heroPad = () => document.querySelector('#drone-pad svg');
    const padPoint = (el: Element): Pt => {
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 - 12 };
    };
    const startOn = heroPad() && heroPad()!.getBoundingClientRect().width > 0 ? heroPad()! : cornerPad;
    const D = { ...padPoint(startOn), vx: 0, vy: 0, ax: 0, ay: 0, roll: 0, pitch: 0, rpm: 0, hdg: 0, landed: true as boolean, on: startOn as Element | null };
    const tel = { alt: document.getElementById('tel-alt'), spd: document.getElementById('tel-spd'), hdg: document.getElementById('tel-hdg') };
    let telT = 0;
    const gw = new THREE.Vector3();

    const updateDrone = (dt: number, now: number) => {
      const parked = robotStore.get().parked;
      const hp = heroPad();
      const hr = hp?.getBoundingClientRect();
      const heroVisible = !!hr && onScreen(hr, H, headerH);
      let target: Pt | null = null;
      let landOn: Element | null = null;
      let scanEl: Element | null = null;

      if (parked) landOn = cornerPad;
      else if (coarse) {
        target = tap && now < tap.until
          ? { x: tap.x + 30, y: tap.y - 70 }
          : { x: 22, y: H * 0.42 + clamp(scrollVel * 2, -70, 70) }; // phones: ride the flight path in the left margin
      } else if (!pointer.has) landOn = heroVisible ? hp! : cornerPad;
      else if (now - pointer.last > IDLE_LAND_MS) landOn = cornerPad;
      else if (pointer.el?.isConnected) {
        scanEl = pointer.el;
        const r = pointer.el.getBoundingClientRect();
        const y = r.top - 46 >= headerH * 0.5 ? r.top - 46 : r.bottom + 50 <= H - 20 ? r.bottom + 50 : pointer.y - 80;
        target = { x: clamp(r.left + r.width / 2, 40, W - 40), y };
      } else target = { x: pointer.x + HOVER_OFFSET.x, y: pointer.y + HOVER_OFFSET.y };

      if (landOn) {
        if (D.landed && D.on === landOn) {
          Object.assign(D, padPoint(landOn), { vx: 0, vy: 0, ax: 0, ay: 0 });
        } else {
          D.landed = false;
          target = padPoint(landOn);
        }
      } else D.landed = false;

      if (!D.landed && target) {
        const steps = 4;
        const h = dt / steps;
        for (let i = 0; i < steps; i++) {
          D.ax = KP * (target.x - D.x) - KD * D.vx;
          D.ay = KP * (target.y - D.y) - KD * D.vy;
          D.vx += D.ax * h;
          D.vy += D.ay * h;
          const sp = Math.hypot(D.vx, D.vy);
          if (sp > MAX_SPEED) {
            D.vx *= MAX_SPEED / sp;
            D.vy *= MAX_SPEED / sp;
          }
          D.x += D.vx * h;
          D.y += D.vy * h;
        }
        if (landOn && Math.hypot(target.x - D.x, target.y - D.y) < 5 && Math.hypot(D.vx, D.vy) < 60) {
          Object.assign(D, target, { landed: true, on: landOn, vx: 0, vy: 0 });
        }
      }

      const speed = Math.hypot(D.vx, D.vy);
      const accel = Math.hypot(D.ax, D.ay);
      D.roll = damp(D.roll, D.landed ? 0 : clamp(D.ax * TILT_PER_ACCEL, -MAX_TILT, MAX_TILT), 12, dt);
      D.pitch = damp(D.pitch, D.landed ? 0 : clamp(D.ay * TILT_PER_ACCEL * 0.6, -MAX_TILT / 2, MAX_TILT / 2), 12, dt);
      const climb = Math.max(0, -D.vy);
      D.rpm = damp(D.rpm, D.landed ? 0 : 32 + Math.min(45, accel * 0.006) + climb * 0.02, D.landed ? 2.5 : 6, dt);
      if (speed > 8) D.hdg = ((Math.atan2(D.vx, -D.vy) * 180) / Math.PI + 360) % 360;

      const bob = D.landed ? 0 : Math.sin(now * 0.003) * 3;
      drone.root.position.set(D.x, -(D.y + bob), 300);
      drone.body.rotation.z = -D.roll;
      drone.body.rotation.x = D.pitch;
      for (const p of drone.props) {
        p.g.rotation.y += p.dir * D.rpm * dt;
        (p.disc.material as THREE.MeshBasicMaterial).opacity = clamp((D.rpm - 12) / 45, 0, 1) * 0.32;
      }

      // camera scan light on the hovered item
      const beamMat = scanBeam.material as THREE.MeshBasicMaterial;
      if (scanEl && !D.landed) {
        const r = scanEl.getBoundingClientRect();
        drone.root.updateMatrixWorld(true);
        drone.gimbal.getWorldPosition(gw);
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
      }
      return !D.landed || D.rpm > 0.5 || beamMat.opacity > 0.005;
    };

    // ---------- About: robot dog ----------
    const dog = buildDog();
    dog.root.scale.setScalar(76);
    scene.add(dog.root);
    const G = { phase: 'wait' as 'wait' | 'walk' | 'sit', t: 0, sit: 0, walk: 0, yaw: 0.9, pitch: 0 };
    const updateDog = (dt: number) => {
      const bay = document.querySelector('[data-bay="dog"]');
      const r = bay?.getBoundingClientRect();
      dog.root.visible = !!r && onScreen(r, H);
      if (!r || !dog.root.visible) return false;
      const parked = robotStore.get().parked;
      if (G.phase === 'wait' && r.top < H * 0.85) G.phase = parked ? 'sit' : 'walk';
      if (G.phase === 'wait') {
        dog.root.visible = false;
        return false;
      }
      let offset = 0;
      if (G.phase === 'walk') {
        G.t += dt;
        const k = clamp(G.t / 1.8, 0, 1);
        offset = (1 - ease(k)) * 280;
        G.walk += dt * 9;
        if (k >= 1) G.phase = 'sit';
      }
      if (G.phase === 'sit') G.sit = parked ? 1 : damp(G.sit, 1, 5, dt);
      for (const leg of dog.legs) {
        const ph = G.walk + (leg.front ? 0 : Math.PI) + (leg.side > 0 ? 0 : Math.PI);
        const walking = G.phase === 'walk';
        const swing = walking ? Math.sin(ph) * 0.45 : 0;
        const lift = walking ? Math.max(0, -Math.sin(ph)) * 0.7 : 0;
        leg.hip.rotation.z = swing + (leg.front ? -G.sit * 0.38 : G.sit * 1.15);
        leg.knee.rotation.z = (leg.front ? lift : -lift) + (leg.front ? 0 : -G.sit * 2.2);
      }
      dog.body.rotation.z = G.sit * 0.38;
      dog.body.position.y = 0.55 - G.sit * 0.2;
      const x = r.left + r.width / 2 + offset;
      const y = r.bottom - 4;
      dog.root.position.set(x, -y, 100);
      // head follows the cursor once seated
      const hx = x - 40;
      const hy = y - 60;
      const look = pointer.has && !parked && G.phase === 'sit';
      G.yaw = damp(G.yaw, look ? clamp((pointer.x - hx) / 220 + 0.4, -0.5, 1.5) : 0.9, 6, dt);
      G.pitch = damp(G.pitch, look ? clamp(-(pointer.y - hy) / 400, -0.4, 0.45) : 0, 6, dt);
      dog.head.rotation.y = G.yaw;
      dog.head.rotation.z = G.pitch;
      return G.phase === 'walk' || Math.abs(G.sit - 1) > 0.01 || look;
    };

    // ---------- Skills: 6-axis arm ----------
    const arm = buildArm(ARM_L1, ARM_L2);
    const block = buildBlock();
    block.visible = false;
    scene.add(arm.root, block);
    // grip positions are relative to the arm base (bay bottom-centre), screen axes
    const idle: Pt = { x: -20, y: -arm.shoulderY - 420 }; // stands upright in its bay, elbow toward the plate
    const A = { grip: { ...idle }, steps: [] as ArmStep[], i: 0, t: 0, from: { ...idle }, holding: false, dropT: 0, plate: null as HTMLElement | null };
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
      A.steps = [
        { to: rel(bx, by - 80), d: 0.4 },
        { to: rel(bx, by - 22), d: 0.14, then: 'grip' },
        { to: rel(bx, by - 110), d: 0.18 },
        { to: rel(px, py - 110), d: 0.5 },
        { to: rel(px, py - 22), d: 0.14, then: 'release' },
        { to: idle, d: 0.45 },
      ];
      A.i = 0;
      A.t = 0;
      A.from = { ...A.grip };
      dirty = true;
    };
    const updateArm = (dt: number) => {
      const bay = document.querySelector('[data-bay="arm"]');
      const r = bay?.getBoundingClientRect();
      arm.root.visible = !!r && onScreen(r, H);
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
        A.grip = { x: A.from.x + (s.to.x - A.from.x) * k, y: A.from.y + (s.to.y - A.from.y) * k };
        if (A.t >= s.d) {
          if (s.then === 'grip') A.holding = true;
          if (s.then === 'release') {
            A.holding = false;
            A.dropT = 0.25;
            A.plate?.removeAttribute('data-receiving');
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
      arm.roll.rotation.x = A.holding ? Math.sin(A.t * 6) * 0.15 : 0;
      const open = A.holding ? 30 : A.i < A.steps.length ? 36 : 12;
      arm.fingers.forEach((f, i) => (f.position.y = damp(f.position.y, (i ? 1 : -1) * open, 14, dt)));
      arm.root.position.set(base.x, -base.y, 0);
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
    scene.add(rover.root, roverBeam);
    const R = { y: -1, heading: 0, lit: -1 };
    const updateRover = (dt: number) => {
      const ol = document.querySelector('[data-bay="rover"]') as HTMLElement | null;
      const r = ol?.getBoundingClientRect();
      rover.root.visible = !!r && onScreen(r, H);
      if (!ol || !r || !rover.root.visible) {
        roverBeam.visible = false;
        return false;
      }
      const items = [...ol.querySelectorAll<HTMLElement>(':scope > li')];
      const stops = items.map((li) => li.offsetTop + 14);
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
      roverBeam.visible = lit >= 0;
      if (lit >= 0) {
        roverBeam.position.set(x + 20, -y, 70);
        roverBeam.rotation.z = Math.PI / 2;
        roverBeam.scale.set(46, 170, 46);
      }
      return moving;
    };

    // ---------- Projects: fixed-wing survey ----------
    const plane = buildPlane();
    plane.root.scale.setScalar(60);
    plane.root.visible = false;
    const footprint = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0xff6a13, transparent: true, opacity: 0.1, depthWrite: false }));
    const edge = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0xff6a13, transparent: true, opacity: 0.8, depthWrite: false }));
    footprint.visible = edge.visible = false;
    scene.add(plane.root, footprint, edge);
    const S = { state: 'wait' as 'wait' | 'fly' | 'done', t: 0 };
    const strips = () => [...document.querySelectorAll<HTMLElement>('[data-strip]')];
    const endSurvey = () => {
      strips().forEach((s) => (s.style.clipPath = ''));
      plane.root.visible = footprint.visible = edge.visible = false;
      S.state = 'done';
    };
    const updatePlane = (dt: number) => {
      const list = strips();
      if (S.state === 'done' || !list.length) return false;
      if (robotStore.get().parked || W < 768) {
        endSurvey();
        return false;
      }
      const rs = list.map((s) => s.getBoundingClientRect());
      if (S.state === 'wait') {
        if (!(rs[0].top < H * 0.8 && rs[0].bottom > 0)) return false;
        S.state = 'fly';
        S.t = 0;
        list.forEach((s, i) => (s.style.clipPath = i % 2 ? 'inset(0 0 0 100%)' : 'inset(0 100% 0 0)'));
      }
      S.t += dt;
      const slot = SURVEY_PASS_S + SURVEY_TURN_S;
      const i = Math.floor(S.t / slot);
      if (i >= list.length) {
        endSurvey();
        return false;
      }
      const local = S.t - i * slot;
      const r = rs[i];
      const dir = i % 2 ? -1 : 1;
      const xl = r.left - 90;
      const xr = r.right + 90;
      let x: number;
      let y: number;
      let heading: number;
      let bank = 0;
      if (local <= SURVEY_PASS_S) {
        const k = local / SURVEY_PASS_S;
        x = dir > 0 ? xl + (xr - xl) * k : xr - (xr - xl) * k;
        y = r.top + r.height / 2;
        heading = dir > 0 ? 0 : Math.PI;
        const pct = clamp(dir > 0 ? (x - r.left) / r.width : (r.right - x) / r.width, 0, 1) * 100;
        list[i].style.clipPath = dir > 0 ? `inset(0 ${100 - pct}% 0 0)` : `inset(0 0 0 ${100 - pct}%)`;
        footprint.visible = edge.visible = true;
        footprint.position.set(x - dir * 22, -y, 20);
        footprint.scale.set(44, r.height, 1);
        edge.position.set(clamp(x, r.left, r.right), -y, 21);
        edge.scale.set(2, r.height, 1);
      } else {
        list[i].style.clipPath = '';
        footprint.visible = edge.visible = false;
        const next = rs[i + 1] ?? r;
        const y0 = r.top + r.height / 2;
        const y1 = next.top + next.height / 2;
        const a = -Math.PI / 2 + Math.PI * ((local - SURVEY_PASS_S) / SURVEY_TURN_S);
        const cx = dir > 0 ? xr : xl;
        x = cx + dir * Math.cos(a) * 60;
        y = (y0 + y1) / 2 + ((y1 - y0) / 2) * Math.sin(a);
        heading = dir > 0 ? -(a + Math.PI / 2) : Math.PI + (a + Math.PI / 2);
        bank = 0.7 * dir;
      }
      plane.root.visible = true;
      plane.root.position.set(x, -y, 400);
      plane.root.rotation.z = heading;
      plane.body.rotation.x = damp(plane.body.rotation.x, bank, 10, dt);
      plane.prop.rotation.x += dt * 60;
      return true;
    };

    // ---------- loop ----------
    let raf = 0;
    let last = performance.now();
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min((now - last) / 1000, 1 / 30);
      last = now;
      const a = updateDrone(dt, now);
      const b = updateDog(dt);
      const c = updateArm(dt);
      const d = updateRover(dt);
      const e = updatePlane(dt);
      scrollVel *= 0.9;
      if (!(a || b || c || d || e || dirty || coarse)) return; // idle: skip GPU work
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
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('skill-pick', onPick);
    const unsub = robotStore.subscribe(() => (dirty = true));
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('skill-pick', onPick);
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
      <div ref={cornerRef} aria-hidden className="pointer-events-none fixed bottom-3 right-3 z-[39]">
        <Pad size={64} />
      </div>
    </>,
    document.body,
  );
}
