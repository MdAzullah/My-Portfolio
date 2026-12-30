import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { BASE } from '../data/content';
import { heroLanded } from '../lib/heroLanded';
import { inTurn, quietMoment } from '../lib/quiet';

/** Joints of a model by the names given in Portfolio-3D/robots.py. 1 unit = 100 mm, front is +Z, up is +Y. */
export type Joints = Record<string, THREE.Object3D>;

export type Stage = {
  scene: THREE.Scene;
  camera: THREE.OrthographicCamera;
  joints: Joints;
  /** Matches the drawing buffer to the canvas; the view then measures `w` by `h` CSS pixels at `scale` pixels per unit. */
  fit: (w: number, h: number, scale: number) => void;
  render: () => void;
  dispose: () => void;
};

/** One small transparent scene with a studio reflection and one model from public/robots. */
export async function createStage(canvas: HTMLCanvasElement, model: 'drone' | 'dog' | 'arm'): Promise<Stage> {
  await heroLanded;
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const gltf = await loader.loadAsync(`${BASE}robots/${model}.glb`); // downloads freely; only the set-up below waits its turn
  return inTurn(() => build(canvas, model, gltf));
}

async function build(canvas: HTMLCanvasElement, model: 'drone' | 'dog' | 'arm', gltf: Awaited<ReturnType<GLTFLoader['loadAsync']>>): Promise<Stage> {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.NeutralToneMapping;
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.03, 0.1, 100, { size: 128 }); // small robots: a 128 px reflection is plenty, 4x less work than the default
  pmrem.dispose();
  scene.environment = env.texture;
  scene.environmentIntensity = model === 'drone' ? 0.35 : 0.6;
  const key = new THREE.DirectionalLight('#ffffff', 1.6);
  key.position.set(-3, 8, 6);
  const rim = new THREE.DirectionalLight('#ffe6d2', 0.9);
  rim.position.set(6, 3, -5);
  scene.add(key, rim, gltf.scene);
  const joints: Joints = {};
  gltf.scene.traverse((o) => {
    if (o.name) joints[o.name] = o;
  });
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -100, 100);
  await renderer.compileAsync(scene, camera); // prepares the materials without stopping the page
  await quietMoment(); // the first draw is the heaviest step: give it its own pause in the scrolling
  renderer.render(scene, camera); // finishes the shader programs here, not on the first visible frame
  return {
    scene,
    camera,
    joints,
    fit(w, h, scale) {
      renderer.setSize(w, h, false);
      camera.left = -w / 2 / scale;
      camera.right = w / 2 / scale;
      camera.top = h / 2 / scale;
      camera.bottom = -h / 2 / scale;
      camera.updateProjectionMatrix();
    },
    render: () => renderer.render(scene, camera),
    dispose() {
      gltf.scene.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.geometry.dispose();
          (o.material as THREE.Material).dispose();
        }
      });
      env.dispose();
      renderer.dispose();
    },
  };
}

/** Soft round contact shadow that lies on the floor. */
export function floorShadow(width: number, depth: number) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(12,18,22,0.42)');
  r.addColorStop(0.5, 'rgba(12,18,22,0.16)');
  r.addColorStop(1, 'rgba(12,18,22,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  return m;
}

/** Calls `step` every frame while `el` is on screen. Returns a stop function. */
export function whileVisible(el: Element, step: (dt: number, now: number) => void) {
  let raf = 0;
  let last = 0;
  const tick = (now: number) => {
    raf = requestAnimationFrame(tick);
    const dt = last ? Math.min((now - last) / 1000, 0.05) : 0;
    last = now;
    step(dt, now / 1000);
  };
  const io = new IntersectionObserver(([e]) => {
    if (e.isIntersecting && !raf) {
      last = 0;
      raf = requestAnimationFrame(tick);
    } else if (!e.isIntersecting && raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  });
  io.observe(el);
  return () => {
    io.disconnect();
    cancelAnimationFrame(raf);
  };
}

export const damp = THREE.MathUtils.damp;
export const clamp = THREE.MathUtils.clamp;
export const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
export const hasMouse = () => window.matchMedia('(hover: hover) and (pointer: fine)').matches;
