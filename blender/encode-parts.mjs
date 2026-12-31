// Turning parts -> webp for the page. node encode-parts.mjs <public/drone/parts> <sharp module> <frames folder> [size]
import { mkdirSync, readdirSync, statSync } from 'node:fs'; import { pathToFileURL } from 'node:url';
const [, , out, mod, src, size = '1000'] = process.argv; const sharp = (await import(pathToFileURL(mod + '/dist/index.mjs').href)).default; let sum = 0;
for (const k of readdirSync(src).filter((f) => statSync(`${src}/${f}`).isDirectory())) { mkdirSync(`${out}/${k}`, { recursive: true }); const todo = readdirSync(`${src}/${k}`).filter((f) => f.endsWith('.png')); let n = 0;
  await Promise.all(Array.from({ length: 6 }, async () => { for (let f = todo.shift(); f; f = todo.shift()) { const i = await sharp(`${src}/${k}/${f}`).resize(+size).webp({ quality: 82, alphaQuality: 90, effort: 5 }).toFile(`${out}/${k}/${f.replace('.png', '.webp')}`); n += i.size; } })); sum += n; console.log(k, Math.round(n / 1000), 'kB'); } console.log('all', Math.round(sum / 1000), 'kB');
