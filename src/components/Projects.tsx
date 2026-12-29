import { useEffect, useId, useRef, useState } from 'react';
import { ArrowUpRight, ChevronDown, Github } from 'lucide-react';
import { projects, type Project } from '../data/content';
import ProjectArt from './ProjectArt';
import Section from './Section';
import Ph from './Ph';
import { robotStore } from '../robots/store';

const Card = ({ p, compact }: { p: Project; compact?: boolean }) => {
  const [open, setOpen] = useState(false);
  const detailsId = useId();
  return (
    <article id={`project-${p.id}`} data-scan className="group flex flex-col border border-line bg-panel hover:border-signal/70 focus-within:border-signal/70">
      <div className={`relative overflow-hidden border-b border-line bg-ground aspect-[5/2]`}>
        {p.media ? <img src={p.media} alt={p.title} loading="lazy" className="size-full object-cover" /> : <ProjectArt kind={p.art} />}
      </div>
      <div className="flex flex-1 flex-col p-6">
        <p className="text-sm font-semibold uppercase tracking-wider text-mute">
          {p.category}
          {p.context && <span className="font-normal normal-case tracking-normal"> · {p.context}</span>}
        </p>
        <h3 className={`mt-1 font-display font-semibold uppercase leading-tight ${compact ? 'text-2xl' : 'text-3xl'}`}>{p.title}</h3>
        <p className="mt-3 leading-relaxed text-ink/85">{p.summary}</p>
        {(p.result || !compact) && (
          <p className="mt-4 flex gap-3 text-[0.95rem] leading-relaxed text-ink">
            <span aria-hidden className="mt-2 size-1.5 shrink-0 bg-signal" />
            <span>{p.result ?? <Ph>result, e.g. test runs without a collision</Ph>}</span>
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
            className="inline-flex items-center gap-1.5 font-display text-lg font-semibold uppercase tracking-wide text-ink hover:text-signal"
          >
            {open ? 'Hide details' : 'Details'}
            <ChevronDown className={`size-4 transition-transform duration-300 ${open ? 'rotate-180' : ''}`} aria-hidden />
            <span className="sr-only"> for {p.title}</span>
          </button>
          {p.github && (
            <a href={p.github} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 font-display text-lg font-semibold uppercase tracking-wide text-mute hover:text-signal">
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

const Projects = ({ active }: { active: boolean }) => {
  const ref = useRef<HTMLDivElement>(null);
  // Cards below the fold rise into place once, staggered per row. Cards already on screen are never hidden.
  useEffect(() => {
    const root = ref.current;
    if (!root || robotStore.get().parked || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const cards = [...root.querySelectorAll<HTMLElement>('article')];
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => {
        if (!e.isIntersecting) return;
        e.target.classList.remove('reveal-pending');
        io.unobserve(e.target);
      }),
      { rootMargin: '0px 0px -12% 0px' },
    );
    cards.forEach((c, i) => {
      if (c.getBoundingClientRect().top < window.innerHeight) return;
      c.style.setProperty('--d', `${(i % 3) * 120}ms`);
      c.classList.add('reveal-pending');
      io.observe(c);
    });
    return () => {
      io.disconnect();
      cards.forEach((c) => c.classList.remove('reveal-pending'));
    };
  }, []);
  return (
  <Section id="projects" wp={5} total={6} title="Projects" active={active}>
    <div data-bay="loiter" aria-hidden className="pointer-events-none absolute right-8 top-10 hidden h-44 w-[26rem] lg:block" />
    <div ref={ref}>
    <div className="grid gap-5 lg:grid-cols-3">
      {projects.filter((p) => p.featured).map((p) => <Card key={p.id} p={p} />)}
    </div>
    <h3 className="mt-16 mb-6 font-display text-2xl font-semibold uppercase tracking-wide text-mute">More projects</h3>
    <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
      {projects.filter((p) => !p.featured).map((p) => <Card key={p.id} p={p} compact />)}
    </div>
    </div>
  </Section>
  );
};
export default Projects;
