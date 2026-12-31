import { createEngine, loadModel, type Engine } from './engine';
import type { FromWorker, ToWorker } from './scene';

let engine: Engine | null = null;
let model: ReturnType<typeof loadModel> | null = null;
const post = (m: FromWorker) => self.postMessage(m);

post('awake'); // the code has arrived

self.onmessage = async ({ data }: MessageEvent<ToWorker>) => {
  if (data.type === 'load') {
    model = loadModel(data.url);
    model.then(() => post('loaded'), () => post('failed'));
  } else if (data.type === 'probe') {
    // asked before the page hands over its canvas, because that cannot be undone
    const gl = typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(1, 1).getContext('webgl2') : null;
    post(gl ? 'able' : 'unable');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  } else if (data.type === 'start') {
    try {
      engine = await createEngine(data.canvas, data.options, model!);
      post('ready');
    } catch {
      post('failed');
    }
  } else if (data.type === 'fit') engine?.fit(data.w, data.h, data.scale);
  else {
    engine?.render(data.pose);
    post('drawn');
  }
};
