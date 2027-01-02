import * as THREE from 'three';
import { loadModel } from '../robots/engine';
import { BASE } from '../data/content';
import { EDGE, ground, PLAIN, tone, type Light } from './land';
import { buildWorld, type World } from './world';
import { makeMission, MISSIONS, type Dot, type Mission, type MissionId } from './missions';
import type { Sticks } from './pad';

export type Options = { light: Light; sport: boolean; windy: boolean };
export type Phase = 'menu' | 'ready' | 'fly' | 'crash' | 'done' | 'empty';
export type Hud = {
  phase: Phase;
  mission: MissionId;
  done: number;
  goals: number;
  complete: boolean;
  note: string;
  hold: number;
  signal: number;
  flash: number;
  time: number;
  height: number;
  speed: number;
  battery: number; // percent, -1: no limit
  off: number; // metres from the middle of the H
  x: number;
  z: number;
  yaw: number;
  dots: Dot[];
  target: { x: number; z: number } | null;
  aim: { x: number; y: number; away: number; hidden: boolean; angle: number }; // on the screen, in pixels
};
const G = 9.81;
const R = 0.62; // the drone as a ball, metres
const FLOOR = 0.66; // height of its middle when standing
const PAD = PLAIN + 0.3;
const { damp, clamp } = THREE.MathUtils;

/** The land from above, for the map. */
export function drawMap(size: number) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  const d = g.createImageData(size, size);
  const q = new THREE.Color();
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const [x, z] = [(i / size - 0.5) * 2 * (EDGE + 15), (0.5 - j / size) * 2 * (EDGE + 15)];
    const y = ground(x, z);
    if (y < 0) q.set('#3C7F8C');
    else tone(x, z, q);
    const s = 1 + (ground(x - 3, z + 3) - y) * 0.09;
    q.convertLinearToSRGB();
    d.data.set([q.r * 255 * s * 1.1, q.g * 255 * s * 1.1, q.b * 255 * s * 1.1, 255], (j * size + i) * 4);
  }
  g.putImageData(d, 0, 0);
  const at = (x: number, z: number) => [(x / (EDGE + 15) / 2 + 0.5) * size, (0.5 - z / (EDGE + 15) / 2) * size] as const;
  g.strokeStyle = '#D9D6CC';
  g.lineWidth = size / 110;
  for (const [a, b, e, f] of [[-330, -40, 330, -40], [70, -230, 70, 190], [-150, -40, -150, 230]]) {
    g.beginPath();
    g.moveTo(...at(a, b));
    g.lineTo(...at(e, f));
    g.stroke();
  }
  return c;
}

export async function createGame(canvas: HTMLCanvasElement, input: () => Sticks, tell: (h: Hud) => void, first: Options) {
  const fine = window.innerWidth >= 900 && ((navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8) > 4;
  const model = await loadModel(`${BASE}robots/drone.glb`);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  let ratio = Math.min(window.devicePixelRatio, fine ? 2 : 1.5);
  renderer.setPixelRatio(ratio);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const camera = new THREE.PerspectiveCamera(60, 1, 0.25, 1500);
  const craft = new THREE.Group();
  craft.add(model.scene);
  model.scene.scale.setScalar(0.24);
  const props: THREE.Object3D[] = [];
  model.scene.traverse((o) => {
    if (/^prop\d$/.test(o.name)) props.push(o);
    if (o instanceof THREE.Mesh) o.castShadow = true;
  });
  const spot = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.68, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#FF6A13', transparent: true, opacity: 0.9, depthWrite: false }));

  let options = first;
  let scene = new THREE.Scene();
  let world!: World;
  let mission!: Mission;
  let id: MissionId = 'free';
  const settle = () => {
    scene = new THREE.Scene();
    world = buildWorld(scene, renderer, options.light, fine);
    const { lamp } = world.sky;
    lamp.castShadow = true;
    lamp.shadow.mapSize.setScalar(fine ? 2048 : 1024);
    Object.assign(lamp.shadow.camera, { left: -75, right: 75, top: 75, bottom: -75, near: 10, far: 420 });
    lamp.shadow.bias = -0.0004;
    lamp.shadow.normalBias = 0.12;
    scene.add(lamp, lamp.target, craft, spot);
    mission = makeMission(id, scene, world, craft);
  };
  settle();

  const p = new THREE.Vector3();
  const v = new THREE.Vector3();
  const wind = new THREE.Vector3();
  const s = { yaw: 0, yawRate: 0, pitch: 0, roll: 0, spin: 0, power: 0, fall: 0 };
  const cam = { at: new THREE.Vector3(0, 30, -60), yaw: 0, near: 1, down: 0 };
  const START = new THREE.Vector3(0, PAD + FLOOR, 0);
  let phase: Phase = 'menu';
  let time = 0;
  let battery = 100;
  let off = 0;
  let inside = false;
  let clock = 0;
  let trail: { at: THREE.Vector3; yaw: number }[] = []; // the last seconds, to go on from after a crash
  let noted = 0;

  const place = (at: THREE.Vector3, yaw: number) => {
    p.copy(at);
    v.set(0, 0, 0);
    Object.assign(s, { yaw, yawRate: 0, pitch: 0, roll: 0, fall: 0 });
  };
  const begin = (next: MissionId, o: Options) => {
    const newLight = o.light !== options.light;
    options = o;
    id = next;
    mission.dispose();
    if (newLight) {
      world.dispose();
      settle();
    } else mission = makeMission(id, scene, world, craft);
    phase = 'ready';
    time = off = 0;
    battery = 100;
    s.power = 0;
    trail = [];
    place(START, 0);
    cam.yaw = 0;
    cam.at.set(0, PAD + 4, -9);
  };
  place(START, 0);

  const crash = () => {
    phase = 'crash';
    s.fall = 0;
  };
  const push = new THREE.Vector3();
  const hit = new THREE.Vector3();
  const over = (x: number, z: number) => (Math.hypot(x, z) < 3.5 ? PAD : Math.max(ground(x, z), 0));
  const fly = (dt: number) => {
    const live = phase === 'fly' || phase === 'ready';
    const c = live ? input() : { up: 0, turn: 0, ahead: 0, side: 0 };
    if (phase === 'ready' && (c.up > 0.12 || Math.abs(c.ahead) + Math.abs(c.side) > 0.35)) phase = 'fly';
    const standing = phase !== 'fly' && phase !== 'crash' && p.y < over(p.x, p.z) + FLOOR + 0.06;
    s.power = damp(s.power, standing ? (phase === 'menu' ? 0 : 0.14) : phase === 'crash' ? 0 : 1, 3, dt);
    s.spin += dt * 62 * s.power;
    const sport = options.sport;
    const LEAN = sport ? 0.74 : 0.44;
    if (phase === 'crash') {
      s.fall += dt;
      v.y -= G * dt;
      s.pitch += dt * 5;
      s.roll += dt * 3.4;
      if (s.fall > 1.4) {
        const back = id === 'race' && mission.safe ? mission.safe : trail[0] ?? { at: START, yaw: 0 };
        place(back.at, back.yaw);
        trail = [];
        time += 3;
        phase = 'fly';
        return;
      }
    } else if (phase === 'fly' || phase === 'empty' || phase === 'done') {
      // lean first, then the lean pulls it along: the way a quadcopter really moves
      const quick = (sport ? 7 : 5) * (1 - mission.heavy * 0.25);
      s.pitch = damp(s.pitch, c.ahead * LEAN, quick, dt);
      s.roll = damp(s.roll, c.side * LEAN, quick, dt);
      s.yawRate = damp(s.yawRate, -c.turn * (sport ? 2.8 : 1.9), 6, dt);
      s.yaw += s.yawRate * dt;
      const pull = G * 1.3 * (1 - mission.heavy * 0.2);
      const f = Math.tan(s.pitch) * pull;
      const r = Math.tan(s.roll) * pull;
      const [sin, cos] = [Math.sin(s.yaw), Math.cos(s.yaw)];
      const blow = phase === 'fly' ? (options.windy ? 1.5 : 0.12) : 0;
      v.x += (f * sin - r * cos + wind.x * blow * 0.34) * dt;
      v.z += (f * cos + r * sin + wind.z * blow * 0.34) * dt;
      // letting go of the stick brakes a little more, as the position hold of a real one does
      const rest = Math.abs(c.ahead) + Math.abs(c.side) < 0.05;
      const drag = Math.exp(-(rest ? 1.15 : sport ? 0.48 : 0.5) * dt);
      v.x *= drag;
      v.z *= drag;
      const climb = phase === 'empty' ? -2.4 : phase === 'done' ? -0.6 : c.up * (c.up > 0 ? (sport ? 10 : 6) : sport ? 7.5 : 4.6);
      v.y = damp(v.y, climb, 4, dt);
    }
    p.addScaledVector(v, dt);
    const r = Math.hypot(p.x, p.z);
    if (r > EDGE) {
      p.x *= EDGE / r;
      p.z *= EDGE / r;
      const o = (v.x * p.x + v.z * p.z) / (EDGE * EDGE);
      if (o > 0) {
        v.x -= p.x * o;
        v.z -= p.z * o;
      }
    }
    const top = over(p.x, p.z) + 120;
    if (p.y > top) {
      p.y = top;
      v.y = Math.min(0, v.y);
    }
    const low = over(p.x, p.z) + FLOOR;
    if (p.y < low) {
      const wet = ground(p.x, p.z) < -0.4;
      if (phase === 'fly' && (wet || v.y < -6.5 || Math.hypot(v.x, v.z) > 9)) crash();
      p.y = low;
      if (v.y < 0) v.y *= phase === 'crash' ? -0.3 : 0;
      const grip = Math.exp(-7 * dt);
      v.x *= grip;
      v.z *= grip;
    }
    for (const b of world.solids.near(p.x, p.z, 2)) {
      hit.set(clamp(p.x, b.min.x, b.max.x), clamp(p.y, b.min.y, b.max.y), clamp(p.z, b.min.z, b.max.z));
      push.copy(p).sub(hit);
      const d = push.length();
      if (d >= R) continue;
      if (d === 0) {
        p.y = b.max.y + R; // never stuck inside
        continue;
      }
      push.multiplyScalar(1 / d);
      p.addScaledVector(push, R - d);
      const into = -v.dot(push);
      if (into > 0) {
        if (phase === 'fly' && into > 6.5) crash();
        v.addScaledVector(push, into * 1.35);
      }
    }
    if (phase !== 'fly') return;
    time += dt;
    const full = MISSIONS.find((m) => m.id === id)!.battery;
    if (full) battery = Math.max(0, battery - (dt * 100 * (0.82 + (Math.abs(c.up) + Math.abs(c.ahead) + Math.abs(c.side)) * 0.12)) / full);
    mission.step(dt, clock, p, v, s.yaw);
    noted += dt;
    if (noted > 0.5) {
      noted = 0;
      if (p.y > low + 1) trail.push({ at: p.clone(), yaw: s.yaw });
      if (trail.length > 6) trail.shift();
    }
    if (mission.complete && Math.hypot(p.x, p.z) < 3.4 && p.y <= PAD + FLOOR + 0.03 && Math.hypot(v.x, v.z) < 0.6) {
      phase = 'done';
      off = Math.hypot(p.x, p.z);
    }
    if (battery <= 0 && full && phase === 'fly') phase = 'empty';
  };

  const look = new THREE.Vector3();
  const aim = new THREE.Vector3();
  /** How far one can go from a to b before the first solid thing, 0 to 1. */
  const free = (a: THREE.Vector3, b: THREE.Vector3) => {
    let best = 1;
    for (const q of world.solids.near(a.x, a.z, 9)) {
      let t0 = 0;
      let t1 = best;
      for (const k of ['x', 'y', 'z'] as const) {
        const d = b[k] - a[k];
        const [lo, hi] = [q.min[k] - 0.3, q.max[k] + 0.3];
        if (Math.abs(d) < 1e-6) {
          if (a[k] < lo || a[k] > hi) t1 = -1;
        } else {
          const [m, n] = [(lo - a[k]) / d, (hi - a[k]) / d];
          t0 = Math.max(t0, Math.min(m, n));
          t1 = Math.min(t1, Math.max(m, n));
        }
      }
      if (t0 < t1 && t0 > 0.02) best = t0;
    }
    return Math.max(0.3, best);
  };
  const view = (dt: number) => {
    craft.position.copy(p);
    craft.rotation.set(s.pitch, s.yaw, s.roll, 'YXZ');
    props.forEach((o, i) => (o.rotation.y = (i % 2 ? -1 : 1) * s.spin + i));
    const under = over(p.x, p.z);
    spot.position.set(p.x, under + 0.12, p.z);
    spot.visible = phase !== 'menu' && p.y - under > FLOOR + 0.2 && p.y - under < 22;
    const speed = Math.hypot(v.x, v.z);
    craft.visible = !(inside && phase !== 'menu');
    if (phase === 'menu') {
      // a slow round over the land behind the menu
      const a = clock * 0.045 + 2.4;
      camera.position.set(Math.sin(a) * 95 + 10, 46 + Math.sin(a * 1.7) * 8, Math.cos(a) * 95 - 10);
      camera.lookAt(Math.sin(a + 2.6) * 60 + 20, 10, Math.cos(a + 2.6) * 60 + 20);
      camera.fov = 52;
      cam.at.copy(camera.position);
    } else if (inside) {
      camera.position.copy(p).add(look.set(Math.sin(s.yaw) * 0.5, -0.05, Math.cos(s.yaw) * 0.5));
      camera.rotation.set(-0.12 - s.pitch * 0.35, s.yaw + Math.PI, -s.roll * 0.6, 'YXZ');
      camera.fov = 84;
    } else {
      cam.yaw += Math.atan2(Math.sin(s.yaw - cam.yaw), Math.cos(s.yaw - cam.yaw)) * (1 - Math.exp(-4.2 * dt));
      const landing = mission.complete && phase !== 'crash' && Math.hypot(p.x, p.z) < 14;
      cam.down = damp(cam.down, landing ? 1 : 0, 2.4, dt);
      const back = (camera.aspect < 1 ? 7.4 : 5.8) - cam.down * 0.8;
      look.set(p.x - Math.sin(cam.yaw) * back, p.y + 1.9 + cam.down * 4.6, p.z - Math.cos(cam.yaw) * back);
      const k = 7 + speed * 0.25;
      cam.at.set(damp(cam.at.x, look.x, k, dt), damp(cam.at.y, look.y, 6, dt), damp(cam.at.z, look.z, k, dt));
      camera.position.copy(cam.at);
      camera.position.y = Math.max(over(camera.position.x, camera.position.z) + 0.6, camera.position.y);
      const clear = free(p, camera.position);
      cam.near = clear < cam.near ? clear : damp(cam.near, clear, 3, dt);
      camera.position.lerpVectors(p, look.copy(camera.position), cam.near);
      const f = 2.4 - cam.down * 1.7;
      camera.lookAt(p.x + Math.sin(cam.yaw) * f, p.y + 0.6 - cam.down * 1.4, p.z + Math.cos(cam.yaw) * f);
      camera.fov = damp(camera.fov, 58 + Math.min(18, speed * 0.8), 3, dt);
    }
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    // light follows in steps, so the shadows do not crawl
    const { sun, lamp } = world.sky;
    const near = phase === 'menu' ? camera.position : p;
    const q = look.set(Math.round(near.x / 6) * 6, Math.round(ground(near.x, near.z) / 6) * 6, Math.round(near.z / 6) * 6);
    lamp.target.position.copy(q);
    lamp.position.copy(q).addScaledVector(sun, 220);

    const W = canvas.clientWidth;
    const H = canvas.clientHeight;
    const to = mission.aim;
    let [x, y, angle] = [0, 0, NaN];
    if (to) {
      aim.copy(to).applyMatrix4(camera.matrixWorldInverse);
      const behind = aim.z > 0;
      aim.copy(to);
      aim.y += mission.above;
      aim.project(camera);
      [x, y] = behind ? [-aim.x, -aim.y] : [aim.x, aim.y];
      if (behind || Math.abs(x) > 0.88 || Math.abs(y) > 0.78) {
        const k = Math.max(Math.abs(x) / 0.88, Math.abs(y) / 0.66, 0.001);
        x /= k;
        y /= k;
        angle = Math.atan2(x * W, y * H);
      }
    }
    tell({
      phase, mission: id, done: mission.done, goals: mission.goals, complete: mission.complete, note: mission.note, hold: mission.hold, signal: mission.signal, flash: mission.flash, time,
      height: Math.max(0, p.y - under - FLOOR), speed: v.length(), battery: MISSIONS.find((m) => m.id === id)!.battery ? battery : -1, off: phase === 'done' ? off : Math.hypot(p.x, p.z),
      x: p.x, z: p.z, yaw: s.yaw, dots: mission.dots, target: to ? { x: to.x, z: to.z } : null,
      aim: { x: ((x + 1) / 2) * W, y: ((1 - y) / 2) * H, away: to ? to.distanceTo(p) : 0, hidden: !to || (phase !== 'fly' && phase !== 'ready' && phase !== 'crash'), angle },
    });
    renderer.render(scene, camera);
  };

  const size = () => {
    const [w, h] = [canvas.clientWidth, canvas.clientHeight];
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  const ro = new ResizeObserver(size);
  ro.observe(canvas);
  size();
  await renderer.compileAsync(scene, camera);

  let raf = 0;
  let last = 0;
  let slow = 0;
  let left = 0;
  const tick = (now: number) => {
    raf = requestAnimationFrame(tick);
    const dt = last ? Math.min((now - last) / 1000, 0.1) : 0;
    last = now;
    clock += dt;
    const g = options.windy ? 2.6 + Math.sin(clock * 0.31) * 1.1 + Math.sin(clock * 1.3) * 0.5 : 0.9;
    wind.set(Math.sin(0.9 + Math.sin(clock * 0.07) * 0.5) * g, 0, Math.cos(0.9 + Math.sin(clock * 0.07) * 0.5) * g);
    left += dt;
    while (left >= 1 / 120) {
      fly(1 / 120); // even steps: it flies the same on every screen
      left -= 1 / 120;
    }
    world.move(clock, dt, wind);
    view(dt);
    // struggling device: fewer pixels first, then no shadows
    slow = dt > 0.027 ? slow + 1 : Math.max(0, slow - 0.5);
    if (slow > 50) {
      slow = 0;
      if (ratio > 0.9) {
        ratio = Math.max(0.85, ratio * 0.78);
        renderer.setPixelRatio(ratio);
        size();
      } else world.sky.lamp.castShadow = false;
    }
  };
  const pause = () => {
    cancelAnimationFrame(raf);
    last = 0;
    if (!document.hidden) raf = requestAnimationFrame(tick);
  };
  document.addEventListener('visibilitychange', pause);
  raf = requestAnimationFrame(tick);
  return {
    start: begin,
    restart: () => phase !== 'menu' && begin(id, options),
    menu: () => {
      begin('free', options);
      phase = 'menu';
    },
    phase: () => phase,
    aim: () => mission.aim?.toArray() ?? null,
    /** For tests in development: puts the drone somewhere. */
    put: (x: number, y: number, z: number, yaw: number) => {
      place(new THREE.Vector3(x, y, z), yaw);
      cam.yaw = yaw;
      cam.at.set(x - Math.sin(yaw) * 6, y + 2, z - Math.cos(yaw) * 6);
      phase = 'fly';
    },
    toggleView: () => (inside = !inside),
    /** 0 to 1: how hard the motors work, for the sound. */
    effort: () => s.power * (0.55 + Math.min(0.45, v.length() / 22 + Math.max(0, v.y) / 14)),
    dispose() {
      cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange', pause);
      ro.disconnect();
      mission.dispose();
      world.dispose();
      spot.geometry.dispose();
      spot.material.dispose();
      model.scene.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.geometry.dispose();
          (o.material as THREE.Material).dispose();
        }
      });
      renderer.dispose();
    },
  };
}
export type Game = Awaited<ReturnType<typeof createGame>>;
