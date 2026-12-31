import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { Pose, StageOptions } from './scene';

/**
 * Draws one robot. Runs in a background thread (robot.worker.ts), so its slow start never stops the page;
 * browsers that cannot do that run it on the page itself. Nothing here may use `document` or `window`.
 */
export type Engine = { fit: (w: number, h: number, scale: number) => void; render: (pose: Pose) => void; dispose: () => void };

/** Soft contact shadow for the floor under a robot. */
function floorShadow(width: number, depth: number) {
  const N = 128;
  const px = new Uint8Array(N * N * 4);
  for (let i = 0; i < N * N; i++) {
    const d = Math.hypot((i % N) - N / 2 + 0.5, Math.floor(i / N) - N / 2 + 0.5) / (N / 2);
    px.set([12, 18, 22, 255 * (d < 0.5 ? 0.42 - 0.52 * d : Math.max(0, 0.32 * (1 - d)))], i * 4);
  }
  const map = new THREE.DataTexture(px, N, N);
  map.magFilter = map.minFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.name = 'shadow';
  return m;
}

/** Download and unpack only; does not touch the graphics card, so it may run while the big drone is flying. */
export const loadModel = (url: string) => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url);

export async function createEngine(canvas: HTMLCanvasElement | OffscreenCanvas, { model, dpr, camera: eye }: StageOptions, loaded: ReturnType<typeof loadModel>): Promise<Engine> {
  const gltf = await loaded;
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.debug.checkShaderErrors = false; // asking for errors makes the browser wait for the graphics card
  renderer.setPixelRatio(dpr);
  renderer.toneMapping = THREE.NeutralToneMapping;
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.03, 0.1, 100, { size: 128 }); // small robots: a 128 px reflection is plenty
  pmrem.dispose();
  scene.environment = env.texture;
  scene.environmentIntensity = model === 'drone' ? 0.35 : 0.6;
  const key = new THREE.DirectionalLight('#ffffff', 1.6);
  key.position.set(-3, 8, 6);
  const rim = new THREE.DirectionalLight('#ffe6d2', 0.9);
  rim.position.set(6, 3, -5);
  const rig = new THREE.Group();
  rig.name = 'rig';
  rig.add(gltf.scene);
  if (model === 'dog') rig.add(floorShadow(3.4, 5.2));
  if (model === 'arm') rig.add(floorShadow(4.2, 3.2));
  scene.add(key, rim, rig);
  const joints: Record<string, THREE.Object3D> = {};
  rig.traverse((o) => {
    if (o.name) joints[o.name] = o;
  });
  if (model === 'drone') joints.drone.rotation.order = 'ZXY';
  if (model === 'arm') joints.hand.rotation.order = 'ZYX'; // first upright, then turned about its own axis
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -100, 100);
  camera.position.set(...eye);
  camera.lookAt(0, 0, 0);
  await renderer.compileAsync(scene, camera);
  let last: Pose | null = null;
  const render = (pose: Pose) => {
    last = pose;
    for (const name in pose) {
      const dot = name.indexOf('.');
      joints[name.slice(0, dot)][name[dot + 1] === 'r' ? 'rotation' : 'position'][name[dot + 2] as 'x' | 'y' | 'z'] = pose[name];
    }
    renderer.render(scene, camera);
  };
  return {
    fit(w, h, scale) {
      renderer.setSize(w, h, false);
      camera.left = -w / 2 / scale;
      camera.right = w / 2 / scale;
      camera.top = h / 2 / scale;
      camera.bottom = -h / 2 / scale;
      camera.updateProjectionMatrix();
      if (last) render(last); // resizing empties the canvas
    },
    render,
    dispose() {
      scene.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        o.geometry.dispose();
        (o.material as THREE.Material).dispose();
      });
      env.dispose();
      renderer.dispose();
    },
  };
}
