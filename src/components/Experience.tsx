import { experience } from '../data/content';
import Section from './Section';
import Ph from './Ph';

/** Career timeline drawn as a PCB trace with a solder pad per entry. */
const Experience = ({ active }: { active: boolean }) => (
  <Section id="experience" wp={4} total={6} title="Experience" active={active}>
    <ol data-bay="rover" className="relative max-w-3xl border-l-2 border-line pl-12">
      {experience.map((e) => (
        <li key={e.title} className="relative -ml-4 py-4 pl-4 pb-14 transition-colors duration-300 last:pb-4">
          <span aria-hidden className="absolute -left-[2.75rem] top-5 grid size-5 place-items-center rounded-full border-2 border-signal bg-ground">
            <span className="size-1.5 rounded-full bg-signal" />
          </span>
          <p className="font-mono text-sm text-mute tabular">{e.dates ?? <Ph>Dates</Ph>}</p>
          <h3 className="mt-1 font-display text-3xl font-semibold uppercase leading-tight">{e.title}</h3>
          <p className="mt-1 text-lg text-ink/85">{e.org ?? <Ph>{e.kind === 'work' ? 'Company' : 'University'}</Ph>}</p>
          <p className="mt-3 max-w-[60ch] text-ink/75">{e.detail ?? (e.kind === 'work' ? <Ph>What you do there, in one or two lines</Ph> : null)}</p>
        </li>
      ))}
    </ol>
  </Section>
);
export default Experience;
