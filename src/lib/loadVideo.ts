/** Downloads a whole silent video first, so that playing it never waits for the network. */
export async function loadVideo(video: HTMLVideoElement, url: string, signal: AbortSignal) {
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  const r = await fetch(url, { signal });
  if (!r.ok || !r.headers.get('content-type')?.startsWith('video')) throw new Error(`${url} ${r.status}`);
  const src = URL.createObjectURL(await r.blob());
  signal.addEventListener('abort', () => URL.revokeObjectURL(src), { once: true });
  await new Promise<void>((ok, no) => {
    video.oncanplaythrough = () => ok();
    video.onerror = () => no(new Error('video'));
    video.src = src;
    video.load();
  });
}
