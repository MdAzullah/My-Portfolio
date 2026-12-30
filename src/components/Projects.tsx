import { useId, useState } from 'react';
import { ArrowUpRight, ChevronDown, Github } from 'lucide-react';
import { projects, type Project } from '../data/content';
import LoopVideo from './LoopVideo';
import Section from './Section';

/** `wide`: on tablets, where cards stand two in a row, the first of three lies across both columns. */
const Card = ({ p, compact, wide }: { p: Project; compact?: boolean; wide?: boolean }) => {
  const [open, setOpen] = useState(false);
  const detailsId = useId();
  return (
    <article id={`project-${p.id}`} data-lock className={`flex flex-col bg-ground ${wide ? 'sm:max-lg:col-span-2 sm:max-lg:flex-row' : ''}`}>
      {p.media && <div className={`bg-[#DDE3E5] ${wide ? 'sm:max-lg:flex sm:max-lg:w-1/2 sm:max-lg:shrink-0 sm:max-lg:items-center' : ''}`}><LoopVideo name={p.media} alt={p.mediaAlt ?? ''} /></div>}
      <div className="flex min-w-0 flex-1 flex-col p-5 md:p-6">
        <p className="text-sm text-mute">
          {p.category}
          {p.context && <> · {p.context}</>}
        </p>
        <h3 className={`mt-1 font-display font-semibold uppercase leading-tight ${compact ? 'text-2xl' : 'text-3xl'}`}>{p.title}</h3>
        <p className="mt-3 leading-relaxed text-ink/85">{p.summary}</p>
        {p.result && (
          <p className="mt-4 flex gap-3 text-[0.95rem] leading-relaxed text-ink">
            <span aria-hidden className="mt-2 size-1.5 shrink-0 bg-signal" />
            <span>{p.result}</span>
          </p>
        )}
        <ul className="mt-5 flex flex-wrap gap-2" aria-label="Technologies">
          {p.tech.map((t) => <li key={t} className="border border-line px-2 py-0.5 text-sm text-mute">{t}</li>)}
        </ul>
        <div className={`grid transition-[grid-template-rows] duration-300 ease-out ${open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
          <div id={detailsId} className="overflow-hidden" aria-hidden={!open}>
            <dl className="space-y-3 pt-5 text-[0.95rem] leading-relaxed">
              <div><dt className="font-semibold text-ink">Problem</dt><dd className="text-ink/75">{p.problem}</dd></div>
              <div><dt className="font-semibold text-ink">What I built</dt><dd className="text-ink/75">{p.built}</dd></div>
            </dl>
          </div>
        </div>
        <div className="mt-auto flex flex-wrap items-center gap-x-5 gap-y-2 pt-6">
          <button
            type="button"
            aria-expanded={open}
            aria-controls={detailsId}
            onClick={() => setOpen(!open)}
            className="tap inline-flex items-center gap-1.5 font-display text-lg font-semibold uppercase tracking-wide text-ink hover:text-signal"
          >
            {open ? 'Hide details' : 'Details'}
            <ChevronDown className={`size-4 transition-transform duration-300 ${open ? 'rotate-180' : ''}`} aria-hidden />
            <span className="sr-only"> for {p.title}</span>
          </button>
          {p.github && (
            <a href={p.github} target="_blank" rel="noopener noreferrer" className="tap inline-flex items-center gap-1.5 font-display text-lg font-semibold uppercase tracking-wide text-mute hover:text-signal">
              <Github className="size-4" aria-hidden /> Code
              <ArrowUpRight className="size-4" aria-hidden />
              <span className="sr-only"> for {p.title} on GitHub</span>
            </a>
          )}
        </div>
      </div>
    </article>
  );
};

const Projects = () => {
  return (
  <Section id="projects" title="Projects" tone="panel">
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {projects.filter((p) => p.featured).map((p, i) => <Card key={p.id} p={p} wide={i === 0} />)}
    </div>
    <h3 className="mt-16 mb-6 font-display text-2xl font-semibold uppercase tracking-wide">More projects</h3>
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {projects.filter((p) => !p.featured).map((p, i) => <Card key={p.id} p={p} compact wide={i === 0} />)}
    </div>
  </Section>
  );
};
export default Projects;
