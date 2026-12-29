import { experience } from '../data/content';
import Section from './Section';

const KIND = { work: 'Work', education: 'Education', training: 'Training' } as const;

/** Career timeline drawn as a PCB trace with a solder pad per entry. */
const Experience = ({ active }: { active: boolean }) => (
  <Section id="experience" wp={4} total={6} title="Experience" active={active}>
    <ol data-bay="rover" className="relative max-w-3xl border-l-2 border-line pl-12">
      {experience.map((e) => (
        <li key={e.title} className="relative -ml-4 py-4 pl-4 pb-12 transition-colors duration-300 last:pb-4">
          <span aria-hidden className={`absolute -left-[2.75rem] top-5 grid size-5 place-items-center rounded-full border-2 bg-ground ${e.kind === 'training' ? 'border-mute' : 'border-signal'}`}>
            <span className={`size-1.5 rounded-full ${e.kind === 'training' ? 'bg-mute' : 'bg-signal'}`} />
          </span>
          <p className="flex flex-wrap gap-x-3 font-mono text-sm text-mute tabular">
            <span>{e.dates}</span>
            <span className="font-body font-semibold uppercase tracking-wider">{KIND[e.kind]}</span>
          </p>
          <h3 className={`mt-1 font-display font-semibold uppercase leading-tight ${e.kind === 'training' ? 'text-2xl' : 'text-3xl'}`}>{e.title}</h3>
          <p className="mt-1 text-lg text-ink/85">{e.org}</p>
          {e.points.length > 0 && (
            <ul className="mt-3 max-w-[65ch] list-disc space-y-1.5 pl-5 text-ink/75 marker:text-signal">
              {e.points.map((p) => <li key={p}>{p}</li>)}
            </ul>
          )}
        </li>
      ))}
    </ol>
  </Section>
);
export default Experience;
