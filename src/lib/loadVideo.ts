export async function fetchVideo(url: string, signal: AbortSignal) {
  const r = await fetch(url, { signal });
  if (!r.ok || !r.headers.get('content-type')?.startsWith('video')) throw new Error(`${url} ${r.status}`);
  return r.blob();
}

/** Downloads a whole silent video first, so that playing it never waits for the network. */
export async function loadVideo(video: HTMLVideoElement, from: string | Promise<Blob>, signal: AbortSignal) {
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  const src = URL.createObjectURL(await (typeof from === 'string' ? fetchVideo(from, signal) : from));
  signal.addEventListener('abort', () => URL.revokeObjectURL(src), { once: true });
  await new Promise<void>((ok, no) => {
    video.oncanplaythrough = () => ok();
    video.onerror = () => no(new Error('video'));
    video.src = src;
    video.load();
  });
}
