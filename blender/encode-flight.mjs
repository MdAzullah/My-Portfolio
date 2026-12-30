// Flight pictures (transparent) -> one .mp4 per side: colour on top, transparency below; the page joins them again on the graphics card.
// node encode-flight.mjs <public/drone> <sharp module> <blender.exe> <frames folder> <fps> [sides]
import { resolve } from 'node:path'; import { pathToFileURL } from 'node:url'; import { mkdirSync, readdirSync, rmSync } from 'node:fs'; import { execFileSync } from 'node:child_process';
const [, , outArg, mod, blender, src, fps, only] = process.argv; const sharp = (await import(pathToFileURL(mod + '/dist/index.mjs').href)).default; const P = import.meta.dirname.replaceAll('\\', '/');
const out = resolve(outArg).replaceAll('\\', '/'); // Blender needs the full path
const CUT = 0.68; // the drone never reaches the lower part of the picture; must match CUT in DroneFilm.tsx
for (const side of only?.split(',') ?? ['left', 'right', 'top', 'bottom']) {
  const files = readdirSync(`${src}/${side}`).filter((f) => f.endsWith('.png')).sort(); let lowest = 0;
  for (const [s, W] of [['lg', 1100], ['sm', 640]]) {
    const H = Math.round((W * (5 / 6) * CUT) / 2) * 2, tmp = `${P}/film60/pack-${side}-${s}`; rmSync(tmp, { recursive: true, force: true }); mkdirSync(tmp, { recursive: true }); mkdirSync(`${out}/${s}`, { recursive: true });
    const todo = files.map((f, i) => [f, i]);
    await Promise.all(Array.from({ length: 6 }, async () => { while (todo.length) {
      const [f, i] = todo.shift(); const { data, info } = await sharp(`${src}/${side}/${f}`).resize({ width: W }).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); const b = Buffer.alloc(W * H * 2 * 3);
      for (let y = 0; y < info.height; y++) for (let x = 0; x < W; x++) { const k = (y * W + x) * 4, a = data[k + 3]; if (y >= H) { if (a > 8) lowest = Math.max(lowest, y / info.height); continue; } const o = (y * W + x) * 3, q = o + W * H * 3; b[o] = data[k] * a / 255; b[o + 1] = data[k + 1] * a / 255; b[o + 2] = data[k + 2] * a / 255; b[q] = b[q + 1] = b[q + 2] = a; }
      await sharp(b, { raw: { width: W, height: H * 2, channels: 3 } }).png({ compressionLevel: 1 }).toFile(`${tmp}/f${String(i).padStart(4, '0')}.png`);
    } }));
    execFileSync(blender, ['--background', '--factory-startup', '--python-exit-code', '3', '--python', `${P}/encode-mp4.py`, '--', tmp, `${out}/${s}/${side}.mp4`, String(W), String(H * 2), fps, 'MEDIUM'], { stdio: 'ignore', timeout: 120000 }); rmSync(tmp, { recursive: true });
  }
  console.log(side, files.length, 'pictures', lowest ? `CUT OFF at ${lowest.toFixed(2)}` : 'nothing cut off');
}
