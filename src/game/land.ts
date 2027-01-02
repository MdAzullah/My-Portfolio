import * as THREE from 'three';

/** The land: 800 m across, hills around a plain, a lake in the north-west. X is east, Z is north, metres. Water stands at 0. */
export const SIZE = 800;
export const EDGE = 345; // how far one may fly from the middle
const CELLS = 256;
const STEP = SIZE / CELLS;
export const PLAIN = 2;
export const LAKE = { x: -150, z: 95, rx: 78, rz: 72 };

const clamp = THREE.MathUtils.clamp;
const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
/** Repeatable random numbers. */
export const random = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

const hash = (x: number, y: number) => {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
};
export const noise = (x: number, y: number) => {
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [u, v] = [x - i, y - j].map((t) => t * t * (3 - 2 * t));
  return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v;
};
const fbm = (x: number, y: number, n = 5) => {
  let s = 0;
  let a = 0.5;
  for (let i = 0; i < n; i++, a /= 2, x = x * 2.03 + 11, y = y * 2.03 + 7) s += noise(x, y) * a;
  return s;
};

/** Level ground for everything that is built. [x, z, radius] */
const FLAT: [number, number, number][] = [[0, 0, 70], [140, 62, 92], [120, -135, 122], [-95, -120, 74], [70, 0, 40], [150, 20, 70]];
export const ROADS: [number, number, number, number][] = [[-330, -40, 330, -40], [70, -230, 70, 190], [-150, -40, -150, 230], [0, -40, 0, -14]];
const toRoad = (x: number, z: number) => {
  let best = 1e9;
  for (const [a, b, c, d] of ROADS) {
    const t = clamp(((x - a) * (c - a) + (z - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2), 0, 1);
    best = Math.min(best, Math.hypot(x - a - (c - a) * t, z - b - (d - b) * t));
  }
  return best;
};

const shape = (x: number, z: number) => {
  const r = Math.hypot(x, z);
  const hills = fbm(x / 95 + 3, z / 95 + 9) * 46 * smooth(70, 300, r) + fbm(x / 240 + 31, z / 240) * 90 * smooth(250, 400, r);
  const lookout = 34 * Math.exp(-((x - 20) ** 2 + (z - 205) ** 2) / 2600);
  let flat = 1 - smooth(6, 34, toRoad(x, z));
  for (const [a, b, c] of FLAT) flat = Math.max(flat, 1 - smooth(c * 0.72, c * 1.35, Math.hypot(x - a, z - b)));
  let y = (PLAIN + hills + lookout) * (1 - flat) + PLAIN * flat + (fbm(x / 9, z / 9, 2) - 0.37) * 0.5 * (1 - flat);
  const w = Math.hypot((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz) + (fbm(x / 30, z / 30, 3) - 0.45) * 0.3;
  y = THREE.MathUtils.lerp(-7, y, smooth(0.72, 1.06, w)); // lake bed
  return y;
};

const grid = new Float32Array((CELLS + 1) ** 2);
let ready = false;
const prepare = () => {
  if (ready) return;
  for (let j = 0; j <= CELLS; j++) for (let i = 0; i <= CELLS; i++) grid[j * (CELLS + 1) + i] = shape(i * STEP - SIZE / 2, j * STEP - SIZE / 2);
  ready = true;
};
/** Height of the ground. */
export const ground = (x: number, z: number) => {
  prepare();
  const u = clamp((x + SIZE / 2) / STEP, 0, CELLS - 0.001);
  const v = clamp((z + SIZE / 2) / STEP, 0, CELLS - 0.001);
  const [i, j] = [Math.floor(u), Math.floor(v)];
  const [f, g] = [u - i, v - j];
  const at = (a: number, b: number) => grid[(j + b) * (CELLS + 1) + i + a];
  return (at(0, 0) * (1 - f) + at(1, 0) * f) * (1 - g) + (at(0, 1) * (1 - f) + at(1, 1) * f) * g;
};
export const nearRoad = toRoad;

const C = (h: string) => new THREE.Color(h);
const TONES = { grass: C('#5E7F3A'), fresh: C('#7C9A45'), dry: C('#9C9A57'), wood: C('#48632F'), sand: C('#C9B88C'), rock: C('#827B70'), mud: C('#5B5A45') };
/** Colour of the ground, also used for the map. */
export const tone = (x: number, z: number, out: THREE.Color) => {
  const y = ground(x, z);
  const slope = Math.hypot(ground(x + 3, z) - y, ground(x, z + 3) - y) / 3;
  const n = fbm(x / 38 + 50, z / 38, 4);
  out.copy(TONES.grass).lerp(TONES.fresh, smooth(0.35, 0.6, n)).lerp(TONES.dry, smooth(0.5, 0.75, fbm(x / 60, z / 60 + 80, 3)) * 0.8);
  out.lerp(TONES.wood, smooth(8, 30, y) * 0.65);
  out.lerp(TONES.rock, smooth(0.5, 0.95, slope));
  out.lerp(TONES.sand, 1 - smooth(0.5, 1.5, y));
  out.lerp(TONES.mud, 1 - smooth(-2.5, 0, y));
  return out.multiplyScalar(0.9 + noise(x / 5, z / 5) * 0.2);
};

/** Tiling picture drawn pixel by pixel. */
export const tile = (n: number, px: (x: number, y: number) => [number, number, number], srgb = true) => {
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d')!;
  const d = g.createImageData(n, n);
  for (let i = 0; i < n * n; i++) d.data.set([...px(i % n, Math.floor(i / n)), 255], i * 4);
  g.putImageData(d, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
};
/** Noise that repeats after n pixels. */
const loop = (x: number, y: number, n: number, k: number) => {
  const [u, v] = [(x / n) * k, (y / n) * k];
  const w = (a: number) => ((a % k) + k) % k;
  const [i, j] = [Math.floor(u), Math.floor(v)];
  const [f, g] = [u - i, v - j].map((t) => t * t * (3 - 2 * t));
  const h = (a: number, b: number) => hash(w(a) + k * 3, w(b) + k * 7);
  return (h(i, j) * (1 - f) + h(i + 1, j) * f) * (1 - g) + (h(i, j + 1) * (1 - f) + h(i + 1, j + 1) * f) * g;
};

export function makeLand(scene: THREE.Scene) {
  prepare();
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, CELLS, CELLS).rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const col = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const [x, z] = [pos.getX(i), pos.getZ(i)];
    pos.setY(i, ground(x, z));
    tone(x, z, c).toArray(col, i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  const blades = tile(256, (x, y) => {
    const v = 150 + loop(x, y, 256, 64) * 60 + loop(x, y * 0.5, 256, 128) * 50 - (hash(x, y) > 0.93 ? 30 : 0);
    return [v, v, v * 0.94];
  });
  blades.repeat.set(SIZE / 5, SIZE / 5);
  const mat = new THREE.MeshStandardMaterial({ map: blades, vertexColors: true, roughness: 1 });
  // the same picture twice, near and far scale: hides the repetition
  mat.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', 'vec3 near_ = texture2D( map, vMapUv ).rgb; vec3 far_ = texture2D( map, vMapUv * 0.11 ).rgb; diffuseColor.rgb *= mix( near_, vec3( 0.62 ), 0.25 ) * ( 0.55 + far_ * 0.9 ) * 1.55;');
  };
  const land = new THREE.Mesh(geo, mat);
  land.receiveShadow = true;
  scene.add(land);

  // water with moving ripples
  const bump = tile(128, (x, y) => {
    const h = (a: number, b: number) => loop(a, b, 128, 8) + loop(a, b, 128, 16) * 0.6 + loop(a, b, 128, 32) * 0.3;
    return [128 + (h(x - 1, y) - h(x + 1, y)) * 210, 128 + (h(x, y - 1) - h(x, y + 1)) * 210, 255];
  }, false);
  bump.repeat.set(26, 26);
  const wet = new THREE.MeshStandardMaterial({ color: '#1E5A63', roughness: 0.14, metalness: 0.1, normalMap: bump, normalScale: new THREE.Vector2(0.45, 0.45), transparent: true, opacity: 0.93 });
  const lake = new THREE.Mesh(new THREE.PlaneGeometry(230, 230).rotateX(-Math.PI / 2), wet);
  lake.position.set(LAKE.x, 0, LAKE.z);
  scene.add(lake);
  return {
    move: (t: number) => bump.offset.set(t * 0.008, t * 0.013),
    dispose: () => [geo, blades, mat, bump, wet, lake.geometry].forEach((x) => x.dispose()),
  };
}

export type Light = 'day' | 'evening';
/** Sky with clouds, painted once into a cube: background, reflections and light all come from it. */
export function makeSky(renderer: THREE.WebGLRenderer, scene: THREE.Scene, light: Light, fine: boolean) {
  const day = light === 'day';
  const sun = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(day ? 42 : 80), THREE.MathUtils.degToRad(day ? 215 : 238));
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { sun: { value: sun }, top: { value: C(day ? '#2F6FB8' : '#35538A') }, low: { value: C(day ? '#BBD6E8' : '#F2B27C') }, glow: { value: C(day ? '#FFF2D8' : '#FFB060') }, cloud: { value: C(day ? '#FFFFFF' : '#FFD9BC') }, shade: { value: C(day ? '#9FB2C4' : '#8E7F93') } },
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `varying vec3 d; uniform vec3 sun, top, low, glow, cloud, shade;
      float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      float f(vec2 p){ float s=0.,a=.5; for(int i=0;i<6;i++){ s+=n(p)*a; p=p*2.03+7.; a*=.5; } return s; }
      void main(){ vec3 v=normalize(d); float y=max(v.y,0.); float s=max(dot(v,sun),0.);
        vec3 c=mix(low,top,pow(y,.52)); c+=glow*(pow(s,6.)*.16+pow(s,60.)*.35);
        vec2 p=v.xz/(y+.16)*1.25; float q=f(p); float k=smoothstep(.47,.72,q)*smoothstep(.015,.16,y);
        float lit=clamp(.55+(q-f(p+sun.xz*.22))*2.6,0.,1.); vec3 w=mix(shade,cloud*1.12,lit)+glow*pow(s,5.)*.25;
        c=mix(c,w,k*.92); c+=glow*smoothstep(.9994,.9997,s)*14.*(1.-k);
        if(v.y<0.) c=mix(low,low*.72,min(1.,-v.y*5.));
        gl_FragColor=vec4(c,1.); }`,
  });
  const ball = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 24), mat);
  const room = new THREE.Scene().add(ball);
  const cube = new THREE.WebGLCubeRenderTarget(fine ? 1024 : 512, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const eye = new THREE.CubeCamera(1, 100, cube);
  const tm = renderer.toneMapping;
  renderer.toneMapping = THREE.NoToneMapping;
  eye.update(renderer, room);
  renderer.toneMapping = tm;
  const pm = new THREE.PMREMGenerator(renderer);
  const env = pm.fromCubemap(cube.texture);
  pm.dispose();
  scene.background = cube.texture;
  scene.environment = env.texture;
  scene.environmentIntensity = day ? 0.55 : 0.5;
  scene.fog = new THREE.FogExp2(day ? '#B4CCDC' : '#DDAA84', day ? 0.0019 : 0.0023);
  const lamp = new THREE.DirectionalLight(day ? '#FFF0D6' : '#FFB070', day ? 3.1 : 2.9);
  return {
    sun, lamp,
    dispose: () => [mat, ball.geometry, cube, env, lamp].forEach((x) => x.dispose()),
  };
}
