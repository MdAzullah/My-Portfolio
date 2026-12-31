import { createEngine, type Engine } from './engine';
import type { ToWorker } from './scene';

let engine: Engine | null = null;
const post = (m: 'able' | 'unable' | 'ready' | 'failed' | 'drawn') => self.postMessage(m);

self.onmessage = async ({ data }: MessageEvent<ToWorker>) => {
  if (data.type === 'start') {
    try {
      engine = await createEngine(data.canvas, data.options);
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

// asked before the page hands over its canvas, because that cannot be undone
const probe = typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(1, 1).getContext('webgl2') : null;
post(probe ? 'able' : 'unable');
probe?.getExtension('WEBGL_lose_context')?.loseContext();
