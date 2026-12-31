import { useEffect, useRef } from 'react';
import { BASE } from '../data/content';
import { reducedMotion, verySlow } from '../lib/device';

/** Short silent loop rendered in Blender. It loads and plays only while on screen; with reduced motion the picture stays still. */
const LoopVideo = ({ name, alt }: { name: string; alt: string }) => {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    const near = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      near.disconnect();
      v.poster = `${BASE}projects/${name}.webp`;
    }, { rootMargin: '1800px' });
    near.observe(v);
    if (reducedMotion() || verySlow()) return () => near.disconnect();
    let look = 0; // films only start when the visitor stays, not while scrolling past
    const io = new IntersectionObserver(([e]) => {
      clearTimeout(look);
      if (e.isIntersecting) look = window.setTimeout(() => v.play().catch(() => {}), 350); // blocked autoplay (battery saver): the poster stays
      else {
        v.pause();
        if (v.networkState === v.NETWORK_LOADING && v.readyState < 3) v.load(); // scrolled past: stop the download, others need the line
      }
    }, { threshold: 0.25 });
    io.observe(v);
    return () => {
      near.disconnect();
      io.disconnect();
      clearTimeout(look);
    };
  }, [name]);
  return (
    <video ref={ref} className="aspect-[5/3] w-full bg-[#DDE3E5] object-cover" width={720} height={432} src={`${BASE}projects/${name}.mp4`} preload="none" muted loop playsInline role="img" aria-label={alt} />
  );
};
export default LoopVideo;
