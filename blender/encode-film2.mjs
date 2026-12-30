// node encode-film2.mjs <public/drone> <path of the sharp module> <film2 folder> [shots]
import { readdirSync, mkdirSync } from 'node:fs'; import { pathToFileURL } from 'node:url';
const [, , out, mod, src, only] = process.argv; const sharp = (await import(pathToFileURL(mod + '/dist/index.mjs').href)).default;
const PAGE = [0xE8, 0xEB, 0xEC], GLOW = [0xEC, 0xEF, 0xF0]; // PAGE must match `ground` in tailwind.config.js
const smooth = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
let mask; const jobs = []; const total = {};
const one = async (shot, f) => {
  const file = `${src}/${shot}/${f}`, n = String(+f.slice(1, 5)).padStart(3, '0'), fly = ['left', 'right', 'top', 'bottom'].includes(shot); let img;
  if (fly) img = () => sharp(file); // transparent: it crosses the page
  else {
    const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); const { width: w, height: h } = info;
    mask ??= Float32Array.from({ length: w * h }, (_, i) => { const x = (i % w) / w, y = Math.floor(i / w) / h, side = 0.02 + 0.13 * smooth((y - 0.6) / 0.14); return smooth(x / side) * smooth((1 - x) / side) * smooth((1 - y) / 0.05); });
    const rgb = Buffer.alloc(w * h * 3);
    for (let i = 0; i < mask.length; i++) { const a = (data[i * 4 + 3] / 255) * mask[i], g = smooth(1 - Math.hypot((i % w) / w - 0.5, (Math.floor(i / w) / h - 0.45) * 0.95) / 0.47); for (let k = 0; k < 3; k++) rgb[i * 3 + k] = Math.round(data[i * 4 + k] * a + (PAGE[k] + (GLOW[k] - PAGE[k]) * g) * (1 - a)); }
    img = () => sharp(rgb, { raw: { width: w, height: h, channels: 3 } });
  }
  for (const [s, width, quality] of [['lg', shot === 'plates' ? 1100 : 1000, shot === 'plates' ? 84 : 72], ['sm', 640, 70]]) { mkdirSync(`${out}/${s}/${shot}`, { recursive: true }); const r = await img().resize({ width }).webp({ quality, alphaQuality: 80, effort: 5 }).toFile(`${out}/${s}/${shot}/${n}.webp`); (total[shot] ??= { lg: 0, sm: 0 })[s] += r.size; }
};
for (const shot of only?.split(',') ?? ['plates', 'land', 'anat', 'left', 'right', 'top', 'bottom']) for (const f of readdirSync(`${src}/${shot}`).filter((x) => x.endsWith('.png'))) jobs.push([shot, f]);
await Promise.all(Array.from({ length: 6 }, async () => { while (jobs.length) await one(...jobs.shift()); }));
for (const [k, v] of Object.entries(total)) console.log(k, `lg ${(v.lg / 1e6).toFixed(2)} MB, sm ${(v.sm / 1e6).toFixed(2)} MB`);
