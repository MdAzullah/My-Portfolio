import { experience } from '../data/content';
import Section from './Section';

const KIND = { work: 'Work', education: 'Education', training: 'Training' } as const;

const Experience = () => (
  <Section id="experience" title="Experience">
    <ol className="border-t border-line">
      {experience.map((e) => (
        <li key={e.title} className="grid gap-x-10 gap-y-2 border-b border-line py-8 md:grid-cols-[15rem_1fr]">
          <p className="text-mute">
            <span className="tabular block">{e.dates}</span>
            <span className="block text-sm">{KIND[e.kind]}</span>
          </p>
          <div>
            <h3 className={`font-display font-semibold uppercase leading-tight ${e.kind === 'training' ? 'text-2xl' : 'text-3xl'}`}>{e.title}</h3>
            <p className="mt-1 text-lg text-ink/85">{e.org}</p>
            {e.points.length > 0 && (
              <ul className="mt-4 max-w-[70ch] list-disc space-y-1.5 pl-5 text-ink/80 marker:text-signal">
                {e.points.map((p) => <li key={p}>{p}</li>)}
              </ul>
            )}
          </div>
        </li>
      ))}
    </ol>
  </Section>
);
export default Experience;
