import { useEffect, useRef, type ReactNode } from 'react';

type Props = { id: string; wp: number; total: number; title: string; active: boolean; children: ReactNode };

const GLYPHS = 'ABCDEFGHKMNPRSTUVWXZ0123456789';

/** Title resolves out of scrambled characters the first time it comes into view (a link acquiring its signal). */
const useDecode = (title: string) => {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
    let raf = 0;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      const start = performance.now();
      const DUR = 650;
      const tick = (now: number) => {
        const t = Math.min(1, (now - start) / DUR);
        const fixed = Math.floor(t * t * (title.length + 1)); // settles left to right, faster at the end
        el.textContent = [...title].map((c, i) => (i < fixed || c === ' ' ? c : GLYPHS[(Math.random() * GLYPHS.length) | 0])).join('');
        if (t < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }, { threshold: 0.6 });
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
      el.textContent = title;
    };
  }, [title]);
  return ref;
};

/** A mission waypoint: node on the flight path + section heading. */
const Section = ({ id, wp, total, title, active, children }: Props) => {
  const titleRef = useDecode(title);
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="relative py-20 md:py-28 pl-12 pr-4 md:pl-32 md:pr-12">
      <div aria-hidden className="absolute left-5 md:left-10 top-[5.6rem] md:top-[7.6rem] flex items-center gap-3 -translate-x-1/2 md:translate-x-[-7px]">
        <span className="relative block size-3.5">
          <span className={`absolute inset-0 rotate-45 border-2 transition-colors ${active ? 'border-signal bg-signal' : 'border-mute bg-ground'}`} />
          {active && <span className="wp-ping absolute inset-0 rotate-45 border border-signal opacity-0" />}
        </span>
        <span className={`hidden md:block font-mono text-xs tabular transition-colors ${active ? 'text-signal' : 'text-mute'}`}>
          WP{wp}/{total}
        </span>
      </div>
      <div className="mx-auto max-w-6xl">
        <h2 id={`${id}-title`} aria-label={title} className="h2 mb-12 md:mb-16">
          <span ref={titleRef} aria-hidden>{title}</span>
        </h2>
        {children}
      </div>
    </section>
  );
};
export default Section;
