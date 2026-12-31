import { about, experience, profile } from '../data/content';
import { lazy, Suspense, useEffect, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { heroLanded } from '../lib/heroLanded';
import { modest } from '../lib/device';
import Section from './Section';

const Dog = lazy(() => heroLanded.then(() => import('../robots/Dog')));

const work = experience.find((e) => e.kind === 'work');
const degree = experience.find((e) => e.kind === 'education');
const training = experience.filter((e) => e.kind === 'training');

const card = 'rise rounded-card p-6 md:p-8';
const label = 'text-sm font-medium text-mute';

const showDog = !modest();

/** Only in the browser: the page prepared in advance keeps its place free. */
const DogStrip = () => {
  const [here, setHere] = useState(false);
  useEffect(() => setHere(true), []);
  return <div className="h-full">{here && <Suspense fallback={null}><Dog className="h-full" /></Suspense>}</div>;
};

/** Cards of different sizes: who, what, and the robot dog with a floor of its own. Facts come from the CV entries in content.ts. */
const About = () => (
  <Section id="about" title="About">
    <div className="grid gap-3 md:grid-cols-6 md:gap-4">
      <div className={`${card} bg-white md:col-span-4 md:p-10`}>
        {about.map((p, i) => <p key={p} className={i === 0 ? 'text-xl leading-[1.45] tracking-[-0.015em] md:text-[1.65rem] md:leading-[1.4]' : 'mt-6 max-w-[62ch] text-base leading-relaxed text-mute md:text-lg md:leading-relaxed'}>{p}</p>)}
      </div>
      <div className={`${card} flex flex-col bg-ink text-ground md:col-span-2`}>
        <div className="grid size-20 shrink-0 place-items-center overflow-hidden rounded-full bg-safety text-ink">
          {profile.photoUrl ? (
            <img src={profile.photoUrl} alt={`Portrait of ${profile.name}`} className="size-full object-cover" />
          ) : (
            <span aria-hidden className="text-3xl font-semibold tracking-[-0.05em]">{profile.name.split(' ').map((w) => w[0]).join('')}</span>
          )}
        </div>
        <p className="mt-8 text-2xl font-semibold leading-tight tracking-[-0.035em] md:mt-auto md:pt-8">{profile.name}</p>
        <p className="mt-1 text-ground/70">{profile.role}</p>
        {work && <p className="mt-5 border-t border-white/15 pt-5">{work.org}<span className="tabular block text-sm text-ground/70">{work.dates}</span></p>}
      </div>
      {showDog && <div className="rise h-60 rounded-card bg-[#DDE3E5] md:col-span-6 md:h-80"><DogStrip /></div>}
      {/* degree and training are listed again under Experience: left out here on phones to shorten the page */}
      {degree && (
        <div className={`${card} hidden bg-white md:col-span-2 md:block`}>
          <p className={label}>Studying</p>
          <p className="mt-3 text-lg font-medium leading-snug tracking-[-0.02em]">{degree.title}</p>
          <p className="mt-1 text-sm text-mute">{degree.org}</p>
        </div>
      )}
      {training.length > 0 && (
        <div className={`${card} hidden bg-white md:col-span-2 md:block`}>
          <p className={label}>Training</p>
          {training.map((t) => <p key={t.title} className="mt-3 text-lg font-medium leading-snug tracking-[-0.02em]">{t.title}<span className="block text-sm font-normal text-mute">{t.org}</span></p>)}
        </div>
      )}
      <a href={`mailto:${profile.email}`} className={`${card} group flex flex-col bg-safety text-ink md:col-span-2`}>
        <span className="flex items-center justify-between text-sm font-medium">Contact <ArrowUpRight className="size-6 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden /></span>
        <span className="mt-6 text-lg font-medium leading-snug tracking-[-0.02em] [overflow-wrap:anywhere] md:mt-auto md:pt-6">{profile.email}</span>
      </a>
    </div>
  </Section>
);
export default About;
