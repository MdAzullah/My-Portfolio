import { useEffect, useRef } from 'react';

const dash = (color: string) => ({
  backgroundImage: `linear-gradient(to bottom, ${color} 60%, transparent 60%)`,
  backgroundSize: '2px 12px',
});

/** Dashed path down the left edge; the orange part fills as the visitor scrolls. */
const FlightPath = () => {
  const fill = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const rail = fill.current?.parentElement;
      if (!rail || !fill.current) return;
      const r = rail.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, (window.innerHeight * 0.5 - r.top) / r.height));
      fill.current.style.height = `${p * 100}%`;
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);
  return (
    <div aria-hidden className="pointer-events-none absolute left-5 md:left-10 top-[9.5rem] md:top-[7rem] bottom-48 w-[2px] -translate-x-1/2 md:translate-x-0" style={dash('rgba(142,152,156,0.35)')}>
      <div ref={fill} className="absolute inset-x-0 top-0" style={dash('#FF6A13')} />
    </div>
  );
};
export default FlightPath;
