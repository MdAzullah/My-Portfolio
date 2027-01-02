import { lazy, Suspense, useState } from 'react';
import { Gamepad2 } from 'lucide-react';
import { BASE } from '../data/content';
import Section from './Section';

const GameView = lazy(() => import('../game/GameView')); // the 3D code loads on the first click

/** Invitation to the flight game. The game itself fills the screen. */
const Fly = () => {
  const [open, setOpen] = useState(false);
  return (
    <Section id="fly" title="Fly it yourself">
      <div className="rise relative overflow-hidden rounded-card bg-[#DDE5E7]">
        <img src={`${BASE}game/poster.webp`} alt="Drone flying towards an orange gate over a miniature test site" width={1600} height={900} loading="lazy" decoding="async" className="h-[30rem] w-full object-cover md:h-[36rem]" />
        <div className="absolute inset-x-2 bottom-2 rounded-[1.4rem] bg-white p-5 md:inset-x-auto md:bottom-5 md:left-5 md:max-w-[27rem] md:p-7">
          <p className="text-2xl font-semibold leading-tight tracking-[-0.04em] md:text-3xl">Nine gates, one battery, one landing</p>
          <p className="mt-2 leading-relaxed text-ink/80">Take the drone around a small test site. The keys work like the two sticks of a real transmitter; on a phone you get both sticks on the screen.</p>
          <button type="button" onClick={() => setOpen(true)} className="btn-primary mt-5"><Gamepad2 className="size-5" aria-hidden /> Start flying</button>
        </div>
      </div>
      {open && <Suspense fallback={<div className="game-wait"><p className="game-pill">Preparing the test site…</p></div>}><GameView onClose={() => setOpen(false)} /></Suspense>}
    </Section>
  );
};
export default Fly;
