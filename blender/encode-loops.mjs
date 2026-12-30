// Puts the loop frames on the card colour, writes the poster, then lets Blender make the .mp4.
// node encode-loops.mjs <output folder> <path of the sharp module> <blender.exe> [names]
import { pathToFileURL } from 'node:url'; import { mkdirSync, readdirSync } from 'node:fs'; import { execFileSync } from 'node:child_process';
const [, , out, mod, blender, names] = process.argv; const sharp = (await import(pathToFileURL(mod + '/dist/index.mjs').href)).default; const P = import.meta.dirname.replaceAll('\\', '/');
const POSTER = { aerovane: 20, amr: 60, beacon: 66, home: 50, search: 60, bank: 45 };
await Promise.all((names?.split(',') ?? Object.keys(POSTER)).map(async (n) => {
  const src = `${P}/loops/${n}`, flat = `${P}/loops/${n}-flat`; mkdirSync(flat, { recursive: true });
  const files = readdirSync(src).filter((f) => /^f\d+\.png$/.test(f)); if (files.length !== 96) throw new Error(`${n}: ${files.length} frames`);
  for (const f of files) await sharp(`${src}/${f}`).flatten({ background: '#DDE3E5' }).png({ compressionLevel: 2 }).toFile(`${flat}/${f}`);
  await sharp(`${flat}/f${String(POSTER[n]).padStart(4, '0')}.png`).webp({ quality: 84 }).toFile(`${out}/${n}.webp`);
  execFileSync(blender, ['--background', '--factory-startup', '--python-exit-code', '3', '--python', `${P}/encode-mp4.py`, '--', flat, `${out}/${n}.mp4`], { stdio: 'ignore', timeout: 60000 });
  console.log(n, 'done');
}));
