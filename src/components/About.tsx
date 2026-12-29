import { about, experience, profile } from '../data/content';
import Section from './Section';

const work = experience.find((e) => e.kind === 'work');
const degree = experience.find((e) => e.kind === 'education');
const training = experience.filter((e) => e.kind === 'training');

/** Short fact sheet built from the CV entries in content.ts. */
const Facts = () => (
  <aside className="hud border border-line bg-panel p-5" aria-label="Quick facts">
    <div className="flex items-center gap-4 border-b border-line pb-5">
      <div className="grid size-20 shrink-0 place-items-center border border-edge bg-ground">
        {profile.photoUrl ? (
          <img src={profile.photoUrl} alt={`Portrait of ${profile.name}`} className="size-full object-cover" />
        ) : (
          <span className="text-xs text-mute" title="Add public/photo.jpg and set photoUrl in content.ts">[photo]</span>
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
          <dt className="text-xs font-semibold uppercase tracking-wider text-mute">Now</dt>
          <dd className="mt-1">{work.org}<span className="block font-mono text-xs text-mute tabular">{work.dates}</span></dd>
        </div>
      )}
      {degree && (
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wider text-mute">Studying</dt>
          <dd className="mt-1">{degree.title}<span className="block text-sm text-mute">{degree.org}</span></dd>
        </div>
      )}
      {training.length > 0 && (
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wider text-mute">Training</dt>
          {training.map((t) => <dd key={t.title} className="mt-1">{t.title}<span className="text-mute"> · {t.org}</span></dd>)}
        </div>
      )}
      <div>
        <dt className="text-xs font-semibold uppercase tracking-wider text-mute">Contact</dt>
        <dd className="mt-1 [overflow-wrap:anywhere]"><a href={`mailto:${profile.email}`} className="underline decoration-edge hover:text-signal hover:decoration-signal">{profile.email}</a></dd>
      </div>
    </dl>
  </aside>
);

const About = ({ active }: { active: boolean }) => (
  <Section id="about" wp={2} total={6} title="About" active={active}>
    <div className="grid gap-12 md:grid-cols-[19rem_8rem_1fr] md:gap-x-6 lg:gap-x-10">
      <div className="md:order-3 max-w-[65ch] space-y-5 text-lg leading-relaxed text-ink/85 md:text-xl md:leading-relaxed">
        {about.map((p) => <p key={p}>{p}</p>)}
      </div>
      <div className="md:order-1 w-full max-w-[22rem]"><Facts /></div>
      <div data-bay="dog" aria-hidden className="hidden md:order-2 md:block self-end h-36" />
    </div>
  </Section>
);
export default About;
