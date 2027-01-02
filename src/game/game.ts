import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { loadModel } from '../robots/engine';
import { BASE } from '../data/content';
import { buildWorld, RING } from './world';

/** Sticks of a real transmitter (mode 2), each -1 to 1. */
export type Sticks = { up: number; turn: number; ahead: number; side: number };
export type Phase = 'ready' | 'fly' | 'crash' | 'done' | 'empty';
export type Hud = {
  phase: Phase;
  gate: number;
  gates: number;
  time: number;
  height: number;
  speed: number;
  battery: number;
  off: number; // landing: metres from the middle of the pad
  aim: { x: number; y: number; away: number; hidden: boolean; angle: number }; // next target on the screen, in pixels
};
const G = 9.81;
const LEAN = 0.46; // most lean, radians
const R = 0.5; // the drone as a ball, metres
const FLOOR = 0.58; // height of its middle when standing
const PAD = 0.24;
const damp = THREE.MathUtils.damp;
const clamp = THREE.MathUtils.clamp;

export async function createGame(canvas: HTMLCanvasElement, sticks: Sticks, tell: (h: Hud) => void) {
  const light = window.innerWidth < 900 || ((navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8) <= 4;
  const model = await loadModel(`${BASE}robots/drone.glb`);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  let ratio = Math.min(window.devicePixelRatio, light ? 1.75 : 2);
  renderer.setPixelRatio(ratio);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#E4EAEC');
  scene.fog = new THREE.Fog('#E4EAEC', 60, 190);
  const pm = new THREE.PMREMGenerator(renderer);
  const env = pm.fromScene(new RoomEnvironment(), 0.04, 0.1, 100, { size: 128 });
  pm.dispose();
  scene.environment = env.texture;
  scene.environmentIntensity = 0.45;
  scene.add(new THREE.HemisphereLight('#ffffff', '#B9C6C8', 0.55));
  const sun = new THREE.DirectionalLight('#FFF1E2', 1.9);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(light ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 140 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.05;
  scene.add(sun, sun.target);
  const world = buildWorld(scene, light);

  const craft = new THREE.Group();
  craft.add(model.scene);
  model.scene.scale.setScalar(0.21); // large enough to follow from behind
  const props: THREE.Object3D[] = [];
  model.scene.traverse((o) => {
    if (/^prop\d$/.test(o.name)) props.push(o);
    if (o instanceof THREE.Mesh) o.castShadow = true;
  });
  scene.add(craft);
  const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 420);
  // where it would touch down: a ring on the ground straight below
  const spot = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.56, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#FF6A13', transparent: true, opacity: 0.85, depthWrite: false }));
  scene.add(spot);

  const p = new THREE.Vector3();
  const v = new THREE.Vector3();
  const before = new THREE.Vector3();
  const s = { yaw: 0, yawRate: 0, pitch: 0, roll: 0, spin: 0, power: 0, fall: 0 };
  const cam = { at: new THREE.Vector3(), yaw: 0, near: 1, down: 0 };
  let phase: Phase = 'ready';
  let gate = 0;
  let time = 0;
  let battery = 100;
  let off = 0;
  let inside = false; // view through the drone's own camera
  let clock = 0;
  let from = new THREE.Vector3(0, PAD + FLOOR, 0); // where it starts again after a crash
  let fromYaw = 0;

  const place = (at: THREE.Vector3, yaw: number) => {
    p.copy(at);
    before.copy(at);
    v.set(0, 0, 0);
    Object.assign(s, { yaw, yawRate: 0, pitch: 0, roll: 0, fall: 0 });
  };
  const restart = () => {
    phase = 'ready';
    gate = time = off = 0;
    battery = 100;
    s.power = 0;
    from = new THREE.Vector3(0, PAD + FLOOR, 0);
    fromYaw = 0;
    place(from, 0);
    cam.yaw = 0;
    cam.at.set(0, 3.2, -7);
  };
  restart();

  const push = new THREE.Vector3();
  const hit = new THREE.Vector3();
  const crash = () => {
    phase = 'crash';
    s.fall = 0;
  };
  const fly = (dt: number) => {
    const live = phase === 'fly' || phase === 'ready';
    const c = live ? sticks : { up: 0, turn: 0, ahead: 0, side: 0 };
    if (phase === 'ready' && (c.up > 0.1 || Math.abs(c.ahead) + Math.abs(c.side) > 0.3)) phase = 'fly';
    const standing = phase === 'ready' || phase === 'done' || phase === 'empty';
    s.power = damp(s.power, standing && p.y < PAD + FLOOR + 0.05 ? 0.12 : phase === 'crash' ? 0 : 1, 3, dt);
    s.spin += dt * 62 * s.power;
    if (phase === 'crash') {
      s.fall += dt;
      v.y -= G * dt;
      s.pitch += dt * 5;
      s.roll += dt * 3.4;
      if (s.fall > 1.3) {
        place(from, fromYaw);
        time += 3;
        phase = 'fly';
        return;
      }
    } else if (phase !== 'ready') {
      // lean first, then the lean pulls it along: the way a quadcopter really moves
      s.pitch = damp(s.pitch, c.ahead * LEAN, 5.5, dt);
      s.roll = damp(s.roll, c.side * LEAN, 5.5, dt);
      s.yawRate = damp(s.yawRate, -c.turn * 2, 6, dt);
      s.yaw += s.yawRate * dt;
      const f = Math.tan(s.pitch) * G * 1.25;
      const r = Math.tan(s.roll) * G * 1.25;
      const [sin, cos] = [Math.sin(s.yaw), Math.cos(s.yaw)];
      const gust = phase === 'fly' ? 0.35 : 0;
      v.x += (f * sin - r * cos + Math.sin(clock * 0.7) * gust) * dt;
      v.z += (f * cos + r * sin + Math.cos(clock * 0.53) * gust) * dt;
      const drag = Math.exp(-0.62 * dt);
      v.x *= drag;
      v.z *= drag;
      const climb = phase === 'empty' ? -1.6 : phase === 'done' ? -0.6 : c.up * (c.up > 0 ? 4.6 : 3.6);
      v.y = damp(v.y, climb, 4, dt);
    }
    before.copy(p);
    p.addScaledVector(v, dt);
    p.x = clamp(p.x, -80, 105);
    p.z = clamp(p.z, -80, 85);
    if (p.y > 38) {
      p.y = 38;
      v.y = Math.min(0, v.y);
    }
    // ground and pad
    const onPad = Math.hypot(p.x, p.z) < 3.1;
    const low = (onPad ? PAD : 0) + FLOOR;
    if (p.y < low) {
      if (phase === 'fly' && (v.y < -4.5 || Math.hypot(v.x, v.z) > 7)) crash();
      p.y = low;
      if (v.y < 0) v.y *= phase === 'crash' ? -0.3 : 0;
      const grip = Math.exp(-7 * dt);
      v.x *= grip;
      v.z *= grip;
    }
    for (const b of world.solid) {
      hit.set(clamp(p.x, b.min.x, b.max.x), clamp(p.y, b.min.y, b.max.y), clamp(p.z, b.min.z, b.max.z));
      push.copy(p).sub(hit);
      const d = push.length();
      if (d >= R || d === 0) {
        if (d === 0) p.y = b.max.y + R; // never stuck inside
        continue;
      }
      push.multiplyScalar(1 / d);
      p.addScaledVector(push, R - d);
      const into = -v.dot(push);
      if (into > 0) {
        if (phase === 'fly' && into > 5.2) crash();
        v.addScaledVector(push, into * 1.35);
      }
    }
    if (phase !== 'fly') return;
    time += dt;
    battery = Math.max(0, battery - dt * (0.95 + Math.abs(c.up) * 0.12 + (Math.abs(c.ahead) + Math.abs(c.side)) * 0.1));
    const g = world.gates[gate];
    if (g) {
      // through the ring: from one side of its plane to the other, close enough to the middle
      const a = before.clone().sub(g.at).dot(g.dir);
      const z = p.clone().sub(g.at).dot(g.dir);
      if (a * z <= 0 && a !== z) {
        const cross = before.clone().lerp(p, a / (a - z));
        if (cross.distanceTo(g.at) < RING) {
          gate++;
          battery = Math.min(100, battery + 5);
          from = g.at.clone();
          fromYaw = Math.atan2(g.dir.x, g.dir.z);
        }
      }
    } else if (onPad && p.y <= PAD + FLOOR + 0.02 && Math.hypot(v.x, v.z) < 0.5) {
      phase = 'done';
      off = Math.hypot(p.x, p.z);
    }
    if (battery <= 0 && phase === 'fly') phase = 'empty';
  };

  const look = new THREE.Vector3();
  /** How far one can go from a to b before the first solid thing, 0 to 1. */
  const free = (a: THREE.Vector3, b: THREE.Vector3) => {
    let best = 1;
    for (const q of world.solid) {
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
    return Math.max(0.28, best);
  };
  const aim = new THREE.Vector3();
  const view = (dt: number) => {
    craft.position.copy(p);
    let under = Math.hypot(p.x, p.z) < 3.1 ? PAD : 0;
    for (const b of world.solid) if (p.x > b.min.x && p.x < b.max.x && p.z > b.min.z && p.z < b.max.z && b.max.y < p.y) under = Math.max(under, b.max.y);
    spot.position.set(p.x, under + 0.05, p.z);
    spot.visible = p.y - under > FLOOR + 0.15 && p.y - under < 16;
    craft.rotation.set(s.pitch, s.yaw, s.roll, 'YXZ');
    props.forEach((o, i) => (o.rotation.y = (i % 2 ? -1 : 1) * s.spin + i));
    const speed = Math.hypot(v.x, v.z);
    if (inside) {
      craft.visible = false;
      camera.position.copy(p).add(look.set(Math.sin(s.yaw) * 0.45, -0.05, Math.cos(s.yaw) * 0.45));
      camera.rotation.set(-0.1 - s.pitch * 0.35, s.yaw + Math.PI, -s.roll * 0.6, 'YXZ');
      camera.fov = 82;
    } else {
      craft.visible = true;
      cam.yaw += Math.atan2(Math.sin(s.yaw - cam.yaw), Math.cos(s.yaw - cam.yaw)) * (1 - Math.exp(-4.2 * dt));
      // close to the pad with all gates passed: look down from higher up, so the H stays in sight
      const landing = gate === world.gates.length && phase !== 'crash' && Math.hypot(p.x, p.z) < 13;
      cam.down = damp(cam.down, landing ? 1 : 0, 2.4, dt);
      const back = (camera.aspect < 1 ? 6 : 4.7) - cam.down * 0.6;
      look.set(p.x - Math.sin(cam.yaw) * back, p.y + 1.7 + cam.down * 4.2, p.z - Math.cos(cam.yaw) * back);
      cam.at.x = damp(cam.at.x, look.x, 7, dt);
      cam.at.y = damp(cam.at.y, look.y, 6, dt);
      cam.at.z = damp(cam.at.z, look.z, 7, dt);
      camera.position.copy(cam.at);
      camera.position.y = Math.max(0.5, camera.position.y);
      // nothing between the camera and the drone: walls and roofs push it closer
      const clear = free(p, camera.position);
      cam.near = clear < cam.near ? clear : damp(cam.near, clear, 3, dt);
      camera.position.lerpVectors(p, look.copy(camera.position), cam.near);
      camera.lookAt(p.x + Math.sin(cam.yaw) * (2 - cam.down * 1.4), p.y + 0.55 - cam.down * 1.3, p.z + Math.cos(cam.yaw) * (2 - cam.down * 1.4));
      camera.fov = damp(camera.fov, 58 + speed * 0.9, 3, dt);
    }
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    sun.target.position.copy(p);
    sun.position.set(p.x - 26, p.y + 44, p.z - 18);
    world.gates.forEach((g, i) => {
      const next = i === gate;
      g.glow.emissiveIntensity = damp(g.glow.emissiveIntensity, next ? 0.75 + Math.sin(clock * 5) * 0.25 : i < gate ? 0 : 0.12, 8, dt);
      g.glow.color.set(next ? '#FF6A13' : i < gate ? '#AEB8BC' : '#F4F6F6');
    });
    // where to go next
    const W = canvas.clientWidth;
    const H = canvas.clientHeight;
    const to = world.gates[gate]?.at ?? look.set(0, 0.5, 0);
    aim.copy(to).applyMatrix4(camera.matrixWorldInverse);
    const behind = aim.z > 0;
    aim.copy(to);
    aim.y += world.gates[gate] ? RING + 0.75 : 0; // the label sits above the ring, not on the drone
    aim.project(camera);
    let [x, y] = [behind ? -aim.x : aim.x, behind ? -aim.y : aim.y];
    const outside = behind || Math.abs(x) > 0.88 || Math.abs(y) > 0.8;
    if (outside) {
      const k = Math.max(Math.abs(x) / 0.88, Math.abs(y) / 0.72, 0.001);
      x /= k;
      y /= k;
    }
    tell({
      phase, gate, gates: world.gates.length, time, battery, off: phase === 'done' ? off : Math.hypot(p.x, p.z), height: Math.max(0, p.y - FLOOR), speed: v.length(),
      aim: { x: ((x + 1) / 2) * W, y: ((1 - y) / 2) * H, away: to.distanceTo(p), hidden: phase === 'done' || phase === 'empty', angle: outside ? Math.atan2(x * W, y * H) : NaN },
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
  let left = 0; // time not simulated yet
  const tick = (now: number) => {
    raf = requestAnimationFrame(tick);
    const dt = last ? Math.min((now - last) / 1000, 0.1) : 0;
    last = now;
    clock += dt;
    left += dt;
    while (left >= 1 / 120) {
      fly(1 / 120); // even steps: it flies the same on every screen
      left -= 1 / 120;
    }
    world.move(dt);
    view(dt);
    // struggling device: fewer pixels first, then no shadows
    slow = dt > 0.026 ? slow + 1 : Math.max(0, slow - 0.5);
    if (slow > 45) {
      slow = 0;
      if (ratio > 1.1) {
        ratio = Math.max(1, ratio * 0.75);
        renderer.setPixelRatio(ratio);
        size();
      } else sun.castShadow = false;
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
    restart,
    toggleView: () => (inside = !inside),
    /** 0 to 1: how hard the motors work, for the sound. */
    effort: () => s.power * (0.55 + Math.min(0.45, v.length() / 16 + Math.max(0, v.y) / 12)),
    dispose() {
      cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange', pause);
      ro.disconnect();
      world.dispose();
      spot.geometry.dispose();
      spot.material.dispose();
      env.dispose();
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
