import * as THREE from 'three';
import { PLAIN } from './land';
import { PLACES, SPOTS, TURBINES, type World } from './world';

export type MissionId = 'free' | 'race' | 'parcels' | 'rescue' | 'inspect';
/** Texts of the menu. `battery`: seconds in the air at normal use, 0: no limit. */
export const MISSIONS: { id: MissionId; name: string; text: string; battery: number }[] = [
  { id: 'free', name: 'Free flight', text: 'No clock and no battery. Explore the land and find its 8 sights.', battery: 0 },
  { id: 'race', name: 'Gate race', text: '14 gates over town, lake and hills. Beat your best time.', battery: 240 },
  { id: 'parcels', name: 'Delivery', text: 'Pick up 3 parcels at the depot and set them down at the right address.', battery: 300 },
  { id: 'rescue', name: 'Search and rescue', text: '4 hikers are lost. Follow their radio beacon: the signal grows as you come closer.', battery: 330 },
  { id: 'inspect', name: 'Inspection', text: 'Hover close to 6 points on turbines, bridge, mast and crane, and photograph them.', battery: 300 },
];

export type Dot = { x: number; z: number; done: boolean };
export type Mission = {
  goals: number;
  done: number;
  complete: boolean; // all goals reached: now land on the H
  aim: THREE.Vector3 | null; // where the arrow points
  above: number; // height of the label over that point
  note: string;
  hold: number; // 0 to 1: how long the drone has been in the right place
  signal: number; // radio beacon, 0 to 1; -1: none
  heavy: number; // load, 0 or 1
  safe: { at: THREE.Vector3; yaw: number } | null; // where to go on after a crash
  dots: Dot[];
  flash: number; // counts up with every photo
  step: (dt: number, clock: number, p: THREE.Vector3, v: THREE.Vector3, yaw: number) => void;
  dispose: () => void;
};

const ORANGE = '#FF6A13';
export const RING = 2.6;

export function makeMission(id: MissionId, scene: THREE.Scene, world: World, craft: THREE.Object3D): Mission {
  const mine: THREE.Object3D[] = [];
  const trash: { dispose: () => void }[] = [];
  const keep = <T extends { dispose: () => void }>(x: T) => (trash.push(x), x);
  const put = <T extends THREE.Object3D>(o: T, parent: THREE.Object3D = scene) => {
    parent.add(o);
    mine.push(o);
    return o;
  };
  const mat = (color: string, glow = 0) => keep(new THREE.MeshStandardMaterial({ color, roughness: 0.6, emissive: color, emissiveIntensity: glow }));
  const mesh = (g: THREE.BufferGeometry, m: THREE.Material, parent?: THREE.Object3D) => {
    const o = new THREE.Mesh(keep(g), m);
    o.castShadow = o.receiveShadow = true;
    return put(o, parent);
  };
  const high = (x: number, z: number, h = 0) => new THREE.Vector3(x, world.ground(x, z) + h, z);
  const base: Mission = {
    goals: 0, done: 0, complete: false, aim: null, above: 0, note: '', hold: 0, signal: -1, heavy: 0, safe: null, dots: [], flash: 0, step: () => {},
    dispose: () => {
      mine.forEach((o) => o.removeFromParent());
      trash.forEach((x) => x.dispose());
    },
  };
  const H = new THREE.Vector3(0, PLAIN + 0.3, 0);
  const flat = (a: THREE.Vector3, b: THREE.Vector3) => Math.hypot(a.x - b.x, a.z - b.z);
  const finish = () => {
    base.complete = true;
    base.aim = H;
    base.above = 0;
    base.hold = 0;
    base.note = 'All done: land on the H';
  };
  /** Counts up while `ok`, true once after `s` seconds. */
  const held = (ok: boolean, dt: number, s: number) => {
    base.hold = THREE.MathUtils.clamp(base.hold + (ok ? dt / s : -dt * 2), 0, 1);
    if (base.hold < 1) return false;
    base.hold = 0;
    return true;
  };

  if (id === 'free') {
    base.goals = PLACES.length;
    base.dots = PLACES.map((p) => ({ x: p.x, z: p.z, done: false }));
    let said = 0;
    base.note = 'Explore: the white dots on the map are sights';
    base.step = (dt, _, p) => {
      said += dt;
      PLACES.forEach((q, i) => {
        if (base.dots[i].done || Math.hypot(p.x - q.x, p.z - q.z) > q.r) return;
        base.dots[i].done = true;
        base.done++;
        base.note = base.done === PLACES.length ? 'You have seen it all' : `Found: ${q.name}`;
        said = 0;
      });
      if (said > 5) base.note = '';
    };
  }

  if (id === 'race') {
    const at: [number, number, number][] = [[30, 52, 7], [78, 84, 12], [129, 74, 24], [150, 30, 30], [190, -14, 16], [140, -84, 9], [108, -152, 12], [30, -138, 18], [-80, -138, 14], [-118, -62, 12], [-150, 40, 14], [-150, 118, 8], [-76, 168, 26], [-10, 92, 14]];
    const pts = at.map(([x, z, h]) => new THREE.Vector3(x, Math.max(world.ground(x, z), 0) + h, z));
    const ring = keep(new THREE.TorusGeometry(RING + 0.2, 0.2, 16, 56));
    const gates = pts.map((c, i) => {
      const dir = (pts[i + 1] ?? H).clone().sub(pts[i - 1] ?? H).setY(0).normalize();
      const m = mat('#F4F6F6');
      const o = mesh(ring, m);
      o.position.copy(c);
      o.rotation.y = Math.atan2(dir.x, dir.z);
      return { c, dir, m };
    });
    const last = new THREE.Vector3(NaN, 0, 0);
    Object.assign(base, { goals: gates.length, aim: gates[0].c, above: RING + 1, note: 'Fly through the orange gate' });
    base.step = (_, clock, p) => {
      gates.forEach((g, i) => {
        const next = i === base.done;
        g.m.color.set(next ? ORANGE : i < base.done ? '#8D979C' : '#F4F6F6');
        g.m.emissive.set(ORANGE);
        g.m.emissiveIntensity = next ? 0.9 + Math.sin(clock * 5) * 0.35 : 0;
      });
      const g = gates[base.done];
      if (g && !Number.isNaN(last.x)) {
        const a = last.clone().sub(g.c).dot(g.dir);
        const b = p.clone().sub(g.c).dot(g.dir);
        if (a * b <= 0 && a !== b && last.clone().lerp(p, a / (a - b)).distanceTo(g.c) < RING) {
          base.done++;
          base.note = '';
          base.safe = { at: g.c.clone(), yaw: Math.atan2(g.dir.x, g.dir.z) };
          base.aim = gates[base.done]?.c ?? null;
          if (base.done === gates.length) finish();
        }
      }
      last.copy(p);
    };
  }

  if (id === 'parcels') {
    const names = ['the garden in town', 'the farm road', 'the lighthouse'];
    const pad = (c: THREE.Vector3, color: string) => {
      const o = mesh(new THREE.CylinderGeometry(2.6, 2.6, 0.16, 40), mat(color));
      const r = mesh(new THREE.TorusGeometry(2.3, 0.1, 10, 48).rotateX(Math.PI / 2), mat('#FFFFFF', 0.3));
      o.position.copy(c);
      r.position.copy(c).y += 0.1;
      const beam = mesh(new THREE.CylinderGeometry(2.2, 2.2, 60, 32, 1, true).translate(0, 30, 0), keep(new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false })));
      beam.castShadow = false;
      beam.position.copy(c);
      return beam;
    };
    const depot = high(SPOTS.depot[0], SPOTS.depot[1], 0.1);
    const stops = SPOTS.yards.slice(0, 3).map(([x, z]) => high(x, z, 0.1));
    const beams = [pad(depot, '#2F6DA3'), ...stops.map((s) => pad(s, ORANGE))];
    const box = () => {
      const g = new THREE.Group();
      const b = mesh(new THREE.BoxGeometry(1.1, 0.8, 1.1), mat('#C79A62'), g);
      const t = mesh(new THREE.BoxGeometry(1.12, 0.82, 0.2), mat('#E9E2D2'), g);
      b.position.y = t.position.y = 0.4;
      return put(g);
    };
    const load = box();
    craft.add(load);
    load.scale.setScalar(0.85);
    load.position.y = -1.15;
    load.visible = false;
    let full = false;
    Object.assign(base, { goals: 3, aim: depot, above: 4, note: 'Pick up a parcel at the depot: hover low over the blue pad' });
    beams.forEach((b, i) => (b.visible = i === 0));
    base.step = (dt, _, p, v) => {
      if (base.complete) {
        beams.forEach((b) => (b.visible = false));
        return;
      }
      const to = full ? stops[base.done] : depot;
      base.aim = to;
      base.above = 4;
      base.note = full ? `Parcel ${base.done + 1}: set it down at ${names[base.done]}` : 'Pick up a parcel at the depot: hover low over the blue pad';
      beams.forEach((b, i) => {
        b.visible = full ? i === base.done + 1 : i === 0;
        (b.material as THREE.MeshBasicMaterial).opacity = 0.2 * THREE.MathUtils.clamp((flat(p, to) - 5) / 30, 0, 1); // guides from afar, gone when there
      });
      const ok = flat(p, to) < 2.6 && p.y - to.y < 4.2 && v.length() < 1.6;
      if (!held(ok, dt, 1.1)) return;
      full = !full;
      load.visible = full;
      base.heavy = full ? 1 : 0;
      base.safe = { at: p.clone().setY(to.y + 5), yaw: 0 };
      if (!full) {
        const left = box();
        left.position.copy(to).y += 0.1;
        base.done++;
        if (base.done === 3) finish();
      }
    };
  }

  if (id === 'rescue') {
    const all = SPOTS.lost.map(([x, z]) => [x, z] as const);
    const chosen = all.sort(() => Math.random() - 0.5).slice(0, 4).map(([x, z]) => high(x, z));
    const people = chosen.map((c) => {
      const g = put(new THREE.Group());
      g.position.copy(c);
      const jacket = mat('#F0641A');
      const body = mesh(new THREE.CapsuleGeometry(0.3, 0.7, 6, 12).translate(0, 1.15, 0), jacket, g);
      mesh(new THREE.SphereGeometry(0.2, 14, 10).translate(0, 1.95, 0), mat('#D9A57C'), g);
      for (const s of [-1, 1]) mesh(new THREE.CapsuleGeometry(0.11, 0.6, 4, 8).translate(s * 0.15, 0.4, 0), mat('#2B3A4A'), g);
      const arm = mesh(new THREE.CapsuleGeometry(0.09, 0.6, 4, 8).translate(0, 0.35, 0), jacket, g);
      arm.position.set(0.34, 1.5, 0);
      const tent = mesh(new THREE.ConeGeometry(1.5, 1.6, 4).translate(0, 0.8, 0), mat('#3D7F5C'), g);
      tent.position.set(-2.6, 0, 0.8);
      const ring = mesh(new THREE.TorusGeometry(3.4, 0.12, 8, 48).rotateX(Math.PI / 2).translate(0, 0.3, 0), mat('#38C172', 0.8), g);
      ring.visible = false;
      void body;
      return { c, arm, ring, found: false };
    });
    Object.assign(base, { goals: 4, signal: 0, note: 'Take off and follow the radio beacon' });
    base.step = (dt, clock, p, v) => {
      people.forEach((q, i) => (q.arm.rotation.z = q.found ? 0 : -0.5 + Math.sin(clock * 7 + i) * 0.5));
      if (base.complete) return;
      const near = people.filter((q) => !q.found).sort((a, b) => a.c.distanceTo(p) - b.c.distanceTo(p))[0];
      const d = near.c.distanceTo(p);
      base.signal = Math.pow(THREE.MathUtils.clamp(1 - d / 430, 0, 1), 1.6);
      base.note = d < 26 ? 'Hiker in sight: hover close to them' : 'Follow the beacon: turn towards a rising signal';
      if (held(d < 15 && v.length() < 3, dt, 1.4)) {
        near.found = near.ring.visible = true;
        base.dots = [...base.dots, { x: near.c.x, z: near.c.z, done: true }];
        base.done++;
        base.safe = { at: p.clone(), yaw: 0 };
        if (base.done === 4) {
          base.signal = -1;
          finish();
        }
      }
    };
  }

  if (id === 'inspect') {
    const t = (i: number) => high(TURBINES[i][0], TURBINES[i][1]);
    const list: [THREE.Vector3, string][] = [
      [high(-80, -138).add(new THREE.Vector3(-28, 14, 5)), 'Crane hook'],
      [new THREE.Vector3(-150, 35, 49), 'Bridge tower'],
      [high(20, 205).add(new THREE.Vector3(5, 31, 0)), 'Radio antenna'],
      [t(1).add(new THREE.Vector3(0, 52.5, -13)), 'Turbine hub'],
      [t(0).add(new THREE.Vector3(6, 30, 0)), 'Turbine mast'],
      [high(128, -58).add(new THREE.Vector3(0, 19, -9)), 'Power line'],
    ];
    const frame = mat(ORANGE, 0.9);
    const marks = list.map(([c]) => {
      const g = put(new THREE.Group());
      g.position.copy(c);
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const h = mesh(new THREE.BoxGeometry(0.8, 0.12, 0.12).translate(-a * 0.4, 0, 0), frame, g);
        const w = mesh(new THREE.BoxGeometry(0.12, 0.8, 0.12).translate(0, -b * 0.4, 0), frame, g);
        h.position.set(a * 1.7, b * 1.3, 0);
        w.position.set(a * 1.7, b * 1.3, 0);
      }
      return g;
    });
    Object.assign(base, { goals: list.length, aim: list[0][0], above: 2, note: `Next: ${list[0][1]}` });
    base.step = (dt, _, p, v) => {
      marks.forEach((m, i) => {
        m.visible = i === base.done;
        m.rotation.y = Math.atan2(p.x - m.position.x, p.z - m.position.z);
      });
      if (base.complete) return;
      const [c, name] = list[base.done];
      base.aim = c;
      base.above = 2;
      const d = c.distanceTo(p);
      base.note = d < 20 ? `${name}: hover steady inside the frame` : `Next: ${name}`;
      if (!held(d < 3.4 && v.length() < 1.8, dt, 1.3)) return;
      base.flash++;
      base.done++;
      base.safe = { at: p.clone(), yaw: 0 };
      if (base.done === list.length) finish();
    };
  }
  return base;
}
