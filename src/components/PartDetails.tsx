import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { BASE } from '../data/content';
import { droneParts, type PartId } from '../data/droneParts';
import { reducedMotion } from '../lib/device';

const TURN = 72; // pictures in one full turn, blender/parts.py
export type Rect = { x: number; y: number; w: number; h: number };
const pic = (id: PartId, n: number) => `${BASE}drone/parts/${id}/${String(n).padStart(2, '0')}.webp`;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * One part of the drone, large: it grows out of its place in the drone (`from`) to the middle of the screen, can be turned by dragging,
 * and shrinks back into its place on closing. The page behind is softly blurred.
 */
const PartDetails = ({ id, from, onPick, onClose }: { id: PartId; from: (id: PartId) => Rect | null; onPick: (id: PartId) => void; onClose: () => void }) => {
  const dialog = useRef<HTMLDialogElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const img = useRef<HTMLImageElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const hint = useRef<HTMLParagraphElement>(null);
  const closing = useRef(false);
  const [shown, setShown] = useState(false); // the text comes in once the part is on its way
  const at = droneParts.findIndex((p) => p.id === id);
  const part = droneParts[at];

  /** Transform that puts the close-up exactly over the part in the drone. */
  const inDrone = useCallback(() => {
    const f = from(id);
    const s = stage.current?.getBoundingClientRect();
    if (!f || !s || !s.width) return null;
    const [ox, oy, ow] = part.own;
    const k = f.w / ((ow / 100) * s.width * part.zoom);
    const shift = (o: number) => ((o - 50) / 100) * s.width * part.zoom * k;
    return `translate(${f.x - (s.left + s.width / 2) - shift(ox)}px, ${f.y - (s.top + s.height / 2) - shift(oy)}px) scale(${k})`;
  }, [from, id, part]);

  // open: page behind stays where it is, without a jump from the vanishing scrollbar
  useLayoutEffect(() => {
    const d = dialog.current!;
    const root = document.documentElement;
    const bar = window.innerWidth - root.clientWidth;
    d.showModal();
    root.style.overflow = 'hidden';
    root.style.paddingRight = `${bar}px`;
    return () => {
      root.style.overflow = root.style.paddingRight = '';
      d.close();
    };
  }, []);

  const opened = useRef(false);
  useEffect(() => {
    const s = stage.current!;
    const cv = canvas.current!;
    const calm = reducedMotion();
    setShown(false);
    const late = setTimeout(() => setShown(true), calm ? 0 : 260);
    cv.style.visibility = 'hidden';
    if (!calm) {
      const start = opened.current ? null : inDrone();
      s.animate(start ? [{ transform: start, opacity: 0.2 }, { opacity: 1, offset: 0.15 }, { transform: 'none', opacity: 1 }] : [{ transform: 'translateX(3rem) scale(0.92)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: start ? 750 : 420, easing: 'cubic-bezier(0.22, 0.9, 0.24, 1)', fill: 'backwards' });
    }
    opened.current = true;

    // the other pictures of the turn, every eighth first
    const abort = new AbortController();
    const maps: (ImageBitmap | undefined)[] = [];
    const ctx = cv.getContext('2d')!;
    let angle = 0; // in pictures
    let speed = 0;
    let held: number | null = null;
    let loaded = false;
    let shownAt = -1;
    let raf = 0;
    let last = 0;
    let show = calm ? 1 : 0; // one full turn as a greeting, 0 to 1, once all pictures are there; the visitor's hand ends it
    void (async () => {
      const order: number[] = [];
      for (const step of [8, 4, 2, 1]) for (let i = 0; i < TURN; i += step) if (!order.includes(i)) order.push(i);
      await wait(calm ? 0 : 500); // not during the flight to the middle
      await Promise.all(Array.from({ length: 5 }, async () => {
        for (let i = order.shift(); i !== undefined && !abort.signal.aborted; i = order.shift()) {
          try {
            const r = await fetch(pic(id, i), { signal: abort.signal });
            if (r.ok) maps[i] = await createImageBitmap(await r.blob());
          } catch {
            /* lost picture: its neighbour is shown */
          }
        }
      }));
      if (abort.signal.aborted) maps.forEach((m) => m?.close());
      else {
        loaded = true;
        if (hint.current) hint.current.style.opacity = '1';
      }
    })();
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const f = last ? Math.min((now - last) / 16.7, 3) : 1;
      last = now;
      if (held === null) {
        if (show < 1 && loaded) {
          show = Math.min(1, show + (f * 16.7) / 3200);
          angle = TURN * show * show * (3 - 2 * show);
        } else {
          speed *= Math.pow(0.93, f); // rolls on a little after letting go
          angle += speed * f;
        }
      }
      angle = ((angle % TURN) + TURN) % TURN;
      // always one sharp picture: the nearest that has arrived
      let i = -1;
      for (let d = 0; d <= TURN / 2 && i < 0; d++) for (const n of [Math.round(angle) - d, Math.round(angle) + d]) if (i < 0 && maps[(n + TURN) % TURN]) i = (n + TURN) % TURN;
      const m = maps[i];
      if (!m || i === shownAt) return;
      shownAt = i;
      if (cv.width !== m.width) cv.width = cv.height = m.width;
      ctx.clearRect(0, 0, cv.width, cv.height);
      ctx.drawImage(m, 0, 0);
      cv.style.visibility = 'visible';
      if (img.current) img.current.style.visibility = 'hidden';
    };
    raf = requestAnimationFrame(tick);

    const down = (e: PointerEvent) => {
      if ((e.target as Element).closest('button')) return;
      held = e.clientX;
      show = 1;
      speed = 0;
      s.setPointerCapture(e.pointerId);
      if (hint.current) hint.current.style.opacity = '0';
    };
    const move = (e: PointerEvent) => {
      if (held === null) return;
      const d = ((e.clientX - held) / s.clientWidth) * TURN * 0.8;
      held = e.clientX;
      angle += d;
      speed = d * 0.4;
    };
    const up = () => (held = null);
    s.addEventListener('pointerdown', down);
    s.addEventListener('pointermove', move);
    s.addEventListener('pointerup', up);
    s.addEventListener('pointercancel', up);
    return () => {
      abort.abort();
      clearTimeout(late);
      cancelAnimationFrame(raf);
      maps.forEach((m) => m?.close());
      s.removeEventListener('pointerdown', down);
      s.removeEventListener('pointermove', move);
      s.removeEventListener('pointerup', up);
      s.removeEventListener('pointercancel', up);
    };
  }, [id, inDrone]);

  const close = async () => {
    if (closing.current) return;
    closing.current = true;
    const end = reducedMotion() ? null : inDrone();
    dialog.current?.classList.add('leaving');
    if (end) await stage.current?.animate([{ transform: 'none', opacity: 1 }, { opacity: 1, offset: 0.7 }, { transform: end, opacity: 0 }], { duration: 480, easing: 'cubic-bezier(0.5, 0, 0.2, 1)', fill: 'forwards' }).finished.catch(() => {});
    onClose();
  };
  const step = (n: number) => onPick(droneParts[(at + n + droneParts.length) % droneParts.length].id);
  const round = 'grid size-12 shrink-0 place-items-center rounded-full transition-colors';

  return (
    <dialog
      ref={dialog}
      aria-labelledby="part-name"
      className="part-details"
      onCancel={(e) => {
        e.preventDefault();
        void close();
      }}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') step(1);
        if (e.key === 'ArrowLeft') step(-1);
      }}
      onClick={(e) => {
        if (!(e.target as Element).closest('[data-keep]')) void close(); // anywhere beside the part and the text
      }}
    >
      <div className="part-grid">
        <div ref={stage} data-keep className="part-stage">
          <img key={id} ref={img} src={pic(id, 0)} alt={`${part.name}, close up (illustrative 3D model)`} width={1000} height={1000} draggable={false} className="absolute inset-0 size-full" style={{ transform: `scale(${part.zoom})` }} />
          <canvas ref={canvas} aria-hidden className="absolute inset-0 size-full" style={{ transform: `scale(${part.zoom})` }} />
          <span aria-hidden className="part-shadow" />
          <p ref={hint} className="part-hint">Drag to turn</p>
        </div>
        <div data-keep className={`part-card ${shown ? 'shown' : ''}`}>
          <div key={id} aria-live="polite">
            <p className="text-sm font-medium text-signal">{part.note}</p>
            <h2 id="part-name" className="mt-1 pr-14 text-4xl font-semibold leading-none tracking-[-0.05em] md:text-[2.6rem]">{part.name}</h2>
            <p className="mt-4 leading-relaxed text-ink/85">{part.does}</p>
            <dl className="mt-5 divide-y divide-line/70 rounded-2xl bg-ground px-4">
              {part.facts.map(([k, v]) => (
                <div key={k} className="grid grid-cols-[6.4rem_1fr] gap-3 py-2.5 text-[0.93rem] leading-snug">
                  <dt className="text-mute">{k}</dt>
                  <dd className="font-medium">{v}</dd>
                </div>
              ))}
            </dl>
            {part.work && <p className="mt-2 rounded-2xl bg-ink px-4 py-3 text-[0.95rem] leading-normal text-ground"><span className="block text-sm text-ground/65">Where I used it</span>{part.work}</p>}
          </div>
        </div>
      </div>
      <div data-keep className="part-nav">
        <button type="button" onClick={() => step(-1)} aria-label="Previous part" className={`${round} text-white hover:bg-white/15`}><ChevronLeft className="size-5" aria-hidden /></button>
        <span className="tabular min-w-[3.2rem] text-center text-sm font-medium text-white">{at + 1} / {droneParts.length}</span>
        <button type="button" onClick={() => step(1)} aria-label="Next part" className={`${round} text-white hover:bg-white/15`}><ChevronRight className="size-5" aria-hidden /></button>
      </div>
      <button type="button" autoFocus onClick={() => void close()} aria-label="Close" className={`part-close ${round} bg-ink text-white hover:bg-safety hover:text-ink`}><X className="size-5" aria-hidden /></button>
    </dialog>
  );
};
export default PartDetails;
