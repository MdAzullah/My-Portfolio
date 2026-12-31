import { experience } from '../data/content';
import Section from './Section';

const KIND = { work: 'Work', education: 'Education', training: 'Training' } as const;
const work = experience.filter((e) => e.kind === 'work');
const study = experience.filter((e) => e.kind !== 'work');

/** Work on one large dark card, studies and training on smaller ones beneath it. */
const Experience = () => (
  <Section id="experience" title="Experience">
    <ol className="grid gap-3 md:grid-cols-2 md:gap-4">
      {work.map((e) => (
        <li key={e.title} className="rise rounded-card bg-ink p-6 text-ground md:col-span-2 md:p-10">
          <div className="flex flex-wrap items-center gap-2 text-sm font-medium">
            <span className="rounded-full bg-safety px-3 py-1 text-ink">{KIND[e.kind]}</span>
            <span className="tabular rounded-full bg-white/10 px-3 py-1">{e.dates}</span>
          </div>
          <h3 className="mt-6 text-3xl font-semibold leading-[1.05] tracking-[-0.04em] md:text-5xl">{e.title}</h3>
          <p className="mt-2 text-lg text-ground/70 md:text-xl">{e.org}</p>
          <ul className="mt-8 grid gap-x-12 gap-y-5 md:grid-cols-2">
            {e.points.map((p) => (
              <li key={p} className="flex gap-3.5 leading-relaxed text-ground/85">
                <span aria-hidden className="mt-[0.6rem] size-2 shrink-0 rounded-full bg-safety" />{p}
              </li>
            ))}
          </ul>
        </li>
      ))}
      {study.map((e) => (
        <li key={e.title} className="rise flex flex-col rounded-card bg-white p-6 md:p-8">
          <div className="flex flex-wrap items-center gap-2 text-sm font-medium">
            <span className="rounded-full bg-ground px-3 py-1">{KIND[e.kind]}</span>
            <span className="tabular rounded-full bg-ground px-3 py-1 text-mute">{e.dates}</span>
          </div>
          <h3 className="mt-6 text-2xl font-semibold leading-[1.1] tracking-[-0.035em]">{e.title}</h3>
          <p className="mt-2 text-mute">{e.org}</p>
          {e.points.map((p) => <p key={p} className="mt-4 leading-relaxed text-ink/80">{p}</p>)}
        </li>
      ))}
    </ol>
  </Section>
);
export default Experience;
