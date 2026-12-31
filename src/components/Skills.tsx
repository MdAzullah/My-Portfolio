import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { skills } from '../data/content';
import type { ArmHandle, Point } from '../robots/Arm';
import { modest } from '../lib/device';
import Section from './Section';

const BOX = 'flex h-14 w-full items-center p-3 text-left font-display text-lg font-semibold uppercase leading-tight sm:h-20 sm:items-end';

/**
 * Click a skill and the robot arm (src/robots/Arm.ts) lifts its box and sets it on the panel, which then shows that skill.
 * Without the arm (small screens, reduced motion, no WebGL) the box simply changes place at once.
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
  const s = skills[docked];

  useEffect(() => {
    const el = area.current;
    const cv = canvas.current;
    if (!el || !cv || modest() || !window.matchMedia('(min-width: 1024px) and (prefers-reduced-motion: no-preference)').matches) return;
    const gone = new AbortController();
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      import('../robots/Arm').then(({ createArm }) => createArm(cv, () => {
        const c = cv.getBoundingClientRect();
        const r = stand.current!.getBoundingClientRect();
        return { x: r.left + r.width / 2 - c.left, y: r.bottom - c.top - 26 };
      }, gone.signal)).then((a) => {
        if (gone.signal.aborted) a.dispose();
        else arm.current = a;
      }).catch(() => {});
    }, { rootMargin: '4000px' });
    io.observe(el);
    return () => {
      gone.abort();
      io.disconnect();
      arm.current?.dispose();
      arm.current = null;
    };
  }, []);

  const placeGhost = () => {
    const g = ghost.current;
    if (g) g.style.transform = `translate(${ghostAt.current.x - ghostAt.current.w / 2}px, ${ghostAt.current.y}px)`;
  };
  useLayoutEffect(placeGhost, [held]);

  const pick = (i: number, button: HTMLElement) => {
    if (i === chosen) return;
    setChosen(i);
    const a = arm.current;
    const cv = canvas.current;
    if (!a || !cv || !cv.clientWidth || !dock.current) {
      setDocked(i);
      return;
    }
    const c = cv.getBoundingClientRect();
    const top = (el: HTMLElement) => {
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2 - c.left, y: r.top - c.top };
    };
    const from = top(button);
    const w = button.offsetWidth;
    a.run({
      from,
      to: top(dock.current),
      onGrab: () => {
        ghostAt.current = { ...from, w };
        setHeld(i);
      },
      onMove: (p) => {
        ghostAt.current = { ...p, w };
        placeGhost();
      },
      onDrop: () => {
        setHeld(null);
        setDocked(i);
      },
    });
  };

  const width = 'sm:w-[11.6rem]';
  return (
    <Section id="skills" title="Skills" tone="panel">
      <p className="-mt-4 mb-8 text-mute md:-mt-8 md:mb-10">Select a skill to see the tools and the projects that use it.</p>
      <div ref={area} className="relative grid gap-8 lg:grid-cols-[24rem_minmax(11rem,16rem)_1fr] lg:gap-x-0">
        <ul className="grid grid-cols-2 gap-3 self-start sm:grid-cols-3 lg:grid-cols-2" aria-label="Choose a skill">
          {skills.map((k, i) => {
            const away = i === held || (i === docked && held === null);
            return (
              <li key={k.name}>
                <button
                  type="button"
                  aria-pressed={i === chosen}
                  aria-controls="work-plate"
                  onClick={(e) => pick(i, e.currentTarget)}
                  className={`${BOX} border ${away ? 'border-dashed border-edge text-mute' : i === chosen ? 'border-signal bg-white' : 'border-edge bg-white transition-colors hover:border-ink'}`}
                >
                  {k.name}
                </button>
              </li>
            );
          })}
        </ul>
        <div ref={stand} aria-hidden className="hidden lg:block" />
        <div id="work-plate" aria-live="polite" className="min-h-[28rem] bg-ground p-6 md:p-8">
          <div ref={dock} className={`${width} h-14 sm:h-20 ${held !== null ? 'border border-dashed border-edge' : ''}`}>
            {held === null && <h3 className={`${BOX} bg-ink text-ground`}>{s.name}</h3>}
          </div>
          <div className={`transition-opacity duration-200 ${held !== null ? 'opacity-20' : ''}`}>
            <h4 className="mt-6 text-sm text-mute">Tools</h4>
            <ul className="mt-2 flex flex-wrap gap-2">
              {s.tools.map((t) => <li key={t} className="border border-edge/60 px-2.5 py-1 text-sm">{t}</li>)}
            </ul>
            {s.usedIn.length > 0 && (
              <>
                <h4 className="mt-6 text-sm text-mute">Used in</h4>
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
        <div aria-hidden className="pointer-events-none absolute inset-x-0 -top-44 bottom-0 z-10 hidden lg:block">
          {held !== null && (
            <div ref={ghost} className="absolute left-0 top-0" style={{ width: ghostAt.current.w }}>
              <span className={`${BOX} bg-ink text-ground shadow-[0_18px_30px_-12px_rgba(20,25,28,0.55)]`}>{skills[held].name}</span>
            </div>
          )}
          <canvas ref={canvas} className="absolute inset-0 size-full opacity-0 transition-opacity duration-700" />
        </div>
      </div>
    </Section>
  );
};
export default Skills;
