// Low-poly robots built from primitives. One shared look: matte carbon, aluminium, orange markings.
import * as THREE from 'three';

const std = (color: number, metalness: number, roughness: number) =>
  new THREE.MeshStandardMaterial({ color, metalness, roughness, flatShading: true });

export const MAT = {
  carbon: std(0x2b3136, 0.15, 0.85),
  carbon2: std(0x3b4449, 0.15, 0.8),
  alu: std(0xaab3b7, 0.45, 0.55),
  orange: std(0xff6a13, 0.05, 0.7),
  dark: std(0x111416, 0.2, 0.6),
};

const mesh = (geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  return m;
};
const box = (w: number, h: number, d: number, mat: THREE.Material, x = 0, y = 0, z = 0) =>
  mesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z);
const cyl = (r: number, h: number, mat: THREE.Material, x = 0, y = 0, z = 0, seg = 10) =>
  mesh(new THREE.CylinderGeometry(r, r, h, seg), mat, x, y, z);
/** Box whose left end sits on the origin, extending along +x (for jointed links). */
const link = (len: number, h: number, d: number, mat: THREE.Material) => {
  const g = new THREE.BoxGeometry(len, h, d);
  g.translate(len / 2, 0, 0);
  return new THREE.Mesh(g, mat);
};

/** Soft light beam: tip at origin, opening toward -y. Scale x/z = radius, y = length. */
export const makeBeam = (color = 0xfff1e2, opacity = 0.14) => {
  const g = new THREE.ConeGeometry(1, 1, 24, 1, true);
  g.translate(0, -0.5, 0);
  const m = new THREE.Mesh(
    g,
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
  );
  m.visible = false;
  return m;
};

export function buildDrone() {
  const root = new THREE.Group();
  const view = new THREE.Group();
  view.rotation.x = 0.55; // look slightly down onto the airframe
  root.add(view);
  const body = new THREE.Group();
  view.add(body);

  body.add(box(0.62, 0.2, 0.8, MAT.carbon));
  body.add(box(0.4, 0.1, 0.5, MAT.alu, 0, 0.15, -0.05));
  body.add(box(0.64, 0.06, 0.1, MAT.orange, 0, 0.06, 0.36));

  const props: { g: THREE.Group; disc: THREE.Mesh; dir: number }[] = [];
  for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const arm = box(0.92, 0.07, 0.09, MAT.carbon2, sx * 0.32, 0.02, sz * 0.32);
    arm.rotation.y = Math.atan2(-sz, sx);
    body.add(arm);
    body.add(cyl(0.1, 0.14, sz > 0 ? MAT.orange : MAT.alu, sx * 0.64, 0.08, sz * 0.64, 8));
    const g = new THREE.Group();
    g.position.set(sx * 0.64, 0.17, sz * 0.64);
    g.add(box(0.64, 0.014, 0.07, MAT.dark));
    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(0.34, 20),
      new THREE.MeshBasicMaterial({ color: 0xc6ccce, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }),
    );
    disc.rotation.x = -Math.PI / 2;
    g.add(disc);
    body.add(g);
    props.push({ g, disc, dir: sx * sz });
  }
  // camera gimbal
  const gimbal = new THREE.Group();
  gimbal.position.set(0, -0.15, 0.28);
  gimbal.add(mesh(new THREE.SphereGeometry(0.1, 8, 6), MAT.carbon));
  const lens = cyl(0.045, 0.06, MAT.dark, 0, -0.01, 0.09, 8);
  lens.rotation.x = Math.PI / 2;
  gimbal.add(lens);
  body.add(gimbal);
  // landing skids
  for (const sx of [-1, 1]) {
    body.add(box(0.05, 0.05, 0.75, MAT.alu, sx * 0.28, -0.27, 0));
    for (const sz of [-1, 1]) body.add(box(0.04, 0.17, 0.04, MAT.alu, sx * 0.28, -0.18, sz * 0.22));
  }
  return { root, body, props, gimbal };
}

export function buildDog() {
  const root = new THREE.Group();
  const view = new THREE.Group();
  view.rotation.set(0.18, Math.PI + 0.55, 0); // faces left (toward the photo), three-quarter view
  root.add(view);
  const body = new THREE.Group(); // pivots about the rear hips when sitting
  body.position.set(-0.5, 0.55, 0);
  view.add(body);
  const torso = new THREE.Group();
  torso.position.set(0.5, 0.07, 0);
  body.add(torso);
  torso.add(box(1.3, 0.32, 0.5, MAT.carbon));
  torso.add(box(0.9, 0.06, 0.42, MAT.alu, 0, 0.19, 0));
  torso.add(box(1.0, 0.07, 0.52, MAT.orange, 0, -0.02, 0));
  const neck = box(0.14, 0.34, 0.16, MAT.alu, 0.62, 0.26, 0);
  neck.rotation.z = -0.5;
  torso.add(neck);
  const head = new THREE.Group();
  head.position.set(0.78, 0.44, 0);
  head.add(box(0.46, 0.26, 0.34, MAT.carbon2));
  head.add(box(0.05, 0.12, 0.3, MAT.orange, 0.24, 0.02, 0));
  for (const z of [-0.08, 0.08]) head.add(box(0.04, 0.06, 0.07, MAT.dark, 0.27, 0.03, z));
  head.add(box(0.12, 0.06, 0.06, MAT.orange, -0.05, 0.16, 0)); // sensor mast
  torso.add(head);

  const legs: { hip: THREE.Group; knee: THREE.Group; front: boolean; side: number }[] = [];
  for (const [x, z] of [[0.5, 0.24], [0.5, -0.24], [-0.5, 0.24], [-0.5, -0.24]]) {
    const hip = new THREE.Group();
    hip.position.set(x, -0.05, z);
    const upper = box(0.11, 0.34, 0.11, MAT.alu, 0, -0.17, 0);
    const knee = new THREE.Group();
    knee.position.y = -0.34;
    knee.add(box(0.09, 0.34, 0.09, MAT.carbon2, 0, -0.17, 0));
    knee.add(mesh(new THREE.SphereGeometry(0.07, 6, 5), MAT.carbon, 0, 0, 0));
    knee.add(mesh(new THREE.SphereGeometry(0.065, 6, 5), MAT.dark, 0, -0.34, 0));
    hip.add(upper, knee);
    torso.add(hip);
    legs.push({ hip, knee, front: x > 0, side: z > 0 ? 1 : -1 });
  }
  return { root, body, head, legs };
}

/** 6-axis arm in pixel units. Joints rotate about z (screen plane) so 2-link IK maps to screen. */
export function buildArm(L1: number, L2: number) {
  const root = new THREE.Group();
  const view = new THREE.Group();
  view.rotation.set(0.12, -0.3, 0);
  root.add(view);
  view.add(cyl(50, 26, MAT.carbon, 0, 13, 0, 12));
  view.add(cyl(40, 6, MAT.orange, 0, 29, 0, 12));
  view.add(cyl(36, 34, MAT.alu, 0, 49, 0, 12));
  const shoulder = new THREE.Group();
  shoulder.position.y = 76;
  view.add(shoulder);
  const hs = cyl(24, 44, MAT.carbon, 0, 0, 0, 12);
  hs.rotation.x = Math.PI / 2;
  shoulder.add(hs, link(L1, 30, 28, MAT.alu));
  const s1 = box(L1 * 0.55, 6, 29, MAT.orange, L1 * 0.5, 12, 0);
  shoulder.add(s1);
  const elbow = new THREE.Group();
  elbow.position.x = L1;
  shoulder.add(elbow);
  const he = cyl(19, 38, MAT.carbon, 0, 0, 0, 12);
  he.rotation.x = Math.PI / 2;
  elbow.add(he, link(L2, 22, 22, MAT.carbon2));
  elbow.add(box(L2 * 0.4, 5, 23, MAT.orange, L2 * 0.45, 9, 0));
  const wrist = new THREE.Group();
  wrist.position.x = L2;
  elbow.add(wrist);
  const hw = cyl(13, 30, MAT.alu, 0, 0, 0, 10);
  hw.rotation.x = Math.PI / 2;
  wrist.add(hw);
  const roll = new THREE.Group(); // wrist roll axis
  wrist.add(roll);
  roll.add(link(34, 20, 20, MAT.carbon));
  const fingers = [-1, 1].map((s) => {
    const f = box(26, 6, 12, MAT.alu, 46, s * 9, 0);
    roll.add(f);
    return f;
  });
  return { root, view, shoulder, elbow, wrist, roll, fingers, shoulderY: 76, gripLen: 58 };
}

export function buildBlock() {
  const g = new THREE.Group();
  g.add(box(54, 38, 38, MAT.carbon2));
  g.add(box(55, 7, 39, MAT.orange, 0, 16, 0));
  g.rotation.set(0.25, -0.3, 0);
  return g;
}

export function buildRover() {
  const root = new THREE.Group();
  const view = new THREE.Group();
  view.rotation.x = 0.95; // mostly top-down
  root.add(view);
  view.add(box(1.2, 0.3, 0.8, MAT.carbon, 0, 0.1, 0));
  view.add(box(0.9, 0.08, 0.6, MAT.alu, -0.05, 0.29, 0));
  for (const z of [-0.41, 0.41]) view.add(box(1.0, 0.07, 0.03, MAT.orange, 0, 0.18, z));
  const wheels: THREE.Mesh[] = [];
  for (const x of [-0.45, 0, 0.45])
    for (const z of [-0.5, 0.5]) {
      const w = cyl(0.18, 0.14, MAT.dark, x, -0.06, z, 10);
      w.rotation.x = Math.PI / 2;
      view.add(w);
      wheels.push(w);
    }
  view.add(box(0.08, 0.45, 0.08, MAT.alu, 0.35, 0.5, 0));
  view.add(box(0.2, 0.14, 0.3, MAT.carbon2, 0.4, 0.75, 0));
  const lampMat = new THREE.MeshBasicMaterial({ color: 0x5a5f62 });
  for (const z of [-0.26, 0.26]) view.add(box(0.04, 0.09, 0.12, lampMat, 0.61, 0.12, z));
  return { root, wheels, lampMat };
}

export function buildPlane() {
  const root = new THREE.Group();
  const view = new THREE.Group();
  view.rotation.x = 1.15; // survey aircraft seen from above
  root.add(view);
  const body = new THREE.Group(); // banks about the x axis
  view.add(body);
  body.add(box(1.5, 0.16, 0.18, MAT.alu));
  const nose = mesh(new THREE.ConeGeometry(0.09, 0.26, 6), MAT.orange, 0.88, 0, 0);
  nose.rotation.z = -Math.PI / 2;
  body.add(nose);
  body.add(box(0.42, 0.04, 2.3, MAT.carbon2, 0.15, 0.06, 0));
  for (const z of [-1.08, 1.08]) body.add(box(0.43, 0.05, 0.16, MAT.orange, 0.15, 0.06, z));
  body.add(box(0.24, 0.03, 0.72, MAT.carbon2, -0.68, 0.02, 0));
  body.add(box(0.24, 0.3, 0.03, MAT.orange, -0.7, 0.16, 0));
  body.add(mesh(new THREE.SphereGeometry(0.07, 6, 5), MAT.dark, 0.25, -0.1, 0));
  const prop = new THREE.Group();
  prop.position.x = 1.02;
  prop.add(box(0.02, 0.62, 0.06, MAT.dark));
  body.add(prop);
  return { root, body, prop };
}
