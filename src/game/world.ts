import * as THREE from 'three';

/** Miniature test site in the colours of the page. Units are metres; the drone starts on the pad at 0,0 looking along +Z. */
export type Box = { min: THREE.Vector3; max: THREE.Vector3 };
export type Gate = { at: THREE.Vector3; dir: THREE.Vector3; ring: THREE.Mesh; glow: THREE.MeshStandardMaterial };
export const RING = 1.9; // inner radius of a gate

const COURSE: [number, number, number][] = [
  [0, 3.4, 15], [11, 5, 30], [44, 4, 38], [62, 7.5, 27], [62, 11, 2], [46, 6, -21], [20, 3, -22.5], [-5, 7.5, -21], [-22, 5, -3],
];
const INK = '#1B2226';
const ORANGE = '#FF6A13';

export function buildWorld(scene: THREE.Scene, light: boolean) {
  const solid: Box[] = [];
  const spins: { o: THREE.Object3D; axis: 'x' | 'y' | 'z'; speed: number }[] = [];
  const trash: { dispose: () => void }[] = [];
  const keep = <T extends { dispose: () => void }>(x: T) => (trash.push(x), x);
  const mat = (color: string, rough = 0.85, more: THREE.MeshStandardMaterialParameters = {}) => keep(new THREE.MeshStandardMaterial({ color, roughness: rough, ...more }));
  const M = { white: mat('#F4F6F6'), pale: mat('#DDE3E5'), grey: mat('#AEB8BC'), ink: mat(INK, 0.6), orange: mat(ORANGE, 0.55), leaf: mat('#8FA592', 0.95), leaf2: mat('#A7B8A2', 0.95), trunk: mat('#8B7E72', 0.95), steel: mat('#C9D0D3', 0.45, { metalness: 0.5 }), solar: mat('#22303A', 0.25, { metalness: 0.4 }) };
  const cube = keep(new THREE.BoxGeometry(1, 1, 1));
  const mesh = (g: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], x: number, y: number, z: number, parent: THREE.Object3D = scene) => {
    const o = new THREE.Mesh(g, m);
    o.position.set(x, y, z);
    o.castShadow = o.receiveShadow = true;
    parent.add(o);
    return o;
  };
  const wall = (x: number, z: number, w: number, h: number, d: number, y = 0) => solid.push({ min: new THREE.Vector3(x - w / 2, y, z - d / 2), max: new THREE.Vector3(x + w / 2, y + h, z + d / 2) });
  /** Block standing on `y`, solid. */
  const block = (m: THREE.Material | THREE.Material[], x: number, z: number, w: number, h: number, d: number, y = 0) => {
    const o = mesh(cube, m, x, y + h / 2, z);
    o.scale.set(w, h, d);
    wall(x, z, w, h, d, y);
    return o;
  };
  const paint = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    draw(c.getContext('2d')!);
    const t = keep(new THREE.CanvasTexture(c));
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  };

  // ground with a fine survey grid
  const grid = paint(256, 256, (g) => {
    g.fillStyle = '#D9E0E2';
    g.fillRect(0, 0, 256, 256);
    g.strokeStyle = '#C6CFD2';
    g.lineWidth = 2;
    g.strokeRect(0, 0, 256, 256);
    g.strokeStyle = '#D0D8DA';
    g.lineWidth = 1;
    for (const p of [64, 128, 192]) {
      g.beginPath();
      g.moveTo(p, 0);
      g.lineTo(p, 256);
      g.moveTo(0, p);
      g.lineTo(256, p);
      g.stroke();
    }
  });
  grid.wrapS = grid.wrapT = THREE.RepeatWrapping;
  grid.repeat.set(50, 50);
  const ground = mesh(keep(new THREE.PlaneGeometry(500, 500)), keep(new THREE.MeshStandardMaterial({ map: grid, roughness: 1 })), 15, 0, 5);
  ground.rotation.x = -Math.PI / 2;
  ground.castShadow = false;
  const flat = (m: THREE.Material, x: number, z: number, w: number, d: number, y = 0.02, turn = 0) => {
    const o = mesh(keep(new THREE.PlaneGeometry(w, d)), m, x, y, z);
    o.rotation.set(-Math.PI / 2, 0, turn);
    o.castShadow = false;
  };
  const road = mat('#A9B4B8', 1);
  const line = mat('#F4F6F6', 1);
  flat(road, 15, 22, 160, 5);
  flat(road, 38, 0, 5, 130, 0.025);
  for (let i = -30; i < 45; i++) flat(line, 15 + i * 2.2, 22, 1, 0.14, 0.035);
  const lawn = mat('#BFCDBB', 1);
  for (const [x, z, w, d] of [[-24, 34, 26, 18], [4, -12, 20, 9], [60, -44, 34, 16], [-46, -4, 18, 40]] as const) flat(lawn, x, z, w, d, 0.015);

  // landing pad
  const top = paint(512, 512, (g) => {
    const ring = (r: number, w: number, color: string) => {
      g.strokeStyle = color;
      g.lineWidth = w;
      g.beginPath();
      g.arc(256, 256, r, 0, 7);
      g.stroke();
    };
    g.fillStyle = '#2B3338';
    g.fillRect(0, 0, 512, 512);
    ring(226, 30, ORANGE);
    ring(196, 8, '#F4F6F6');
    g.fillStyle = '#F4F6F6';
    g.fillRect(156, 140, 46, 232);
    g.fillRect(310, 140, 46, 232);
    g.fillRect(180, 234, 150, 44);
  });
  const deck = mesh(keep(new THREE.CylinderGeometry(3, 3.1, 0.24, light ? 40 : 72)), [M.steel, keep(new THREE.MeshStandardMaterial({ map: top, roughness: 0.7 })), M.ink], 0, 0.12, 0);
  deck.rotation.y = Math.PI / 2;

  // buildings: window rows are painted, one texture per height
  const facade = (floors: number, tone: string) => paint(256, 64 * floors, (g) => {
    g.fillStyle = tone;
    g.fillRect(0, 0, 256, 64 * floors);
    for (let f = 0; f < floors; f++) for (let i = 0; i < 5; i++) {
      g.fillStyle = (f * 7 + i * 3) % 11 === 0 ? '#FFB98C' : (f + i) % 3 ? '#8F9DA3' : '#A9B5BA';
      g.fillRect(16 + i * 48, 14 + f * 64, 32, 34);
    }
  });
  const house = (x: number, z: number, w: number, h: number, d: number, tone = '#F4F6F6') => {
    const side = keep(new THREE.MeshStandardMaterial({ map: facade(Math.max(2, Math.round(h / 2.2)), tone), roughness: 0.8 }));
    block([side, side, M.pale, M.pale, side, side], x, z, w, h, d);
    block(M.white, x, z, w + 0.3, 0.35, d + 0.3, h);
    block(M.grey, x - w * 0.2, z + d * 0.15, w * 0.3, 0.9, d * 0.25, h + 0.35);
  };
  house(-15, 20 - 9, 8, 9, 7);
  house(25, 12, 9, 12, 9, '#E9EDEE');
  house(-2, 46, 10, 7, 9);
  house(20, 56, 12, 9, 9, '#E9EDEE');
  house(73, 14, 9, 17, 9);
  house(51, 13, 9, 14, 9, '#E9EDEE');
  house(28, -9, 9, 8, 8);
  house(-15, -38, 9, 10, 9);
  house(-36, 9, 9, 12, 9, '#E9EDEE');
  house(-34, -24, 9, 6, 9);
  house(80, 42, 10, 11, 12);
  house(2, -52, 14, 8, 9, '#E9EDEE');

  // hangar to fly through, along X
  for (const s of [-1, 1]) block(M.white, 44, 38 + s * 5.4, 18, 8.6, 0.6);
  block(M.pale, 44, 38, 18.6, 0.5, 11.6, 8.6);
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) block(M.orange, 36 + i * 5.33, 38 + s * 5, 0.35, 8.6, 0.25);
  for (const x of [35, 53]) block(M.ink, x, 38, 0.4, 0.5, 11, 8.1);

  // crane above gate 6
  const beam = (x: number, y: number, z: number, w: number, h: number, d: number) => block(M.orange, x, z, w, h, d, y);
  block(M.pale, 55, -27, 4, 1, 4);
  beam(55, 1, -27, 1, 17, 1);
  beam(47, 16, -27, 26, 0.8, 0.8);
  block(M.grey, 62, -27, 3, 2.2, 1.8, 13.9);
  block(M.white, 55, -25.6, 1.6, 1.8, 1.8, 14.2);
  const rope = mesh(cube, M.ink, 38, 12.6, -27);
  rope.scale.set(0.06, 7, 0.06);
  block(M.ink, 38, -27, 1.8, 1, 1.2, 8.1);

  // container alley around gate 7
  const box = [M.orange, M.ink, M.white, M.grey];
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) {
    block(box[(i + (s > 0 ? 1 : 0)) % 4], 10.5 + i * 6.4, -22.5 + s * 4.6, 6.1, 2.6, 2.5);
    if ((i + s) % 3) block(box[(i + 2) % 4], 10.5 + i * 6.4, -22.5 + s * 4.6, 6.1, 2.6, 2.5, 2.62);
  }

  // solar field
  const panel = new THREE.InstancedMesh(cube, M.solar, 24);
  const m4 = new THREE.Matrix4();
  const tilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.5, 0, 0));
  for (let i = 0; i < 24; i++) panel.setMatrixAt(i, m4.compose(new THREE.Vector3(-33 + (i % 6) * 3.5, 0.9, 28 + Math.floor(i / 6) * 3.6), tilt, new THREE.Vector3(3.2, 0.08, 2)));
  panel.castShadow = panel.receiveShadow = true;
  scene.add(panel);

  // wind turbines
  const pole = keep(new THREE.CylinderGeometry(0.28, 0.6, 24, 14));
  const blade = keep(new THREE.ConeGeometry(0.5, 10, 5));
  for (const [x, z] of [[-52, 30], [-58, -22], [88, -22]]) {
    mesh(pole, M.white, x, 12, z);
    wall(x, z, 1.2, 24, 1.2);
    const hub = new THREE.Group();
    hub.position.set(x, 24, z + 0.9);
    for (let i = 0; i < 3; i++) {
      const arm = new THREE.Group();
      arm.rotation.z = (i * Math.PI * 2) / 3;
      mesh(blade, M.white, 0, 5, 0, arm).scale.z = 0.25;
      hub.add(arm);
    }
    scene.add(hub);
    spins.push({ o: hub, axis: 'z', speed: 0.9 });
  }

  // gates: each looks along the way from the one before to the one after
  const torus = keep(new THREE.TorusGeometry(RING + 0.16, 0.16, 14, light ? 40 : 64));
  const stand = keep(new THREE.CylinderGeometry(0.07, 0.1, 1, 10));
  const pts = COURSE.map((p) => new THREE.Vector3(...p));
  const gates: Gate[] = pts.map((at, i) => {
    const dir = (pts[i + 1] ?? new THREE.Vector3()).clone().sub(pts[i - 1] ?? new THREE.Vector3());
    dir.y = 0;
    dir.normalize();
    const glow = keep(new THREE.MeshStandardMaterial({ color: '#F4F6F6', emissive: ORANGE, emissiveIntensity: 0, roughness: 0.4 }));
    const ring = mesh(torus, glow, at.x, at.y, at.z);
    ring.rotation.y = Math.atan2(dir.x, dir.z);
    const h = at.y - RING - 0.3;
    const leg = mesh(stand, M.grey, at.x, h / 2, at.z);
    leg.scale.y = h;
    return { at, dir, ring, glow };
  });

  // trees keep clear of the course and the buildings; always the same places
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const path = [new THREE.Vector3(), ...pts, new THREE.Vector3()];
  const seg = new THREE.Line3();
  const near = new THREE.Vector3();
  const spots: [number, number, number][] = [];
  for (let n = 0; n < 900 && spots.length < (light ? 70 : 130); n++) {
    const x = -75 + rnd() * 175;
    const z = -75 + rnd() * 155;
    const p = new THREE.Vector3(x, 0, z);
    let free = Math.abs(z - 22) > 5 && Math.abs(x - 38) > 5 && p.length() > 8;
    for (let i = 0; free && i < path.length - 1; i++) {
      seg.set(path[i].clone().setY(0), path[i + 1].clone().setY(0)).closestPointToPoint(p, true, near);
      free = near.distanceTo(p) > 5.5;
    }
    if (free) free = solid.every((b) => x < b.min.x - 2.5 || x > b.max.x + 2.5 || z < b.min.z - 2.5 || z > b.max.z + 2.5) && !(x < -12 && x > -38 && z > 25 && z < 42);
    if (free) spots.push([x, z, 0.8 + rnd() * 0.9]);
  }
  const crown = keep(new THREE.IcosahedronGeometry(1.35, 1));
  const stem = keep(new THREE.CylinderGeometry(0.14, 0.2, 1.8, 7));
  const [a, b, c] = [new THREE.InstancedMesh(crown, M.leaf, spots.length), new THREE.InstancedMesh(crown, M.leaf2, spots.length), new THREE.InstancedMesh(stem, M.trunk, spots.length)];
  const q = new THREE.Quaternion();
  spots.forEach(([x, z, s], i) => {
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), i);
    a.setMatrixAt(i, m4.compose(new THREE.Vector3(x, 2.5 * s, z), q, new THREE.Vector3(s, s * 1.15, s)));
    b.setMatrixAt(i, m4.compose(new THREE.Vector3(x + 0.35 * s, 3.6 * s, z + 0.2), q, new THREE.Vector3(s * 0.7, s * 0.75, s * 0.7)));
    c.setMatrixAt(i, m4.compose(new THREE.Vector3(x, 0.8 * s, z), q, new THREE.Vector3(s, s, s)));
    wall(x, z, 2.2 * s, 3.4 * s, 2.2 * s, 1 * s);
  });
  for (const o of [a, b, c]) {
    o.castShadow = o.receiveShadow = true;
    scene.add(o);
    trash.push(o);
  }
  trash.push(panel);

  // soft hills on the horizon
  const hill = keep(new THREE.IcosahedronGeometry(1, 2));
  const far = mat('#D5DDDD', 1);
  for (let i = 0; i < 16; i++) {
    const t = (i / 16) * Math.PI * 2;
    const o = mesh(hill, far, 15 + Math.cos(t) * 165, -4, 5 + Math.sin(t) * 165);
    o.scale.set(42 + (i % 3) * 12, 12 + ((i * 5) % 4) * 5, 42);
    o.castShadow = false;
  }
  return {
    solid,
    gates,
    move: (dt: number) => spins.forEach((s) => (s.o.rotation[s.axis] += s.speed * dt)),
    dispose: () => trash.forEach((x) => x.dispose()),
  };
}
