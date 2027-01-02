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
        <img src={`${BASE}game/poster.webp`} alt="Drone flying towards a red cable-stayed bridge over a lake, with forest and hills around it" width={1600} height={900} loading="lazy" decoding="async" className="h-[30rem] w-full object-cover md:h-[36rem]" />
        <div className="absolute inset-x-2 bottom-2 rounded-[1.4rem] bg-white p-5 md:inset-x-auto md:bottom-5 md:left-5 md:max-w-[27rem] md:p-7">
          <p className="text-2xl font-semibold leading-tight tracking-[-0.04em] md:text-3xl">A whole country to fly in</p>
          <p className="mt-2 leading-relaxed text-ink/80">Explore freely, race through gates, deliver parcels, find lost hikers or inspect wind turbines. Fly with the keyboard, a game controller, a drone transmitter by USB, or two sticks on your phone.</p>
          <button type="button" onClick={() => setOpen(true)} className="btn-primary mt-5"><Gamepad2 className="size-5" aria-hidden /> Start flying</button>
        </div>
      </div>
      {open && <Suspense fallback={<div className="game-wait"><p className="game-pill">Loading the simulator…</p></div>}><GameView onClose={() => setOpen(false)} /></Suspense>}
    </Section>
  );
};
export default Fly;
