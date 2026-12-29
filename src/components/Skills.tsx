import { useState } from 'react';
import { skills } from '../data/content';
import Section from './Section';
import Ph from './Ph';

const Skills = ({ active }: { active: boolean }) => {
  const [sel, setSel] = useState(0);
  const s = skills[sel];
  return (
    <Section id="skills" wp={3} total={6} title="Skills" active={active}>
      <p className="-mt-8 mb-10 text-mute">Select a skill to see the tools and the projects that use it.</p>
      <div className="grid gap-10 lg:grid-cols-[1fr_10rem_1.1fr] lg:gap-x-6">
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 self-start" aria-label="Choose a skill">
          {skills.map((k, i) => (
            <li key={k.name}>
              <button
                type="button"
                aria-pressed={i === sel}
                aria-controls="work-plate"
                onClick={(e) => {
                  setSel(i);
                  window.dispatchEvent(new CustomEvent('skill-pick', { detail: { el: e.currentTarget } }));
                }}
                className={`flex h-24 w-full items-end border p-3 text-left font-display text-lg font-semibold uppercase leading-tight transition-colors ${
                  i === sel ? 'border-signal bg-signal text-ground' : 'border-line bg-panel hover:border-signal'
                }`}
              >
                {k.name}
              </button>
            </li>
          ))}
        </ul>
        <div data-bay="arm" aria-hidden className="hidden lg:block" />
        <div id="work-plate" aria-live="polite" className="hud border border-line bg-panel p-6 md:p-8">
          <h3 className="font-display text-3xl font-semibold uppercase">{s.name}</h3>
          <h4 className="mt-6 text-sm font-semibold uppercase tracking-wider text-mute">Tools</h4>
          {s.tools.length ? (
            <ul className="mt-2 flex flex-wrap gap-2">
              {s.tools.map((t) => <li key={t} className="border border-line px-2.5 py-1 text-sm">{t}</li>)}
            </ul>
          ) : <p className="mt-2"><Ph>tools you use</Ph></p>}
          <h4 className="mt-6 text-sm font-semibold uppercase tracking-wider text-mute">Used in</h4>
          {s.usedIn.length ? (
            <ul className="mt-2 space-y-1">
              {s.usedIn.map((p) => (
                <li key={p.id}><a href={`#project-${p.id}`} className="underline decoration-line hover:text-signal hover:decoration-signal">{p.title}</a></li>
              ))}
            </ul>
          ) : !s.note && <p className="mt-2"><Ph>a project that shows this skill</Ph></p>}
          {s.note && <p className="mt-4 max-w-[55ch] text-ink/75">{s.note}</p>}
        </div>
      </div>
    </Section>
  );
};
export default Skills;
