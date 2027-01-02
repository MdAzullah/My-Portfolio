import * as THREE from 'three';
import { Solids, Yard } from './build';
import { EDGE, ground, LAKE, makeLand, makeSky, nearRoad, noise, PLAIN, random, ROADS, SIZE, tile, type Light } from './land';

export type Place = { name: string; x: number; z: number; r: number };
/** Sights to find in free flight. */
export const PLACES: Place[] = [
  { name: 'Lake bridge', x: -150, z: 95, r: 34 }, { name: 'Lighthouse', x: -214, z: 128, r: 24 }, { name: 'Town square', x: 140, z: 66, r: 24 }, { name: 'Radio tower', x: 20, z: 205, r: 26 },
  { name: 'Red barn', x: 108, z: -128, r: 26 }, { name: 'Container yard', x: -104, z: -132, r: 28 }, { name: 'Wind park', x: 258, z: 60, r: 46 }, { name: 'Solar farm', x: -48, z: -176, r: 26 },
];
/** Where parcels go, people get lost and things need inspecting. Heights are added when a mission starts. */
export const SPOTS = {
  depot: [-70, -92], yards: [[168, 96], [74, -152], [-204, 122], [112, 30], [-22, 198]],
  lost: [[-262, 20], [-236, -150], [-120, -236], [30, -262], [188, -226], [272, -130], [224, 190], [110, 252], [-60, 262], [-240, 232], [-40, 96], [290, 120]],
} as const;
export const TURBINES: [number, number][] = [[236, 4], [262, 62], [284, 118], [250, -84], [286, -26]];

const WALLS = ['#E8DFCB', '#F1EBDD', '#D9C3A0', '#C98F6B', '#DDD6C8', '#E6CF9E', '#B9C4C6', '#CFA98A'];
const ROOFS = ['#9C4A32', '#B05A3A', '#7E3F2E', '#565B60', '#6B5347', '#A4583F'];
const BOXES = ['#C8452E', '#2F6DA3', '#3D7F5C', '#E0A030', '#8A8F93', '#A33F5A', '#3A4A58', '#D9D4C8'];

export function buildWorld(scene: THREE.Scene, renderer: THREE.WebGLRenderer, light: Light, fine: boolean) {
  const trash: { dispose: () => void }[] = [];
  const keep = <T extends { dispose: () => void }>(x: T) => (trash.push(x), x);
  const sky = makeSky(renderer, scene, light, fine);
  const land = makeLand(scene);
  const solids = new Solids();
  const rnd = random(11);
  const pick = <T,>(a: readonly T[]) => a[Math.floor(rnd() * a.length) % a.length];
  const evening = light === 'evening';

  // ---- surfaces
  const rough = (base: number, spread: number, k = 1) => keep(tile(128, (x, y) => {
    const v = base + (noise(x / 3, y / 3 * k) - 0.5) * spread + (noise(x, y) - 0.5) * spread * 0.7;
    return [v, v, v];
  }));
  const plaster = rough(236, 26);
  const shingle = keep(tile(128, (x, y) => {
    const row = Math.floor(y / 8);
    const v = 205 + noise(Math.floor((x + (row % 2) * 6) / 12) * 9, row * 5) * 50 - (y % 8 < 2 ? 60 : 0) - ((x + (row % 2) * 6) % 12 < 1 ? 35 : 0);
    return [v, v, v];
  }));
  shingle.repeat.set(3, 3);
  const ribs = keep(tile(64, (x) => {
    const v = 205 + Math.sin((x / 64) * Math.PI * 16) * 45;
    return [v, v, v];
  }));
  const glassy = (w: number, h: number, hue: [number, number, number]) => keep(tile(128, (x, y) => {
    const [i, j] = [Math.floor((x / 128) * w), Math.floor((y / 128) * h)];
    const [u, v] = [((x / 128) * w) % 1, ((y / 128) * h) % 1];
    if (u < 0.16 || v < 0.22) return hue;
    const n = noise(i * 7.7, j * 5.3);
    return evening && n > 0.52 ? [255, 205 + n * 30, 130] : [52 + n * 50, 74 + n * 56, 92 + n * 60];
  }));
  const std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, ...o });
  const front = (w: number, h: number, hue: [number, number, number]) => {
    const map = glassy(w, h, hue);
    return std({ map, roughness: 0.45, metalness: 0.1, ...(evening ? { emissiveMap: map, emissive: '#FFB060', emissiveIntensity: 0.28 } : {}) });
  };
  const yard = new Yard({
    wall: std({ map: plaster }), roof: std({ map: shingle, roughness: 0.95 }), metal: std({ roughness: 0.45, metalness: 0.55 }), paint: std({ roughness: 0.55 }), ribs: std({ map: ribs, roughness: 0.55, metalness: 0.25 }),
    glass: std({ roughness: 0.08, metalness: 0.5, ...(evening ? { emissive: '#FFB45E', emissiveIntensity: 0.55 } : {}) }), solar: std({ roughness: 0.16, metalness: 0.7 }),
    officeA: front(4, 4, [214, 208, 196]), officeB: front(5, 5, [150, 96, 74]), officeC: front(4, 4, [120, 132, 140]),
  }, solids);
  const on = (x: number, z: number) => ground(x, z);

  // ---- roads
  const asphalt = keep(tile(128, (x, y) => {
    const line = x > 61 && x < 67 && y < 74;
    const side = x < 5 || x > 122;
    const v = 78 + noise(x, y) * 34 + noise(x / 9, y / 9) * 16;
    return line || side ? [216, 214, 204] : [v, v, v + 3];
  }));
  const tar = keep(new THREE.MeshStandardMaterial({ map: asphalt, roughness: 0.92, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  for (const [a, b, c, d] of ROADS) {
    const len = Math.hypot(c - a, d - b);
    const n = Math.ceil(len / 4);
    const g = keep(new THREE.PlaneGeometry(7, len, 1, n).rotateX(-Math.PI / 2));
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setY(i, (uv.getY(i) * len) / 7);
    const o = new THREE.Mesh(g, tar);
    o.rotation.y = Math.atan2(c - a, d - b);
    o.position.set((a + c) / 2, 0, (b + d) / 2);
    o.updateMatrix();
    const inv = o.matrix.clone().invert();
    const v = new THREE.Vector3();
    for (let i = 0; i < g.attributes.position.count; i++) {
      v.fromBufferAttribute(g.attributes.position, i).applyMatrix4(o.matrix);
      const lake = Math.hypot((v.x - LAKE.x) / LAKE.rx, (v.z - LAKE.z) / LAKE.rz) < 1.35 && v.x < -140;
      v.y = (lake ? Math.max(PLAIN, on(v.x, v.z)) : Math.max(on(v.x, v.z), on(v.x + 2, v.z), on(v.x - 2, v.z))) + 0.09;
      v.applyMatrix4(inv);
      g.attributes.position.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    o.receiveShadow = true;
    scene.add(o);
  }

  // ---- bridge over the lake, along Z
  const bx = LAKE.x;
  yard.wall('wall', '#A9A59B', bx, PLAIN - 1, 95, 9, 1, 172);
  for (const s of [-1, 1]) {
    yard.wall('metal', '#C24A32', bx + s * 4.6, PLAIN, 95, 0.25, 1.1, 172);
    for (const z of [55, 135]) {
      yard.wall('metal', '#C24A32', bx + s * 5.4, -7, z, 1.3, 41, 1.8);
      for (let i = -9; i <= 9; i++) if (i) yard.bar('metal', '#D9DDDF', [bx + s * 5.2, 33 - Math.abs(i) * 0.4, z], [bx + s * 4.9, PLAIN, z + i * 4.2], 0.12);
    }
  }
  for (const z of [55, 135]) for (const y of [16, 32]) yard.wall('metal', '#C24A32', bx, y, z, 10.4, 1.4, 1.3);

  // ---- lighthouse and pier
  const [lx, lz] = [-226, 138];
  const ly = on(lx, lz);
  for (let i = 0; i < 5; i++) yard.put('wall', 'pipe', i % 2 ? '#C8402E' : '#F2EEE6', lx, ly + i * 4, lz, 5.2 - i * 0.55, 4, 5.2 - i * 0.55);
  solids.box(lx, ly, lz, 4.4, 24, 4.4);
  yard.put('metal', 'pipe', '#3B4247', lx, ly + 20, lz, 4.2, 0.4, 4.2);
  yard.put('glass', 'pipe', '#FFE9B8', lx, ly + 20.4, lz, 2.2, 2.2, 2.2);
  yard.put('metal', 'cone', '#8E2F22', lx, ly + 22.6, lz, 3, 1.8, 3);
  for (let i = 0; i < 9; i++) yard.put('wall', 'box', '#8B7355', -212 + i * 2.6, 0.9, 120, 2.5, 0.2, 2.4);

  // ---- houses
  const house = (x: number, z: number, w: number, d: number, floors: number, turn: boolean) => {
    const y = on(x, z) - 0.3;
    const h = floors * 2.9 + 0.5;
    const [W, D] = turn ? [d, w] : [w, d];
    const body = pick(WALLS);
    yard.wall('wall', body, x, y, z, W, h, D);
    const top = pick(ROOFS);
    yard.put('roof', 'roof', top, x, y + h - 0.05, z, w + 0.9, w * 0.42, d + 0.9, turn ? Math.PI / 2 : 0);
    solids.box(x, y + h, z, W * 0.6, w * 0.34, D * 0.9);
    yard.wall('wall', '#8D5B48', x + W * 0.22, y + h, z + D * 0.2, 0.7, w * 0.5, 0.7);
    for (let f = 0; f < floors; f++) for (const s of [-1, 1]) {
      const n = Math.max(2, Math.floor(D / 2.8));
      for (let i = 0; i < n; i++) yard.put('glass', 'box', '#5B7485', x + s * (W / 2 + 0.01), y + 1.2 + f * 2.9, z - D / 2 + ((i + 0.5) * D) / n, 0.08, 1.3, 1.05);
      const m = Math.max(2, Math.floor(W / 2.8));
      for (let i = 0; i < m; i++) yard.put('glass', 'box', '#5B7485', x - W / 2 + ((i + 0.5) * W) / m, y + 1.2 + f * 2.9, z + s * (D / 2 + 0.01), 1.05, 1.3, 0.08);
    }
    yard.put('paint', 'box', '#5A4030', x + W * 0.08, y + 0.3, z + D / 2 + 0.02, 1.1, 2.1, 0.1);
  };
  const tower = (x: number, z: number, w: number, h: number, d: number, kind: string) => {
    const y = on(x, z) - 0.3;
    yard.wall(kind, '#FFFFFF', x, y, z, w, h, d, [Math.round(w / 9), Math.round(h / 12)]);
    yard.wall('wall', '#B9B6AE', x, y + h, z, w + 0.5, 0.7, d + 0.5);
    yard.wall('metal', '#9AA2A6', x - w * 0.2, y + h + 0.7, z + d * 0.15, w * 0.3, 1.6, d * 0.25);
    yard.put('metal', 'pipe', '#C5CACC', x + w * 0.25, y + h + 0.7, z - d * 0.2, 1.2, 1.1, 1.2);
  };
  for (const [x, z, w, h, d, k] of [[118, 88, 15, 34, 14, 'officeC'], [162, 52, 14, 27, 16, 'officeA'], [118, 48, 13, 22, 13, 'officeB'], [166, 84, 16, 42, 15, 'officeC'], [140, 100, 20, 16, 12, 'officeA'], [184, 66, 13, 24, 13, 'officeB'], [140, 32, 18, 14, 12, 'officeB'], [96, 70, 12, 19, 13, 'officeA'], [188, 40, 12, 17, 14, 'officeA'], [102, 108, 13, 14, 13, 'officeB']] as const) tower(x, z, w, h, d, k);
  // town square with church and fountain
  yard.put('wall', 'box', '#C9BFA9', 140, on(140, 66) - 0.25, 66, 30, 0.32, 26);
  yard.put('wall', 'pipe', '#B5B0A4', 134, on(134, 66), 66, 5, 0.7, 5);
  yard.put('glass', 'pipe', '#6FA3B5', 134, on(134, 66) + 0.5, 66, 4.3, 0.25, 4.3);
  yard.wall('wall', '#EFE8D8', 149, on(149, 62), 64, 7, 8, 12);
  yard.put('roof', 'roof', '#7E3F2E', 149, on(149, 62) + 8, 64, 8, 5, 12.6);
  yard.wall('wall', '#EFE8D8', 149, on(149, 62), 72.4, 5, 15, 5);
  yard.put('metal', 'cone', '#4E7A6B', 149, on(149, 62) + 15, 72.4, 6.6, 9, 6.6);
  for (let i = 0; i < 260 && i >= 0; i++) {
    const a = rnd() * Math.PI * 2;
    const r = 58 + rnd() * 46;
    const [x, z] = [142 + Math.cos(a) * r, 62 + Math.sin(a) * r * 0.9];
    if (Math.hypot(x, z) < 52 || nearRoad(x, z) < 12 || !solids.free(x, z, 8.5) || Math.abs(on(x + 5, z) - on(x - 5, z)) > 2.5) continue;
    house(x, z, 6.5 + rnd() * 2.5, 8 + rnd() * 4, rnd() > 0.45 ? 2 : 1, rnd() > 0.5);
  }

  // ---- farm
  yard.wall('ribs', '#9E2B20', 108, on(108, -128) - 0.3, -128, 13, 6.4, 20);
  yard.put('roof', 'roof', '#5B5F63', 108, on(108, -128) + 6, -128, 14.4, 5.6, 21);
  solids.box(108, on(108, -128) + 6, -128, 8, 4.5, 19);
  for (const s of [-1, 1]) yard.put('paint', 'box', '#F2EEE6', 108 + s * 1.6, on(108, -128), -117.9, 0.3, 4.4, 0.2);
  for (const [x, z] of [[123, -136], [129, -136], [126, -130]]) {
    yard.put('metal', 'pipe', '#C3CACD', x, on(x, z) - 0.2, z, 5, 13, 5);
    yard.put('metal', 'dome', '#AEB6BA', x, on(x, z) + 12.8, z, 5, 2.2, 5);
    solids.box(x, on(x, z), z, 4.6, 15, 4.6);
  }
  house(88, -108, 8, 11, 2, true);
  const crop = (x: number, z: number, w: number, d: number, a: string, b: string) => {
    const t = keep(tile(64, (i, j) => {
      const q = new THREE.Color(Math.floor(i / 8) % 2 ? a : b).convertLinearToSRGB();
      const n = 0.85 + noise(i, j) * 0.3;
      return [q.r * 255 * n, q.g * 255 * n, q.b * 255 * n];
    }));
    t.repeat.set(w / 7, d / 7);
    const g = keep(new THREE.PlaneGeometry(w, d, Math.ceil(w / 4), Math.ceil(d / 4)).rotateX(-Math.PI / 2));
    for (let i = 0; i < g.attributes.position.count; i++) g.attributes.position.setY(i, on(g.attributes.position.getX(i) + x, g.attributes.position.getZ(i) + z) + 0.16);
    g.computeVertexNormals();
    const o = new THREE.Mesh(g, keep(new THREE.MeshStandardMaterial({ map: t, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })));
    o.position.set(x, 0, z);
    o.receiveShadow = true;
    scene.add(o);
  };
  crop(104, -178, 58, 34, '#D8B24A', '#C79B38');
  crop(160, -118, 42, 58, '#5E9A3C', '#3F7A2C');
  crop(150, -176, 30, 36, '#8DB04A', '#6E5A3A');
  crop(98, -80, 40, 42, '#7A5C3C', '#64492F');
  for (let i = 0; i < 14; i++) yard.put('wall', 'pipe', '#CDA850', 84 + (i % 7) * 7 + rnd() * 2, on(104, -178) + 0.7, -170 - Math.floor(i / 7) * 13, 1.5, 1.6, 1.5, rnd() * 3, [Math.PI / 2, 0]);

  // ---- industry: containers, crane, tanks, halls, solar
  for (let i = 0; i < 7; i++) for (let j = 0; j < 4; j++) {
    const n = Math.floor(rnd() * 3.4);
    for (let k = 0; k < n; k++) yard.wall('ribs', pick(BOXES), -132 + i * 7.4, on(-110, -136) + k * 2.62, -152 + j * 9, 6.1, 2.6, 2.5, [3, 1]);
  }
  const cy = on(-84, -134);
  for (const s of [-1, 1]) for (const t of [-1, 1]) yard.wall('metal', '#E8A020', -80 + s * 5, cy, -138 + t * 12, 0.9, 22, 0.9);
  for (const t of [-1, 1]) yard.wall('metal', '#E8A020', -80, cy + 21, -138 + t * 12, 11, 1, 1);
  yard.wall('metal', '#E8A020', -96, cy + 22, -138, 64, 1.5, 3);
  yard.bar('metal', '#2C3236', [-108, cy + 22, -138], [-108, cy + 11, -138], 0.15);
  yard.wall('ribs', '#2F6DA3', -108, cy + 8.4, -138, 6.1, 2.6, 2.5, [3, 1]);
  for (const [x, z] of [[-128, -104], [-116, -104], [-128, -92]]) {
    yard.put('metal', 'pipe', '#E4E3DC', x, on(x, z) - 0.2, z, 9.5, 8, 9.5);
    yard.put('metal', 'dome', '#D5D5CE', x, on(x, z) + 7.8, z, 9.5, 1.3, 9.5);
    solids.box(x, on(x, z), z, 8.4, 9, 8.4);
  }
  yard.wall('ribs', '#8FA3AD', -92, on(-92, -100), -100, 18, 9, 22, [8, 1]);
  yard.put('ribs', 'roof', '#6E7F88', -92, on(-92, -100) + 9, -100, 19, 2.6, 23, 0, [0, 0], [8, 1]);
  for (let i = 0; i < 9; i++) for (let j = 0; j < 5; j++) {
    const [x, z] = [-66 + i * 4.6, -188 + j * 6];
    yard.put('solar', 'box', '#16263F', x, on(x, z) + 1.1, z, 4.3, 0.1, 3, 0, [-0.5, 0]);
    yard.put('metal', 'box', '#9AA2A6', x, on(x, z) - 0.5, z, 0.15, 1.7, 0.15);
  }

  // ---- base: pad, hangar, tower, windsock, runway
  const top = keep(tile(512, (x, y) => {
    const r = Math.hypot(x - 256, y - 256);
    const n = 0.92 + noise(x / 4, y / 4) * 0.16;
    const H = (Math.abs(Math.abs(x - 256) - 78) < 22 && Math.abs(y - 256) < 112) || (Math.abs(y - 256) < 21 && Math.abs(x - 256) < 78);
    const q = (r > 212 && r < 244 ? [240, 100, 24] : (r > 190 && r < 199) || H ? [238, 238, 232] : [58, 64, 68]) as [number, number, number];
    return [q[0] * n, q[1] * n, q[2] * n];
  }));
  const side = keep(new THREE.MeshStandardMaterial({ color: '#8A9195', roughness: 0.6, metalness: 0.4 }));
  const deck = new THREE.Mesh(keep(new THREE.CylinderGeometry(3.4, 3.5, 0.3, 64)), [side, keep(new THREE.MeshStandardMaterial({ map: top, roughness: 0.8 })), side]);
  deck.position.set(0, PLAIN + 0.15, 0);
  deck.rotation.y = Math.PI / 2;
  deck.castShadow = deck.receiveShadow = true;
  scene.add(deck);
  yard.put('wall', 'box', '#A8A79F', 0, PLAIN - 0.2, 2, 30, 0.26, 26);
  const shell = (x: number, z: number, color: string) => {
    yard.put('ribs', 'hall', color, x, PLAIN, z, 15, 7, 19, 0, [0, 0], [12, 1]);
    for (const s of [-1, 1]) solids.box(x + s * 6.6, PLAIN, z, 1.6, 4, 19);
    solids.box(x, PLAIN + 5.4, z, 11, 1.6, 19);
    yard.put('paint', 'box', '#2C3236', x, PLAIN, z + 9.55, 9, 4.8, 0.1);
    solids.box(x, PLAIN, z + 9.5, 13, 6, 0.6);
  };
  shell(-30, -2, '#B8C2C6');
  shell(-30, 22, '#C9A25A');
  yard.wall('wall', '#EAE6DB', 24, PLAIN, 26, 9, 4, 8);
  yard.wall('wall', '#EAE6DB', 25, PLAIN + 4, 26, 4, 7, 4);
  yard.put('glass', 'pipe', '#55748A', 25, PLAIN + 11, 26, 7, 2.6, 7);
  solids.box(25, PLAIN + 11, 26, 6, 3.4, 6);
  yard.put('metal', 'pipe', '#C8402E', 25, PLAIN + 13.6, 26, 7.6, 0.5, 7.6);
  const strip = keep(new THREE.MeshStandardMaterial({ map: asphalt.clone(), roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
  strip.map!.repeat.set(1, 9);
  keep(strip.map!);
  const run = new THREE.Mesh(keep(new THREE.PlaneGeometry(10, 84).rotateX(-Math.PI / 2)), strip);
  run.position.set(46, PLAIN + 0.1, 8);
  run.receiveShadow = true;
  scene.add(run);

  // ---- radio tower on the lookout hill
  const ry = on(20, 205);
  for (let i = 0; i < 9; i++) {
    const [a, b] = [2.6 - i * 0.26, 2.6 - (i + 1) * 0.26];
    const c = i % 2 ? '#F2EEE6' : '#C8402E';
    for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      yard.bar('metal', c, [20 + s * a, ry + i * 5, 205 + t * a], [20 + s * b, ry + i * 5 + 5, 205 + t * b], 0.24);
      yard.bar('metal', c, [20 + s * a, ry + i * 5, 205 + t * a], [20 - t * b, ry + i * 5 + 5, 205 + s * b], 0.13);
    }
  }
  solids.box(20, ry, 205, 3.4, 46, 3.4);
  yard.put('paint', 'dome', '#E8E8E4', 21.8, ry + 30, 205, 2.4, 0.9, 2.4, 0, [0, -Math.PI / 2]);

  // ---- power line along the main road
  const cables: number[] = [];
  let before: [number, number, number] | null = null;
  for (let x = -320; x <= 320; x += 64) {
    if (Math.abs(x - 64) < 20) continue;
    const z = -58;
    const y = on(x, z);
    for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) yard.bar('metal', '#8D979C', [x + s * 1.5, y, z + t * 1.5], [x, y + 21, z], 0.2);
    for (let i = 1; i < 6; i++) yard.put('metal', 'box', '#8D979C', x, y + i * 3.2, z, 3 - i * 0.46, 0.14, 3 - i * 0.46);
    yard.wall('metal', '#8D979C', x, y + 17.5, z, 0.3, 0.3, 9);
    solids.box(x, y, z, 1.6, 21, 1.6);
    if (before) for (const s of [-4.2, 4.2]) for (let i = 0; i < 12; i++) for (const q of [i / 12, (i + 1) / 12]) cables.push(before[0] + (x - before[0]) * q, before[1] + (y + 17.4 - before[1]) * q - Math.sin(q * Math.PI) * 2.6, z + s);
    before = [x, y + 17.4, z];
  }
  const lines = new THREE.LineSegments(keep(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(cables, 3))), keep(new THREE.LineBasicMaterial({ color: '#39424A' })));
  scene.add(lines);
  yard.finish(scene);
  trash.push(yard);

  // ---- wind turbines
  const white = keep(new THREE.MeshStandardMaterial({ color: '#EEF0F0', roughness: 0.5 }));
  const pole = keep(new THREE.CylinderGeometry(0.75, 1.6, 52, 20).translate(0, 26, 0));
  const nose = keep(new THREE.BoxGeometry(2.2, 2.4, 6));
  const wing = keep(new THREE.BoxGeometry(1.9, 24, 0.3, 1, 8, 1).translate(0, 12.6, 0));
  for (let i = 0; i < wing.attributes.position.count; i++) wing.attributes.position.setX(i, wing.attributes.position.getX(i) * (1.15 - wing.attributes.position.getY(i) / 30));
  wing.computeVertexNormals();
  const rotors: THREE.Group[] = [];
  for (const [x, z] of TURBINES) {
    const y = on(x, z);
    const hub = new THREE.Group();
    hub.position.set(x, y + 52.5, z - 3.4);
    for (let i = 0; i < 3; i++) {
      const b = new THREE.Mesh(wing, white);
      b.rotation.z = (i * Math.PI * 2) / 3;
      b.castShadow = true;
      hub.add(b);
    }
    const [p, n] = [new THREE.Mesh(pole, white), new THREE.Mesh(nose, white)];
    p.position.set(x, y, z);
    n.position.set(x, y + 52.5, z);
    p.castShadow = n.castShadow = true;
    scene.add(p, n, hub);
    rotors.push(hub);
    solids.box(x, y, z, 2.6, 54, 2.6);
  }

  // ---- forest: pines on the hills, broad trees lower down
  const shade = (g: THREE.BufferGeometry, low: string, high: string, rough_ = 0, heart?: THREE.Vector3) => {
    const q = g.index ? g.toNonIndexed() : g;
    const nor = q.attributes.normal;
    const pos = q.attributes.position;
    q.computeBoundingBox();
    const { min, max } = q.boundingBox!;
    const [a, b, c] = [new THREE.Color(low), new THREE.Color(high), new THREE.Color()];
    const col = new Float32Array(pos.count * 3);
    const h = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      const [x, y, z] = [pos.getX(i), pos.getY(i), pos.getZ(i)];
      const k = (noise(x * 2.3 + 9, z * 2.3 + y * 2.1) - 0.5) * rough_;
      if (heart) {
        // a leafy ball: soft light all around it, bumps towards its own middle
        h.set(x, y, z).sub(heart);
        pos.setXYZ(i, heart.x + h.x * (1 + k), heart.y + h.y * (1 + k), heart.z + h.z * (1 + k));
        h.normalize();
        nor.setXYZ(i, h.x, h.y, h.z);
      } else pos.setXYZ(i, x * (1 + k), y, z * (1 + k));
      c.copy(a).lerp(b, THREE.MathUtils.clamp((y - min.y) / (max.y - min.y) + (noise(x * 5, z * 5 + y * 4) - 0.5) * 0.5, 0, 1)).toArray(col, i * 3);
    }
    q.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return q;
  };
  const join = (...gs: THREE.BufferGeometry[]) => {
    const g = new THREE.BufferGeometry();
    for (const k of ['position', 'normal', 'color']) g.setAttribute(k, new THREE.Float32BufferAttribute(gs.flatMap((q) => [...q.attributes[k].array]), 3));
    return keep(g);
  };
  const stem = (r: number, h: number) => shade(new THREE.CylinderGeometry(r * 0.7, r, h, 7).translate(0, h / 2, 0), '#4A3A2C', '#6A5440');
  const pine = join(stem(0.22, 2), ...[0, 1, 2, 3].map((i) => shade(new THREE.ConeGeometry(2 - i * 0.42, 2.7 - i * 0.2, 12, 3).translate(0, 2.5 + i * 1.5, 0), '#1E3A22', '#4B7138', 0.5)));
  const broad = join(stem(0.26, 2.6), ...[[0, 4.1, 0, 1.75], [1.05, 3.5, 0.3, 1.25], [-0.9, 3.7, -0.5, 1.3], [0.1, 5.2, 0.2, 1.2], [-0.2, 3.5, 1, 1.15]].map(([x, y, z, r]) => shade(new THREE.IcosahedronGeometry(r, fine ? 2 : 1).translate(x, y, z), '#33522A', '#86A84E', 0.42, new THREE.Vector3(x, y, z))));
  const leaf = keep(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }));
  // leaves: fine light and dark spots, fixed to the tree
  leaf.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLeaf;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLeaf = position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vLeaf;
        float h3( vec3 p ) { return fract( sin( dot( p, vec3( 127.1, 311.7, 74.7 ) ) ) * 43758.5453 ); }
        float n3( vec3 p ) { vec3 i = floor( p ), f = fract( p ); f = f * f * ( 3. - 2. * f );
          return mix( mix( mix( h3( i ), h3( i + vec3( 1, 0, 0 ) ), f.x ), mix( h3( i + vec3( 0, 1, 0 ) ), h3( i + vec3( 1, 1, 0 ) ), f.x ), f.y ), mix( mix( h3( i + vec3( 0, 0, 1 ) ), h3( i + vec3( 1, 0, 1 ) ), f.x ), mix( h3( i + vec3( 0, 1, 1 ) ), h3( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z ); }`)
      .replace('#include <color_fragment>', '#include <color_fragment>\n float lf = n3( vLeaf * 5. ) * .6 + n3( vLeaf * 13. ) * .4; diffuseColor.rgb *= .42 + lf * 1.2;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = normalize( normal + ( vec3( n3( vLeaf * 7. ), n3( vLeaf * 7. + 9. ), n3( vLeaf * 7. + 21. ) ) - .5 ) * 1.1 );');
  };
  const spots: { x: number; z: number; s: number; p: boolean; w: THREE.Color }[] = [];
  const want = fine ? 3400 : 1300;
  for (let i = 0; i < 26000 && spots.length < want; i++) {
    const [x, z] = [(rnd() - 0.5) * (SIZE - 30), (rnd() - 0.5) * (SIZE - 30)];
    const y = on(x, z);
    const thick = noise(x / 46 + 20, z / 46 + 5);
    if (y < 1.4 || nearRoad(x, z) < 8 || Math.hypot(x, z) < 46 || rnd() > (thick - 0.36) * 2.4 || (x > 34 && x < 58 && Math.abs(z) < 60)) continue;
    if (x > 66 && x < 186 && z > -205 && z < -58) continue; // fields
    if (!solids.free(x, z, 3.2)) continue;
    if (Math.hypot(on(x + 2, z) - y, on(x, z + 2) - y) > 2.4) continue;
    if (SPOTS.yards.some(([a, b]) => Math.hypot(a - x, b - z) < 9) || SPOTS.lost.some(([a, b]) => Math.hypot(a - x, b - z) < 7) || Math.hypot(x - SPOTS.depot[0], z - SPOTS.depot[1]) < 10) continue;
    const p = rnd() < THREE.MathUtils.clamp((y - 6) / 16, 0.08, 0.92);
    const s = (p ? 1.1 : 1) * (0.75 + rnd() * 0.75);
    const w = new THREE.Color().setHSL(0.22 + (rnd() - 0.5) * 0.07, 0.1, 0.86 + rnd() * 0.14);
    if (!p && rnd() > 0.93) w.set(pick(['#F0A04A', '#E8C050', '#D9764A']));
    spots.push({ x, z, s, p, w });
    solids.box(x, y, z, (p ? 2.2 : 3) * s, (p ? 7.4 : 5.6) * s, (p ? 2.2 : 3) * s);
  }
  const cells = new Map<string, typeof spots>();
  for (const t of spots) {
    const k = `${t.p}|${Math.floor(t.x / 200)}|${Math.floor(t.z / 200)}`;
    cells.set(k, [...(cells.get(k) ?? []), t]);
  }
  const m4 = new THREE.Matrix4();
  const q4 = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  for (const list of cells.values()) {
    const o = keep(new THREE.InstancedMesh(list[0].p ? pine : broad, leaf, list.length));
    list.forEach((t, i) => {
      o.setMatrixAt(i, m4.compose(new THREE.Vector3(t.x, on(t.x, t.z) - 0.15, t.z), q4.setFromAxisAngle(up, t.x * 7), new THREE.Vector3(t.s, t.s * (0.9 + (t.x % 1) * 0.2), t.s)));
      o.setColorAt(i, t.w);
    });
    o.castShadow = o.receiveShadow = true;
    o.computeBoundingSphere();
    scene.add(o);
  }

  // ---- life: cars, birds, boats, windsock
  const merged = (parts: [THREE.BufferGeometry, string][]) => join(...parts.map(([g, c]) => shade(g, c, c)));
  const car = merged([[new THREE.BoxGeometry(1.9, 0.75, 4.3).translate(0, 0.75, 0), '#FFFFFF'], [new THREE.BoxGeometry(1.65, 0.62, 2.2).translate(0, 1.4, -0.2), '#26323A'], ...[-1, 1].flatMap((s) => [-1.35, 1.35].map((z): [THREE.BufferGeometry, string] => [new THREE.CylinderGeometry(0.36, 0.36, 0.25, 12).rotateZ(Math.PI / 2).translate(s * 0.88, 0.36, z), '#15181A']))]);
  const shiny = keep(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.3 }));
  const CARS = 14;
  const cars = keep(new THREE.InstancedMesh(car, shiny, CARS));
  const routes = Array.from({ length: CARS }, (_, i) => ({ road: ROADS[i % 3], at: rnd(), v: (9 + rnd() * 6) * (i % 2 ? 1 : -1) }));
  routes.forEach((_, i) => cars.setColorAt(i, new THREE.Color(pick(['#C8402E', '#2F6DA3', '#E9E9E4', '#3A4A58', '#E0A030', '#6E7A80', '#3D7F5C']))));
  cars.castShadow = true;
  cars.frustumCulled = false;
  scene.add(cars);
  const wingG = keep(new THREE.BufferGeometry());
  wingG.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.35, 0, 0, -0.35, 1.1, 0.35, -0.1, 0, 0, -0.35, 0, 0, 0.35, -1.1, 0.35, -0.1], 3));
  wingG.computeVertexNormals();
  const birds = keep(new THREE.InstancedMesh(wingG, keep(new THREE.MeshBasicMaterial({ color: '#2B3238', side: THREE.DoubleSide })), 22));
  birds.frustumCulled = false;
  scene.add(birds);
  const hull = merged([[new THREE.ConeGeometry(0.9, 5, 4).rotateX(Math.PI / 2).scale(1, 0.55, 1).translate(0, 0.1, 0), '#F2EEE6'], [new THREE.CylinderGeometry(0.06, 0.08, 6.4, 6).translate(0, 3.2, 0.2), '#8B7355'], [new THREE.ConeGeometry(1.5, 5, 3).scale(0.06, 1, 1).translate(0.05, 3.6, -0.8), '#FFFFFF']]);
  const boats = keep(new THREE.InstancedMesh(hull, shiny, 5));
  boats.castShadow = true;
  boats.frustumCulled = false;
  scene.add(boats);
  const sock = new THREE.Group();
  sock.position.set(14, PLAIN + 6, 16);
  const cloth = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.45, 0.22, 2.6, 14, 1, true).rotateX(Math.PI / 2).translate(0, 0, 1.3)), keep(new THREE.MeshStandardMaterial({ color: '#F06A18', side: THREE.DoubleSide, roughness: 0.8 })));
  sock.add(cloth);
  const mast = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.06, 0.09, 6, 8)), side);
  mast.position.set(14, PLAIN + 3, 16);
  scene.add(sock, mast);

  return {
    sky, solids, ground: on,
    wind: new THREE.Vector3(),
    move(t: number, dt: number, wind: THREE.Vector3) {
      land.move(t);
      rotors.forEach((r, i) => (r.rotation.z += dt * (0.75 + i * 0.05 + wind.length() * 0.06)));
      routes.forEach((r, i) => {
        const [a, b, c, d] = r.road;
        const len = Math.hypot(c - a, d - b);
        r.at = (r.at + (r.v * dt) / len + 1) % 1;
        const dir = Math.sign(r.v);
        const [ux, uz] = [(c - a) / len, (d - b) / len];
        const x = a + (c - a) * r.at + uz * 1.7 * dir;
        const z = b + (d - b) * r.at - ux * 1.7 * dir;
        const y = Math.max(on(x, z), Math.abs(x + 150) < 6 ? PLAIN : -9) + 0.1;
        cars.setMatrixAt(i, m4.compose(new THREE.Vector3(x, y, z), q4.setFromAxisAngle(up, Math.atan2(ux * dir, uz * dir)), new THREE.Vector3(1, 1, 1)));
      });
      cars.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < 22; i++) {
        const a = t * 0.16 + i * 0.13 + (i % 2) * 2.6;
        const r = 42 + (i % 5) * 4;
        const [x, z] = [(i % 2 ? LAKE.x : 30) + Math.cos(a) * r, (i % 2 ? LAKE.z : 120) + Math.sin(a) * r];
        birds.setMatrixAt(i, m4.compose(new THREE.Vector3(x, 30 + (i % 7) * 1.4 + Math.sin(t + i) * 1.5, z), q4.setFromAxisAngle(up, -a), new THREE.Vector3(1, Math.sin(t * 8 + i * 1.7) * 1.6, 1)));
      }
      birds.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < 5; i++) {
        const a = t * 0.02 + i * 1.3;
        boats.setMatrixAt(i, m4.compose(new THREE.Vector3(LAKE.x + (i % 2 ? 34 : -36) + Math.cos(a) * 12, 0.1 + Math.sin(t * 1.3 + i) * 0.08, LAKE.z - 12 + Math.sin(a) * 30), q4.setFromAxisAngle(up, -a), new THREE.Vector3(1, 1, 1)));
      }
      boats.instanceMatrix.needsUpdate = true;
      const gust = wind.length();
      sock.rotation.set(Math.max(0, 1.2 - gust * 0.3) + Math.sin(t * 7) * 0.05, Math.atan2(wind.x, wind.z), 0, 'YXZ');
    },
    dispose() {
      sky.dispose();
      land.dispose();
      trash.forEach((x) => x.dispose());
    },
  };
}
export type World = ReturnType<typeof buildWorld>;
export { EDGE };
