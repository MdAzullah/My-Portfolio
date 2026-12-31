import { about, experience, profile } from '../data/content';
import { lazy, Suspense, useEffect, useState } from 'react';
import { heroLanded } from '../lib/heroLanded';
import { modest } from '../lib/device';
import Section from './Section';

const Dog = lazy(() => heroLanded.then(() => import('../robots/Dog')));

const work = experience.find((e) => e.kind === 'work');
const degree = experience.find((e) => e.kind === 'education');
const training = experience.filter((e) => e.kind === 'training');

/** Short fact sheet built from the CV entries in content.ts. */
const Facts = () => (
  <aside className="bg-ground p-6" aria-label="Quick facts">
    <div className="flex items-center gap-4 border-b border-line pb-5">
      <div className="grid size-20 shrink-0 place-items-center bg-ink">
        {profile.photoUrl ? (
          <img src={profile.photoUrl} alt={`Portrait of ${profile.name}`} className="size-full object-cover" />
        ) : (
          <span aria-hidden className="font-display text-3xl font-bold text-ground">{profile.name.split(' ').map((w) => w[0]).join('')}</span>
        )}
      </div>
      <div className="min-w-0">
        <p className="font-display text-xl font-semibold uppercase leading-tight">{profile.name}</p>
        <p className="text-sm text-mute">{profile.role}</p>
      </div>
    </div>
    <dl className="mt-4 space-y-4 text-[0.95rem] leading-snug">
      {work && (
        <div>
          <dt className="text-sm text-mute">Now</dt>
          <dd className="mt-1">{work.org}<span className="block text-sm text-mute tabular">{work.dates}</span></dd>
        </div>
      )}
      {/* degree and training are listed again under Experience: left out here on phones to shorten the page */}
      {degree && (
        <div className="hidden md:block">
          <dt className="text-sm text-mute">Studying</dt>
          <dd className="mt-1">{degree.title}<span className="block text-sm text-mute">{degree.org}</span></dd>
        </div>
      )}
      {training.length > 0 && (
        <div className="hidden md:block">
          <dt className="text-sm text-mute">Training</dt>
          {training.map((t) => <dd key={t.title} className="mt-1">{t.title}<span className="text-mute"> · {t.org}</span></dd>)}
        </div>
      )}
      <div>
        <dt className="text-sm text-mute">Contact</dt>
        <dd className="mt-1 [overflow-wrap:anywhere]"><a href={`mailto:${profile.email}`} className="underline decoration-edge hover:text-signal hover:decoration-signal">{profile.email}</a></dd>
      </div>
    </dl>
  </aside>
);

const showDog = !modest();

/** Only in the browser: the page prepared in advance keeps its place free. */
const DogStrip = () => {
  const [here, setHere] = useState(false);
  useEffect(() => setHere(true), []);
  return <div className="mt-6 h-52 md:mt-auto md:h-64">{here && <Suspense fallback={null}><Dog className="h-full" /></Suspense>}</div>;
};

const About = () => (
  <Section id="about" title="About" tone="panel">
    <div className="grid gap-12 md:grid-cols-[1fr_19rem] md:gap-x-10 lg:grid-cols-[1fr_21rem] lg:gap-x-16">
      <div className="flex min-w-0 flex-col">
        <div className="max-w-[65ch] space-y-5 text-lg leading-relaxed text-ink/85 lg:text-xl lg:leading-relaxed">
          {about.map((p) => <p key={p}>{p}</p>)}
        </div>
        {showDog && <DogStrip />}
      </div>
      <div className="w-full max-w-[22rem]"><Facts /></div>
    </div>
  </Section>
);
export default About;
