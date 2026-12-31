import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { BASE, skills } from '../data/content';
import type { ArmHandle, Point } from '../robots/Arm';
import { modest, reducedMotion } from '../lib/device';
import Section from './Section';

const BOX = 'flex h-11 w-full items-center rounded-2xl px-3.5 py-2 text-left text-[0.83rem] tracking-[-0.02em] sm:rounded-3xl sm:p-4 sm:text-base font-medium leading-tight sm:h-20 sm:items-end';

const useBeforePaint = typeof window === 'undefined' ? useEffect : useLayoutEffect; // React warns about the second one while the page is prepared in Node

/**
 * Moves the page along with the carried box, so the visitor travels with the arm from the list to the work plate.
 * Tied to the box's own path: same start, same speed, same stop. Ends with the plate in the middle of the screen.
 */
function follow(from: Point, to: Point, dock: HTMLElement, plate: HTMLElement) {
  const phone = window.innerWidth < 768;
  const HEAD = phone ? 76 : 84; // floating menu
  const FOOT = phone ? 76 : 0; // links at the bottom
  const r = plate.getBoundingClientRect();
  const d = dock.getBoundingClientRect();
  const room = window.innerHeight - HEAD - FOOT;
  const middle = HEAD + Math.max(0, (room - r.height) / 2); // where the plate's top should end
  const seen = wide() ? d.top > HEAD && d.bottom < window.innerHeight - 40 : r.top >= HEAD && r.bottom <= window.innerHeight - FOOT;
  // a plate taller than the screen: keep some space above, the hand comes down there
  const way = seen ? 0 : r.top - Math.max(middle, Math.min(HEAD + 90, window.innerHeight * 0.3));
  const start = window.scrollY;
  const end = Math.round(start + way);
  const across = Math.abs(to.x - from.x) > Math.abs(to.y - from.y);
  let k = 0;
  let on = Math.abs(way) > 4;
  const stop = () => {
    on = false;
    for (const type of ['wheel', 'touchstart', 'keydown'] as const) removeEventListener(type, stop);
  };
  if (on) for (const type of ['wheel', 'touchstart', 'keydown'] as const) addEventListener(type, stop, { passive: true }); // the visitor takes over
  return {
    /** Returns how far the browser's rounding put the page from where it should be. */
    move(p: Point) {
      if (!on) return 0;
      k = Math.max(k, Math.min(1, across ? (p.x - from.x) / (to.x - from.x) : (p.y - from.y) / (to.y - from.y)));
      const want = start + (end - start) * k;
      window.scrollTo({ top: Math.round(want), behavior: 'instant' });
      const off = window.scrollY - want;
      return Math.abs(off) < 2 ? off : 0; // more: the page has reached its end
    },
    stop,
  };
}

/** Is there an arm on this device? */
const withArm = () => !modest() && !reducedMotion();
const wide = () => window.matchMedia('(min-width: 1024px)').matches;

/**
 * Click a skill and the robot arm (src/robots/Arm.ts) lifts its box and sets it on the panel, which then shows that skill.
 * On phones and tablets the arm rides on a lift beside the list. Without the arm (reduced motion, weak device, no WebGL) the box simply changes place at once.
 */
const Skills = () => {
  const [docked, setDocked] = useState(0); // box on the panel; the panel describes it
  const [chosen, setChosen] = useState(0); // last one clicked
  const [held, setHeld] = useState<number | null>(null); // box in the robot's hand
  const area = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const stand = useRef<HTMLDivElement>(null);
  const dock = useRef<HTMLDivElement>(null);
  const ghost = useRef<HTMLDivElement>(null);
  const ghostAt = useRef<Point & { w: number }>({ x: 0, y: 0, w: 0 });
  const arm = useRef<ArmHandle | null>(null);
  const carriage = useRef<HTMLDivElement>(null);
  const early = useRef<(() => void) | null>(null);
  const broken = useRef(false);
  const rail = useRef<HTMLDivElement>(null);
  const still = useRef<HTMLImageElement>(null);
  const [hasArm] = useState(withArm);
  const s = skills[docked];

  useEffect(() => {
    const el = area.current;
    const cv = canvas.current;
    if (!el || !cv || !hasArm) return;
    const gone = new AbortController();
    /** Phones and tablets: puts rail, platform and the still picture of the arm in place, and tells the live arm where to stand. */
    const placeLift = () => {
      const c = cv.parentElement!.getBoundingClientRect();
      const r = stand.current!.getBoundingClientRect();
      const box = el.querySelector('li')!.getBoundingClientRect();
      const x = Math.min(r.left + r.width * 0.68, r.left + 190) - c.left;
      const far = box.left + box.width / 2 - c.left;
      const unit = (x - far) / 5.4; // same scale as in Arm.ts
      const rest = r.top + r.height * 0.5 - c.top;
      const top = r.top - c.top;
      const end = dock.current!.getBoundingClientRect().top - c.top + unit * 1.8 + 12; // lowest stop: at the panel's slot
      const px = (n: number) => `${n}px`;
      const onLift = (y: number) => {
        if (carriage.current) carriage.current.style.transform = `translateY(${y}px)`;
        if (still.current) still.current.style.display = 'none'; // the live arm is there now
      };
      Object.assign(carriage.current!.style, { left: px(x), width: px(unit * 2.5), marginLeft: px(unit * -1.25) });
      Object.assign(rail.current!.style, { left: px(x), top: px(top), height: px(end - top) });
      if (!arm.current) {
        carriage.current!.style.transform = `translateY(${rest}px)`;
        Object.assign(still.current!.style, { left: px(x - unit * 4.5), top: px(rest - unit * 4.85), width: px(unit * 5.8) }); // measured on the picture
      }
      return { x, y: r.bottom - c.top, lift: { far, rest, onLift } };
    };
    const ro = new ResizeObserver(() => {
      if (!wide() && !arm.current) placeLift(); // the live arm follows size changes by itself
    });
    ro.observe(el);
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      import('../robots/Arm').then(({ createArm }) => createArm(cv, () => {
        const c = cv.parentElement!.getBoundingClientRect();
        const r = stand.current!.getBoundingClientRect();
        if (!wide()) return placeLift();
        return { x: r.left + r.width / 2 - c.left, y: r.bottom - c.top - 26 };
      }, gone.signal)).then((a) => {
        if (gone.signal.aborted) a.dispose();
        else {
          arm.current = a;
          early.current?.(); // chosen while the arm was still loading
        }
      }).catch(() => {
        broken.current = true;
        early.current?.();
      });
    }, { rootMargin: '2500px' });
    io.observe(el);
    return () => {
      gone.abort();
      ro.disconnect();
      io.disconnect();
      arm.current?.dispose();
      arm.current = null;
    };
  }, [hasArm]);

  const placeGhost = () => {
    const g = ghost.current;
    if (g) g.style.transform = `translate(${ghostAt.current.x - ghostAt.current.w / 2}px, ${ghostAt.current.y}px)`;
  };
  useBeforePaint(placeGhost, [held]);

  const pick = (i: number, button: HTMLElement) => {
    if (i === chosen) return;
    setChosen(i);
    early.current = null;
    if (!arm.current && hasArm && !broken.current) {
      const go = () => {
        if (early.current !== go) return; // another skill was chosen meanwhile
        early.current = null;
        carry(i, button);
      };
      early.current = go;
      setTimeout(go, 6000); // never keep the visitor waiting longer
    } else carry(i, button);
  };

  const carry = (i: number, button: HTMLElement) => {
    const a = arm.current;
    const cv = canvas.current;
    const plate = dock.current?.parentElement;
    if (!a || !cv || !cv.clientWidth || !dock.current || !plate) {
      setDocked(i);
      if (!wide()) dock.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      return;
    }
    const c = cv.parentElement!.getBoundingClientRect();
    const top = (el: HTMLElement) => {
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2 - c.left, y: r.top - c.top };
    };
    const from = top(button);
    const w = button.offsetWidth;
    const to = top(dock.current);
    let trip: ReturnType<typeof follow> | null = null;
    a.run({
      from,
      to,
      onGrab: () => {
        trip = follow(from, to, dock.current!, plate);
        ghostAt.current = { ...from, w };
        setHeld(i);
      },
      onMove: (p) => {
        const off = trip?.move(p) ?? 0;
        ghostAt.current = { x: p.x, y: p.y + off, w };
        placeGhost();
        return off;
      },
      onDrop: () => {
        trip?.stop();
        setHeld(null);
        setDocked(i);
      },
    });
  };

  const width = hasArm ? 'w-[11rem] max-w-full sm:w-[11.6rem]' : 'sm:w-[11.6rem]';
  return (
    <Section id="skills" title="Skills" intro="Select a skill to see the tools and the projects that use it.">
      <div ref={area} className={`relative grid gap-y-8 lg:grid-cols-[24rem_minmax(11rem,16rem)_1fr] ${hasArm ? 'grid-cols-[minmax(0,11rem)_minmax(6.5rem,1fr)] sm:grid-cols-[24rem_minmax(9rem,1fr)]' : ''}`}>
        <ul className={`grid self-start lg:grid-cols-2 lg:gap-3 ${hasArm ? 'gap-2 sm:grid-cols-2 sm:gap-3' : 'grid-cols-2 gap-3 sm:grid-cols-3'}`} aria-label="Choose a skill">
          {skills.map((k, i) => {
            const away = i === held || (i === docked && held === null);
            return (
              <li key={k.name}>
                <button
                  type="button"
                  aria-pressed={i === chosen}
                  aria-controls="work-plate"
                  onClick={(e) => pick(i, e.currentTarget)}
                  className={`${BOX} border ${away ? 'border-dashed border-edge text-mute' : i === chosen ? 'border-safety bg-white' : 'border-white bg-white transition-colors hover:border-ink'}`}
                >
                  {k.name}
                </button>
              </li>
            );
          })}
        </ul>
        <div ref={stand} aria-hidden className={hasArm ? '' : 'hidden lg:block'} />
        <div id="work-plate" aria-live="polite" className={`min-h-[28rem] rounded-card bg-white p-6 md:p-8 lg:col-span-1 ${hasArm ? 'col-span-2' : ''}`}>
          <div ref={dock} className={`${width} h-11 scroll-mb-64 scroll-mt-28 sm:h-20 rounded-2xl sm:rounded-3xl ${held !== null ? 'border border-dashed border-edge' : ''}`}>
            {held === null && <h3 className={`${BOX} bg-ink text-ground`}>{s.name}</h3>}
          </div>
          <div className={`transition-opacity duration-200 sm:max-lg:max-w-[28rem] ${held !== null ? 'opacity-20' : ''}`}>
            <h4 className="mt-6 text-sm font-medium text-mute">Tools</h4>
            <ul className="mt-3 flex flex-wrap gap-1.5">
              {s.tools.map((t) => <li key={t} className="chip">{t}</li>)}
            </ul>
            {s.usedIn.length > 0 && (
              <>
                <h4 className="mt-6 text-sm font-medium text-mute">Used in</h4>
                <ul className="mt-2 space-y-1">
                  {s.usedIn.map((p) => (
                    <li key={p.id}><a href={`#project-${p.id}`} className="underline decoration-edge hover:text-signal hover:decoration-signal">{p.title}</a></li>
                  ))}
                </ul>
              </>
            )}
            {s.note && <p className="mt-4 max-w-[55ch] text-ink/80">{s.note}</p>}
          </div>
        </div>
        <div aria-hidden className={`pointer-events-none absolute -inset-x-4 -top-24 sm:-inset-x-6 bottom-0 z-10 md:inset-x-0 lg:-top-44 ${hasArm ? '' : 'hidden'}`}>
          <div className="absolute inset-0 lg:hidden">
            <div ref={rail} className="arm-rail absolute" />
            <div ref={carriage} className="arm-carriage absolute left-0 top-0" />
            <img ref={still} src={`${BASE}robots/arm.webp`} alt="" width={696} height={624} decoding="async" className="absolute h-auto w-0 max-w-none" />
          </div>
          {held !== null && (
            <div ref={ghost} className="absolute left-0 top-0" style={{ width: ghostAt.current.w }}>
              <span className={`${BOX} bg-ink text-ground shadow-[0_18px_30px_-12px_rgba(20,25,28,0.55)]`}>{skills[held].name}</span>
            </div>
          )}
          <canvas ref={canvas} className="absolute left-0 top-0 size-full opacity-0 will-change-transform lg:transition-opacity lg:duration-700" />
        </div>
      </div>
    </Section>
  );
};
export default Skills;
