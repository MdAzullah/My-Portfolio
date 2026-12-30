import { useEffect, useRef } from 'react';
import { BASE } from '../data/content';
import { reducedMotion, verySlow } from '../lib/device';

/** Short silent loop rendered in Blender. It loads and plays only while on screen; with reduced motion the picture stays still. */
const LoopVideo = ({ name, alt }: { name: string; alt: string }) => {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current;
    if (!v || reducedMotion() || verySlow()) return;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) v.play().catch(() => {}); // blocked autoplay (battery saver): the poster stays
      else v.pause();
    }, { threshold: 0.25 });
    io.observe(v);
    return () => io.disconnect();
  }, []);
  return (
    <video ref={ref} className="aspect-[5/3] w-full bg-[#DDE3E5] object-cover" width={720} height={432} poster={`${BASE}projects/${name}.webp`} src={`${BASE}projects/${name}.mp4`} preload="none" muted loop playsInline role="img" aria-label={alt} />
  );
};
export default LoopVideo;
