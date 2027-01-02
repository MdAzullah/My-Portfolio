import * as THREE from 'three';

/** Something one can hit: a box along the axes. */
export type Solid = { min: THREE.Vector3; max: THREE.Vector3 };

const CELL = 16;
/** All solids, sorted by place, so only the near ones are looked at. */
export class Solids {
  private cells = new Map<string, Solid[]>();
  add(s: Solid) {
    for (let i = Math.floor(s.min.x / CELL); i <= Math.floor(s.max.x / CELL); i++) for (let j = Math.floor(s.min.z / CELL); j <= Math.floor(s.max.z / CELL); j++) {
      const k = `${i},${j}`;
      const list = this.cells.get(k);
      if (list) list.push(s);
      else this.cells.set(k, [s]);
    }
  }
  box(x: number, y: number, z: number, w: number, h: number, d: number) {
    this.add({ min: new THREE.Vector3(x - w / 2, y, z - d / 2), max: new THREE.Vector3(x + w / 2, y + h, z + d / 2) });
  }
  near(x: number, z: number, r: number) {
    const out = new Set<Solid>();
    for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++) this.cells.get(`${i},${j}`)?.forEach((s) => out.add(s));
    return out;
  }
  free(x: number, z: number, r: number) {
    for (const s of this.near(x, z, r)) if (x > s.min.x - r && x < s.max.x + r && z > s.min.z - r && z < s.max.z + r) return false;
    return true;
  }
}

const prism = () => {
  const g = new THREE.BufferGeometry();
  const [a, b, c, d, e, f] = [[-0.5, 0, -0.5], [0.5, 0, -0.5], [0, 1, -0.5], [-0.5, 0, 0.5], [0.5, 0, 0.5], [0, 1, 0.5]];
  g.setAttribute('position', new THREE.Float32BufferAttribute([...b, ...a, ...c, ...d, ...e, ...f, ...a, ...d, ...f, ...a, ...f, ...c, ...e, ...b, ...c, ...e, ...c, ...f], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0.5, 1, 0, 0, 1, 0, 0.5, 1, 0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], 2));
  g.computeVertexNormals();
  return g;
};
const plain = (g: THREE.BufferGeometry) => (g.index ? g.toNonIndexed() : g);
/** Unit shapes standing on 0, one metre high. */
export const SHAPE = {
  box: plain(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0)),
  roof: prism(),
  pipe: plain(new THREE.CylinderGeometry(0.5, 0.5, 1, 20).translate(0, 0.5, 0)),
  taper: plain(new THREE.CylinderGeometry(0.28, 0.5, 1, 20).translate(0, 0.5, 0)),
  cone: plain(new THREE.ConeGeometry(0.5, 1, 20).translate(0, 0.5, 0)),
  dome: plain(new THREE.SphereGeometry(0.5, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 2, 1)),
  ball: plain(new THREE.SphereGeometry(0.5, 14, 10).translate(0, 0.5, 0)),
  hall: plain(new THREE.CylinderGeometry(0.5, 0.5, 1, 24, 1, false, Math.PI / 2, Math.PI).rotateX(Math.PI / 2).scale(1, 2, 1)),
};
export type Shape = keyof typeof SHAPE;

/** Collects thousands of small shapes into a few large meshes, by material and by region. */
export class Yard {
  private bags = new Map<string, { m: THREE.Material; pos: number[]; nor: number[]; uv: number[]; col: number[] }>();
  private made: THREE.BufferGeometry[] = [];
  private c = new THREE.Color();
  constructor(private materials: Record<string, THREE.Material>, readonly solids: Solids) {}
  /** x, z: middle; y: foot; w, h, d: size; ry: turn. `uv` stretches the picture. */
  put(mat: string, shape: Shape, color: string, x: number, y: number, z: number, w: number, h: number, d: number, ry = 0, tilt: [number, number] = [0, 0], uv: [number, number] = [1, 1]) {
    const key = `${mat}|${Math.floor(x / 130)}|${Math.floor(z / 130)}`;
    let b = this.bags.get(key);
    if (!b) this.bags.set(key, (b = { m: this.materials[mat], pos: [], nor: [], uv: [], col: [] }));
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt[0], ry, tilt[1], 'YXZ')), new THREE.Vector3(w, h, d));
    const n = new THREE.Matrix3().getNormalMatrix(m);
    const g = SHAPE[shape];
    const v = new THREE.Vector3();
    this.c.set(color);
    for (let i = 0; i < g.attributes.position.count; i++) {
      v.fromBufferAttribute(g.attributes.position, i).applyMatrix4(m);
      b.pos.push(v.x, v.y, v.z);
      v.fromBufferAttribute(g.attributes.normal, i).applyMatrix3(n).normalize();
      b.nor.push(v.x, v.y, v.z);
      b.uv.push(g.attributes.uv.getX(i) * uv[0], g.attributes.uv.getY(i) * uv[1]);
      b.col.push(this.c.r, this.c.g, this.c.b);
    }
  }
  /** A box that can be hit. Turned boxes must stand square to the axes. */
  wall(mat: string, color: string, x: number, y: number, z: number, w: number, h: number, d: number, uv?: [number, number]) {
    this.put(mat, 'box', color, x, y, z, w, h, d, 0, [0, 0], uv);
    this.solids.box(x, y, z, w, h, d);
  }
  /** Straight bar between two points. */
  bar(mat: string, color: string, a: [number, number, number], b: [number, number, number], r: number) {
    const [p, q] = [new THREE.Vector3(...a), new THREE.Vector3(...b)];
    const len = p.distanceTo(q);
    const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.clone().sub(p).normalize()), 'YXZ');
    this.put(mat, 'box', color, p.x, p.y, p.z, r, len, r, e.y, [e.x, e.z]);
  }
  finish(scene: THREE.Scene) {
    for (const b of this.bags.values()) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(b.nor, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
      g.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 3));
      const o = new THREE.Mesh(g, b.m);
      o.castShadow = o.receiveShadow = true;
      scene.add(o);
      this.made.push(g);
    }
    this.bags.clear();
  }
  dispose() {
    this.made.forEach((g) => g.dispose());
    Object.values(this.materials).forEach((m) => m.dispose());
  }
}
