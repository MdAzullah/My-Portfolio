import { ArrowDown, Download, Github, Linkedin, Mail } from 'lucide-react';
import { profile, projects } from '../data/content';
import Ph from './Ph';
import Pfd from './Pfd';

/** Helipad the quadcopter lifts off from. */
const Pad = () => (
  <svg viewBox="0 0 200 200" className="w-28" role="img" aria-label="Drone landing pad">
    <rect x="10" y="10" width="180" height="180" fill="#1D2226" stroke="#3A444A" strokeWidth="3" />
    {[[10, 10], [190, 10], [10, 190], [190, 190]].map(([x, y]) => (
      <path key={`${x}${y}`} d={`M${x} ${y + (y < 100 ? 26 : -26)}V${y}H${x + (x < 100 ? 26 : -26)}`} fill="none" stroke="#FF6A13" strokeWidth="7" />
    ))}
    <circle cx="100" cy="100" r="62" fill="none" stroke="#FF6A13" strokeWidth="8" />
    <path d="M78 66v68M122 66v68M78 100h44" stroke="#E9ECEA" strokeWidth="13" />
  </svg>
);

const Hero = () => (
  <section id="home" aria-labelledby="home-title" className="relative flex min-h-[100svh] items-center pl-12 pr-4 pt-36 md:pt-28 pb-16 md:pl-32 md:pr-12">
    <div aria-hidden className="absolute left-5 md:left-10 top-[9.5rem] md:top-[7rem] -translate-x-1/2 md:translate-x-[-7px] flex items-center gap-3">
      <span className="block size-3.5 rotate-45 border-2 border-signal bg-signal" />
      <span className="hidden md:block font-mono text-xs text-signal">WP1/6</span>
    </div>
    <div className="mx-auto grid w-full max-w-6xl items-center gap-12 md:grid-cols-[1.35fr_1fr]">
      <div className="min-w-0">
        <h1 id="home-title" data-boot style={{ '--d': 0 } as React.CSSProperties} className="font-display text-[clamp(2.6rem,9vw,6rem)] font-bold uppercase leading-[0.9] tracking-tight [overflow-wrap:anywhere]">
          {profile.name}
        </h1>
        <p data-boot style={{ '--d': 1 } as React.CSSProperties} className="mt-5 font-display text-2xl md:text-3xl font-medium uppercase tracking-wide text-signal">
          {profile.role}
          <span className="text-mute"> at </span>
          {profile.company ?? <Ph>Company</Ph>}
        </p>
        <p data-boot style={{ '--d': 2 } as React.CSSProperties} className="mt-2 text-mute">{profile.study}</p>
        <p data-boot style={{ '--d': 2 } as React.CSSProperties} className="mt-6 max-w-[48ch] text-lg md:text-xl text-ink/85 leading-relaxed">{profile.intro}</p>
        <div data-boot style={{ '--d': 3 } as React.CSSProperties} className="mt-9 flex flex-wrap gap-3">
          <a href="#projects" className="btn-primary">
            View projects <ArrowDown className="size-5" aria-hidden />
          </a>
          {profile.cvUrl ? (
            <a href={profile.cvUrl} download className="btn-secondary">
              <Download className="size-5" aria-hidden /> Download CV
            </a>
          ) : (
            <span className="btn border border-dashed border-mute/50 text-mute">Download CV [add PDF]</span>
          )}
        </div>
        <ul data-boot style={{ '--d': 4 } as React.CSSProperties} className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-mute">
          <li><a className="inline-flex items-center gap-2 hover:text-signal" href={profile.github} target="_blank" rel="noopener noreferrer"><Github className="size-4" aria-hidden />GitHub</a></li>
          <li><a className="inline-flex items-center gap-2 hover:text-signal" href={profile.linkedin} target="_blank" rel="noopener noreferrer"><Linkedin className="size-4" aria-hidden />LinkedIn</a></li>
          <li className="min-w-0"><a className="inline-flex items-center gap-2 [overflow-wrap:anywhere] hover:text-signal" href={`mailto:${profile.email}`}><Mail className="size-4 shrink-0" aria-hidden />{profile.email}</a></li>
        </ul>
        <div data-boot style={{ '--d': 5 } as React.CSSProperties} className="mt-10 border-t border-line pt-5">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-mute">Featured work</h2>
          <ul className="mt-2 flex flex-wrap gap-x-6 gap-y-1 font-display text-xl font-semibold uppercase">
            {projects.filter((p) => p.featured).map((p) => (
              <li key={p.id}><a href={`#project-${p.id}`} className="hover:text-signal">{p.title}</a></li>
            ))}
          </ul>
        </div>
      </div>
      <div className="hidden md:flex flex-col items-center gap-8">
        <figure data-boot style={{ '--d': 2 } as React.CSSProperties} className="hud w-full max-w-[24rem] border border-line bg-panel p-3">
          <Pfd />
          <figcaption className="mt-2 text-xs font-semibold uppercase tracking-wider text-mute">Flight display · the drone on this page</figcaption>
        </figure>
        <div id="drone-pad" data-boot style={{ '--d': 3 } as React.CSSProperties}>
          <Pad />
        </div>
      </div>
    </div>
  </section>
);
export default Hero;
