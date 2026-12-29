// Low-poly robots built from primitives. One shared look: matte carbon, aluminium, orange markings.
import * as THREE from 'three';

const std = (color: number, metalness: number, roughness: number) =>
  new THREE.MeshStandardMaterial({ color, metalness, roughness, flatShading: true });
const glow = (color: number) => new THREE.MeshBasicMaterial({ color });

export const MAT = {
  carbon: std(0x2b3136, 0.15, 0.85),
  carbon2: std(0x3b4449, 0.15, 0.8),
  alu: std(0xaab3b7, 0.45, 0.55),
  aluDark: std(0x6f787c, 0.4, 0.6),
  orange: std(0xff6a13, 0.05, 0.7),
  dark: std(0x111416, 0.2, 0.6),
  rubber: std(0x0c0e0f, 0, 0.95),
};

const mesh = (geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  return m;
};
const box = (w: number, h: number, d: number, mat: THREE.Material, x = 0, y = 0, z = 0) =>
  mesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z);
const cyl = (r: number, h: number, mat: THREE.Material, x = 0, y = 0, z = 0, seg = 10, r2 = r) =>
  mesh(new THREE.CylinderGeometry(r, r2, h, seg), mat, x, y, z);
/** Cylinder whose axis points at the viewer (z): joint housings. */
const zcyl = (r: number, h: number, mat: THREE.Material, x = 0, y = 0, z = 0, seg = 12) => {
  const m = cyl(r, h, mat, x, y, z, seg);
  m.rotation.x = Math.PI / 2;
  return m;
};
/** Tapered rod from the origin along +x (for jointed links). */
const rod = (len: number, r0: number, r1: number, mat: THREE.Material, seg = 8) => {
  const g = new THREE.CylinderGeometry(r1, r0, len, seg);
  g.rotateZ(-Math.PI / 2);
  g.translate(len / 2, 0, 0);
  return new THREE.Mesh(g, mat);
};
const sphere = (r: number, mat: THREE.Material, x = 0, y = 0, z = 0) => mesh(new THREE.SphereGeometry(r, 8, 6), mat, x, y, z);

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

let shadowTex: THREE.Texture | null = null;
/** Soft contact shadow (1×1 quad; scale to size). */
export const makeShadow = (opacity = 0.55) => {
  if (!shadowTex) {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d')!;
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(0,0,0,1)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    shadowTex = new THREE.CanvasTexture(c);
  }
  return new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity, depthWrite: false }));
};

/** Expanding ring used for dust, pulses and transmissions. */
export const makeRing = (color: number, inner = 0.86) =>
  new THREE.Mesh(
    new THREE.RingGeometry(inner, 1, 40),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }),
  );

export function buildDrone() {
  const root = new THREE.Group();
  const view = new THREE.Group();
  view.rotation.x = 0.55; // look slightly down onto the airframe
  root.add(view);
  const body = new THREE.Group();
  view.add(body);

  // octagonal hull, top shell, battery and GPS mast
  const hull = mesh(new THREE.CylinderGeometry(0.34, 0.38, 0.2, 8), MAT.carbon);
  hull.scale.set(1, 1, 1.3);
  body.add(hull);
  const shell = mesh(new THREE.CylinderGeometry(0.24, 0.32, 0.1, 8), MAT.alu, 0, 0.15, 0);
  shell.scale.set(1, 1, 1.25);
  body.add(shell);
  body.add(box(0.26, 0.09, 0.46, MAT.carbon2, 0, 0.24, -0.04));
  body.add(box(0.27, 0.03, 0.06, MAT.orange, 0, 0.27, -0.24));
  body.add(cyl(0.012, 0.2, MAT.alu, 0, 0.38, -0.2, 6));
  body.add(cyl(0.065, 0.03, MAT.aluDark, 0, 0.49, -0.2, 10));
  body.add(box(0.5, 0.05, 0.08, MAT.orange, 0, 0.05, 0.46));

  const props: { g: THREE.Group; disc: THREE.Mesh; dir: number }[] = [];
  const nav: THREE.Mesh[] = [];
  for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const arm = mesh(new THREE.CylinderGeometry(0.055, 0.035, 0.68, 6), MAT.carbon2, sx * 0.4, 0.03, sz * 0.4); // thick end at the hull
    arm.rotation.set(0, Math.atan2(-sz, sx), Math.PI / 2);
    body.add(arm);
    const mx = sx * 0.66;
    const mz = sz * 0.66;
    body.add(cyl(0.075, 0.07, MAT.carbon, mx, 0.05, mz, 10));
    body.add(cyl(0.085, 0.08, MAT.alu, mx, 0.12, mz, 10));
    body.add(cyl(0.05, 0.03, sz > 0 ? MAT.orange : MAT.aluDark, mx, 0.175, mz, 8));
    const g = new THREE.Group();
    g.position.set(mx, 0.2, mz);
    for (const s of [-1, 1]) {
      const blade = box(0.3, 0.012, 0.055, MAT.dark, s * 0.17, 0, 0);
      blade.rotation.x = s * 0.14; // blade pitch
      g.add(blade);
    }
    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(0.34, 24),
      new THREE.MeshBasicMaterial({ color: 0xc6ccce, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }),
    );
    disc.rotation.x = -Math.PI / 2;
    g.add(disc);
    body.add(g);
    props.push({ g, disc, dir: sx * sz });
    if (sz > 0) {
      const led = box(0.05, 0.04, 0.05, glow(sx > 0 ? 0xff3b30 : 0x3ddc84), mx, 0.0, mz + 0.06);
      body.add(led);
      nav.push(led);
    }
  }
  const strobe = box(0.06, 0.05, 0.06, glow(0xffffff), 0, 0.06, -0.5);
  body.add(strobe);

  // 2-axis camera gimbal
  const gimbal = new THREE.Group();
  gimbal.position.set(0, -0.15, 0.32);
  gimbal.add(box(0.2, 0.035, 0.05, MAT.carbon2, 0, 0.05, 0));
  for (const s of [-1, 1]) gimbal.add(box(0.025, 0.12, 0.05, MAT.carbon2, s * 0.1, -0.01, 0));
  gimbal.add(box(0.15, 0.11, 0.14, MAT.carbon, 0, -0.03, 0.02));
  const lens = cyl(0.045, 0.06, MAT.dark, 0, -0.03, 0.11, 10);
  lens.rotation.x = Math.PI / 2;
  gimbal.add(lens);
  gimbal.add(cyl(0.05, 0.012, MAT.orange, 0, -0.03, 0.09, 10).rotateX(Math.PI / 2));
  body.add(gimbal);
  // landing skids + antennas
  for (const sx of [-1, 1]) {
    body.add(box(0.045, 0.045, 0.8, MAT.alu, sx * 0.3, -0.29, 0));
    for (const sz of [-1, 1]) {
      const leg = box(0.035, 0.2, 0.035, MAT.alu, sx * 0.27, -0.19, sz * 0.22);
      leg.rotation.z = sx * 0.2;
      body.add(leg);
    }
    body.add(cyl(0.008, 0.16, MAT.dark, sx * 0.2, -0.17, -0.42, 4));
  }
  return { root, body, props, gimbal, nav, strobe };
}

/** Small parcel the drone carries away after a message is sent. */
export function buildPackage() {
  const g = new THREE.Group();
  g.add(box(0.34, 0.24, 0.34, MAT.aluDark));
  g.add(box(0.35, 0.25, 0.06, MAT.orange));
  g.add(box(0.06, 0.25, 0.35, MAT.orange));
  g.add(cyl(0.006, 0.24, MAT.dark, 0, 0.24, 0, 4));
  return g;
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
  torso.add(box(1.22, 0.28, 0.44, MAT.carbon));
  torso.add(box(1.0, 0.08, 0.4, MAT.alu, 0, 0.18, 0));
  for (const z of [-0.225, 0.225]) {
    torso.add(box(0.9, 0.06, 0.02, MAT.orange, 0, 0.0, z));
    torso.add(box(0.3, 0.1, 0.02, MAT.aluDark, -0.1, -0.06, z));
  }
  for (const x of [-0.63, 0.63]) torso.add(box(0.06, 0.24, 0.42, MAT.carbon2, x, 0, 0));
  torso.add(box(0.14, 0.05, 0.14, MAT.dark, -0.3, 0.24, 0)); // payload rail
  const neck = box(0.14, 0.34, 0.16, MAT.alu, 0.62, 0.26, 0);
  neck.rotation.z = -0.5;
  torso.add(neck);
  const head = new THREE.Group();
  head.position.set(0.78, 0.44, 0);
  head.add(box(0.46, 0.26, 0.34, MAT.carbon2));
  head.add(box(0.05, 0.13, 0.3, MAT.dark, 0.24, 0.02, 0));
  const eyeMat = glow(0xffb27a);
  const eyes = [-0.08, 0.08].map((z) => {
    const e = box(0.03, 0.05, 0.06, eyeMat, 0.27, 0.03, z);
    head.add(e);
    return e;
  });
  head.add(box(0.12, 0.06, 0.06, MAT.orange, -0.05, 0.16, 0)); // sensor mast
  torso.add(head);

  const legs: { hip: THREE.Group; knee: THREE.Group; front: boolean; side: number }[] = [];
  for (const [x, z] of [[0.5, 0.25], [0.5, -0.25], [-0.5, 0.25], [-0.5, -0.25]]) {
    const hip = new THREE.Group();
    hip.position.set(x, -0.05, z);
    hip.add(zcyl(0.1, 0.1, MAT.carbon2, 0, 0, z > 0 ? 0.03 : -0.03));
    hip.add(zcyl(0.06, 0.12, MAT.orange, 0, 0, z > 0 ? 0.05 : -0.05, 8));
    hip.add(box(0.13, 0.36, 0.12, MAT.alu, 0, -0.17, 0));
    const knee = new THREE.Group();
    knee.position.y = -0.34;
    knee.add(sphere(0.075, MAT.carbon));
    knee.add(cyl(0.045, 0.34, MAT.carbon2, 0, -0.17, 0, 8, 0.06));
    knee.add(sphere(0.07, MAT.rubber, 0, -0.35, 0));
    hip.add(knee);
    torso.add(hip);
    legs.push({ hip, knee, front: x > 0, side: z > 0 ? 1 : -1 });
  }
  return { root, body, torso, head, legs, eyeMat, eyes };
}

/** 6-axis arm in pixel units. Joints rotate about z (screen plane) so 2-link IK maps to screen. */
export function buildArm(L1: number, L2: number) {
  const root = new THREE.Group();
  const view = new THREE.Group();
  view.rotation.set(0.12, -0.3, 0);
  root.add(view);
  view.add(cyl(58, 16, MAT.carbon, 0, 8, 0, 16));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    view.add(cyl(4, 4, MAT.aluDark, Math.cos(a) * 50, 18, Math.sin(a) * 50, 6));
  }
  view.add(cyl(42, 44, MAT.alu, 0, 38, 0, 16, 46));
  const ledMat = new THREE.MeshBasicMaterial({ color: 0x6f787c });
  const led = mesh(new THREE.TorusGeometry(44, 2.5, 6, 32), ledMat, 0, 22, 0);
  led.rotation.x = Math.PI / 2;
  view.add(led);
  view.add(cyl(34, 16, MAT.carbon2, 0, 66, 0, 14));
  const shoulder = new THREE.Group();
  shoulder.position.y = 80;
  view.add(shoulder);
  shoulder.add(zcyl(30, 62, MAT.carbon));
  for (const z of [-32, 32]) shoulder.add(zcyl(31, 5, MAT.aluDark, 0, 0, z, 14));
  shoulder.add(zcyl(9, 4, MAT.orange, 0, 0, 35, 10));
  shoulder.add(rod(L1, 24, 18, MAT.alu, 10));
  shoulder.add(box(L1 * 0.5, 4, 4, MAT.dark, L1 * 0.5, 20, 12)); // cable conduit
  const elbow = new THREE.Group();
  elbow.position.x = L1;
  shoulder.add(elbow);
  elbow.add(zcyl(24, 52, MAT.carbon));
  for (const z of [-27, 27]) elbow.add(zcyl(25, 4, MAT.aluDark, 0, 0, z, 14));
  elbow.add(zcyl(7, 4, MAT.orange, 0, 0, 30, 10));
  elbow.add(rod(L2, 17, 13, MAT.carbon2, 10));
  elbow.add(box(L2 * 0.35, 5, 18, MAT.orange, L2 * 0.5, 13, 0));
  const wrist = new THREE.Group();
  wrist.position.x = L2;
  elbow.add(wrist);
  wrist.add(zcyl(16, 38, MAT.alu));
  wrist.add(zcyl(5, 4, MAT.orange, 0, 0, 20, 10));
  const roll = new THREE.Group(); // wrist roll axis
  wrist.add(roll);
  roll.add(rod(14, 13, 13, MAT.dark, 12));
  roll.add(box(22, 36, 30, MAT.carbon, 25, 0, 0));
  const fingers = [-1, 1].map((s) => {
    const f = new THREE.Group();
    f.position.set(36, s * 12, 0);
    f.add(box(26, 7, 18, MAT.alu, 13, 0, 0));
    f.add(box(18, 3, 16, MAT.rubber, 16, -s * 4, 0));
    roll.add(f);
    return f;
  });
  return { root, view, shoulder, elbow, wrist, roll, fingers, ledMat, shoulderY: 80, gripLen: 62 };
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
  const chassis = new THREE.Group(); // rides the suspension
  view.add(chassis);
  chassis.add(box(1.1, 0.24, 0.66, MAT.carbon, 0, 0.14, 0));
  chassis.add(box(0.92, 0.04, 0.58, MAT.carbon2, -0.04, 0.28, 0));
  for (let i = 0; i < 4; i++) chassis.add(box(0.012, 0.045, 0.58, MAT.aluDark, -0.4 + i * 0.24, 0.28, 0));
  chassis.add(box(1.12, 0.05, 0.68, MAT.orange, 0, 0.04, 0));
  // mast with pan head and LiDAR
  chassis.add(cyl(0.03, 0.48, MAT.alu, 0.34, 0.52, 0, 6));
  const head = new THREE.Group();
  head.position.set(0.34, 0.8, 0);
  head.add(box(0.18, 0.12, 0.3, MAT.carbon2));
  for (const z of [-0.08, 0.08]) head.add(cyl(0.035, 0.04, MAT.dark, 0.1, 0, z, 8).rotateZ(Math.PI / 2));
  head.add(cyl(0.07, 0.06, MAT.dark, 0, 0.1, 0, 12));
  head.add(cyl(0.072, 0.015, MAT.orange, 0, 0.1, 0, 12));
  chassis.add(head);
  chassis.add(cyl(0.01, 0.42, MAT.dark, -0.45, 0.48, 0.24, 4));
  chassis.add(sphere(0.03, MAT.orange, -0.45, 0.7, 0.24));
  const lampMat = new THREE.MeshBasicMaterial({ color: 0x5a5f62 });
  for (const z of [-0.24, 0.24]) chassis.add(box(0.04, 0.08, 0.1, lampMat, 0.56, 0.16, z));
  // rocker-bogie: side rockers + 6 wheels
  const wheels: THREE.Mesh[] = [];
  for (const z of [-0.47, 0.47]) {
    const rocker = box(0.95, 0.05, 0.05, MAT.alu, 0, 0.0, z);
    rocker.rotation.z = 0.05;
    view.add(rocker);
    for (const x of [-0.45, 0, 0.45]) {
      const w = cyl(0.16, 0.13, MAT.rubber, x, -0.08, z + Math.sign(z) * 0.05, 12);
      w.rotation.x = Math.PI / 2;
      w.add(cyl(0.07, 0.14, MAT.aluDark, 0, 0, 0, 8));
      view.add(w);
      wheels.push(w);
    }
  }
  return { root, chassis, head, wheels, lampMat };
}

export function buildPlane() {
  const root = new THREE.Group();
  const view = new THREE.Group();
  view.rotation.x = 1.15; // survey aircraft seen from above
  root.add(view);
  const body = new THREE.Group(); // banks about the x axis
  view.add(body);
  const fus = rod(1.55, 0.1, 0.07, MAT.alu, 8);
  fus.position.x = -0.75;
  body.add(fus);
  const nose = mesh(new THREE.ConeGeometry(0.1, 0.24, 8), MAT.orange, 0.92, 0, 0);
  nose.rotation.z = -Math.PI / 2;
  body.add(nose);
  // tapered wing (trapezoid extruded)
  const shape = new THREE.Shape();
  shape.moveTo(-0.22, 0);
  shape.lineTo(0.24, 0);
  shape.lineTo(0.12, 1.2);
  shape.lineTo(-0.06, 1.2);
  shape.closePath();
  for (const s of [-1, 1]) {
    const g = new THREE.ExtrudeGeometry(shape, { depth: 0.035, bevelEnabled: false });
    g.rotateX(Math.PI / 2);
    const w = mesh(g, MAT.carbon2, 0.12, 0.07, 0);
    w.scale.z = -s;
    body.add(w);
    const tip = box(0.18, 0.16, 0.02, MAT.orange, 0.15, 0.13, s * 1.2);
    body.add(tip);
  }
  for (const s of [-1, 1]) {
    const v = box(0.22, 0.02, 0.42, MAT.orange, -0.7, 0.1, s * 0.16);
    v.rotation.x = s * 0.6; // V-tail
    body.add(v);
  }
  body.add(sphere(0.07, MAT.dark, 0.3, -0.1, 0)); // camera pod
  const prop = new THREE.Group();
  prop.position.x = -0.84; // pusher
  prop.add(box(0.02, 0.5, 0.05, MAT.dark));
  body.add(prop);
  return { root, body, prop };
}


/** Ground-station tracking antenna (Contact). Pan = rotation.y of head, tilt = dish group rotation.z. */
export function buildAntenna() {
  const root = new THREE.Group();
  const view = new THREE.Group();
  view.rotation.x = 0.15;
  root.add(view);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.4;
    const leg = box(0.05, 0.9, 0.05, MAT.alu, Math.cos(a) * 0.32, 0.4, Math.sin(a) * 0.32);
    leg.rotation.set(Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35);
    view.add(leg);
    view.add(sphere(0.05, MAT.rubber, Math.cos(a) * 0.62, -0.02, Math.sin(a) * 0.62));
  }
  view.add(cyl(0.05, 0.8, MAT.carbon2, 0, 1.0, 0, 8));
  view.add(box(0.26, 0.18, 0.2, MAT.carbon, 0, 0.62, 0)); // electronics box
  view.add(box(0.27, 0.04, 0.21, MAT.orange, 0, 0.66, 0));
  const head = new THREE.Group(); // pan
  head.position.y = 1.45;
  view.add(head);
  head.add(cyl(0.12, 0.12, MAT.alu, 0, 0, 0, 10));
  const tilt = new THREE.Group();
  tilt.position.y = 0.12;
  head.add(tilt);
  const dishGeo = new THREE.SphereGeometry(0.6, 16, 6, 0, Math.PI * 2, 0, 0.75);
  const dish = mesh(dishGeo, new THREE.MeshStandardMaterial({ color: 0xc9d0d3, metalness: 0.3, roughness: 0.5, flatShading: true, side: THREE.DoubleSide }), 0, 0, 0);
  dish.rotation.z = Math.PI / 2; // opening faces +x
  dish.position.x = 0.35;
  tilt.add(dish);
  tilt.add(cyl(0.015, 0.5, MAT.dark, 0.25, 0, 0, 4).rotateZ(Math.PI / 2));
  tilt.add(sphere(0.05, MAT.orange, 0.5, 0, 0));
  return { root, head, tilt };
}
