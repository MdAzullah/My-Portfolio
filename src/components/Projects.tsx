import { Github } from 'lucide-react';
import { projects, type Project } from '../data/content';
import Section from './Section';
import Ph from './Ph';

const Card = ({ p }: { p: Project }) => (
  <article id={`project-${p.id}`} data-scan className="flex flex-col border border-line bg-panel transition-colors hover:border-signal">
    {p.media && <img src={p.media} alt={p.title} loading="lazy" className="aspect-[16/9] w-full border-b border-line object-cover" />}
    <div className="flex flex-1 flex-col p-6">
      <p className="text-sm font-semibold uppercase tracking-wider text-mute">
        {p.category}
        {p.context && <span className="font-normal normal-case tracking-normal"> · {p.context}</span>}
      </p>
      <h3 className="mt-1 font-display text-3xl font-semibold uppercase leading-tight">{p.title}</h3>
      <dl className="mt-4 space-y-3 text-[0.95rem] leading-relaxed">
        <div><dt className="font-semibold text-ink">Problem</dt><dd className="text-ink/75">{p.problem}</dd></div>
        <div><dt className="font-semibold text-ink">What I built</dt><dd className="text-ink/75">{p.built}</dd></div>
        {(p.result || p.featured) && (
          <div><dt className="font-semibold text-ink">Result</dt><dd className="text-ink/75">{p.result ?? <Ph>result, e.g. test runs without a collision</Ph>}</dd></div>
        )}
      </dl>
      <ul className="mt-5 flex flex-wrap gap-2" aria-label="Technologies">
        {p.tech.map((t) => <li key={t} className="border border-line px-2 py-0.5 text-sm text-mute">{t}</li>)}
      </ul>
      {p.github && (
        <div className="mt-auto pt-6">
          <a href={p.github} target="_blank" rel="noopener noreferrer" className="btn-secondary !py-2">
            <Github className="size-4" aria-hidden /> Code on GitHub
            <span className="sr-only"> for {p.title}</span>
          </a>
        </div>
      )}
    </div>
  </article>
);

const Projects = ({ active }: { active: boolean }) => (
  <Section id="projects" wp={5} total={6} title="Projects" active={active}>
    {/* Each strip is one survey pass of the mapping plane. */}
    <div data-strip className="grid gap-5 lg:grid-cols-3">
      {projects.filter((p) => p.featured).map((p) => <Card key={p.id} p={p} />)}
    </div>
    <div data-strip className="mt-5 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
      {projects.filter((p) => !p.featured).map((p) => <Card key={p.id} p={p} />)}
    </div>
  </Section>
);
export default Projects;
