// The last pictures of an arrival (drone standing still in the air, half a turn of the propellers) -> transparent webp, repeated on the page while it hovers.
// node encode-hover.mjs <public/drone> <sharp module> <film60/bottom>
import { mkdirSync, readdirSync } from 'node:fs'; import { pathToFileURL } from 'node:url';
const [, , out, mod, src] = process.argv; const sharp = (await import(pathToFileURL(mod + '/dist/index.mjs').href)).default; const CUT = 0.68; // as in encode-flight.mjs
const last = readdirSync(src).filter((f) => f.endsWith('.png')).sort().slice(-6);
for (const [s, W] of [['lg', 1100], ['sm', 640]]) { mkdirSync(`${out}/${s}/hover`, { recursive: true }); let n = 0; for (const [i, f] of last.entries()) n += (await sharp(`${src}/${f}`).resize({ width: W }).extract({ left: 0, top: 0, width: W, height: Math.round((W * (5 / 6) * CUT) / 2) * 2 }).webp({ quality: 86, alphaQuality: 92, effort: 6 }).toFile(`${out}/${s}/hover/${i}.webp`)).size; console.log(s, Math.round(n / 1000), 'kB'); }
