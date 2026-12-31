import { useId, useState } from 'react';
import { ArrowUpRight, ChevronDown, Github } from 'lucide-react';
import { projects, type Project } from '../data/content';
import LoopVideo from './LoopVideo';
import Section from './Section';

const SPAN = { large: 'sm:col-span-6 sm:flex-row', half: 'sm:col-span-3', third: 'sm:col-span-3 lg:col-span-2', first: 'sm:col-span-6 lg:col-span-2' } as const;

/** `large`: the first project lies across the whole width, film beside text. */
const Card = ({ p, size }: { p: Project; size: keyof typeof SPAN }) => {
  const [open, setOpen] = useState(false);
  const detailsId = useId();
  const large = size === 'large';
  return (
    <article id={`project-${p.id}`} data-lock className={`card rise group flex flex-col rounded-card bg-white p-2 ${SPAN[size]}`}>
      {p.media && <div className={`film-frame bg-[#DDE3E5] ${large ? 'sm:flex sm:w-[46%] sm:shrink-0 sm:[&_video]:absolute sm:[&_video]:inset-0 sm:[&_video]:aspect-auto sm:[&_video]:h-full' : ''}`}><LoopVideo name={p.media} alt={p.mediaAlt ?? ''} /></div>}
      <div className={`flex min-w-0 flex-1 flex-col p-4 pt-5 md:p-6 ${large ? 'lg:p-10' : ''}`}>
        <p className="text-sm font-medium text-mute">
          {p.category}
          {p.context && <> · {p.context}</>}
        </p>
        <h3 className={`mt-2 font-semibold leading-[1.05] tracking-[-0.04em] ${large ? 'text-4xl lg:text-6xl' : size === 'half' ? 'text-3xl lg:text-4xl' : 'text-2xl'}`}>{p.title}</h3>
        <p className={`mt-3 leading-relaxed text-ink/80 ${large ? 'lg:mt-5 lg:text-xl lg:leading-relaxed' : ''}`}>{p.summary}</p>
        {p.result && (
          <p className="mt-4 flex gap-3 text-[0.95rem] leading-relaxed text-ink">
            <span aria-hidden className="mt-2 size-2 shrink-0 rounded-full bg-safety" />
            <span>{p.result}</span>
          </p>
        )}
        <ul className="mt-5 flex flex-wrap gap-1.5" aria-label="Technologies">
          {p.tech.map((t) => <li key={t} className="chip">{t}</li>)}
        </ul>
        <div className={`grid transition-[grid-template-rows] duration-300 ease-out ${open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
          <div id={detailsId} className="overflow-hidden" aria-hidden={!open}>
            <dl className="space-y-3 pt-5 text-[0.95rem] leading-relaxed">
              <div><dt className="font-semibold text-ink">Problem</dt><dd className="text-ink/75">{p.problem}</dd></div>
              <div><dt className="font-semibold text-ink">What I built</dt><dd className="text-ink/75">{p.built}</dd></div>
            </dl>
          </div>
        </div>
        <div className="mt-auto flex flex-wrap items-center gap-2 pt-6">
          {p.github && (
            <a href={p.github} target="_blank" rel="noopener noreferrer" className="inline-flex h-11 items-center gap-2 rounded-full bg-ink px-4 text-[0.95rem] font-medium text-white transition-colors hover:bg-safety hover:text-ink">
              <Github className="size-4" aria-hidden /> Code
              <ArrowUpRight className="size-4" aria-hidden />
              <span className="sr-only"> for {p.title} on GitHub</span>
            </a>
          )}
          <button
            type="button"
            aria-expanded={open}
            aria-controls={detailsId}
            onClick={() => setOpen(!open)}
            className="inline-flex h-11 items-center gap-1.5 rounded-full bg-ground px-4 text-[0.95rem] font-medium text-ink transition-colors hover:bg-line"
          >
            {open ? 'Hide details' : 'Details'}
            <ChevronDown className={`size-4 transition-transform duration-300 ${open ? 'rotate-180' : ''}`} aria-hidden />
            <span className="sr-only"> for {p.title}</span>
          </button>
        </div>
      </div>
    </article>
  );
};

const Projects = () => (
  <Section id="projects" title="Projects">
    <div className="grid gap-3 sm:grid-cols-6 md:gap-4">
      {projects.filter((p) => p.featured).map((p, i) => <Card key={p.id} p={p} size={i === 0 ? 'large' : 'half'} />)}
    </div>
    <h3 className="mb-6 mt-14 text-3xl font-semibold tracking-[-0.04em] md:mt-20">More projects</h3>
    <div className="grid gap-3 sm:grid-cols-6 md:gap-4">
      {projects.filter((p) => !p.featured).map((p, i) => <Card key={p.id} p={p} size={i === 0 ? 'first' : 'third'} />)}
    </div>
  </Section>
);
export default Projects;
