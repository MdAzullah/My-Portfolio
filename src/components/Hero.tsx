import { ArrowDown, Download, Github, Linkedin, Mail } from 'lucide-react';
import { profile } from '../data/content';
import DroneFilm from './DroneFilm';

const Hero = () => (
  <section id="home" aria-labelledby="home-title" className="hero-pin relative">
    <div className="hero-stage flex min-h-[100svh] items-center overflow-hidden px-5 pb-10 pt-28 md:px-10 md:pt-20">
      <div className="hero-grid mx-auto grid w-full max-w-7xl items-center gap-8 lg:grid-cols-[1fr_1.35fr] lg:gap-6">
        <div className="relative min-w-0">
          <h1 id="home-title" className="font-display text-[clamp(2.9rem,6.6vw,5.75rem)] font-bold uppercase leading-[0.9] tracking-tight [overflow-wrap:anywhere]">
            {profile.name}
          </h1>
          <p className="mt-5 font-display text-2xl font-medium uppercase tracking-wide text-signal md:text-3xl">
            {profile.role}
            {profile.company && <> at {profile.company}</>}
          </p>
          <p className="mt-2 text-mute">{profile.study}</p>
          <p className="mt-5 max-w-[44ch] text-lg leading-relaxed text-ink/85">{profile.intro}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a href="#projects" className="btn-primary">View projects <ArrowDown className="size-5" aria-hidden /></a>
            {profile.cvUrl ? (
              <a href={profile.cvUrl} download className="btn-secondary"><Download className="size-5" aria-hidden /> Download CV</a>
            ) : (
              <a href="#contact" className="btn-secondary"><Mail className="size-5" aria-hidden /> Contact me</a>
            )}
          </div>
          <ul className="mt-7 flex flex-wrap gap-x-6 gap-y-2 text-mute">
            <li><a className="tap inline-flex items-center gap-2 hover:text-signal" href={profile.github} target="_blank" rel="noopener noreferrer"><Github className="size-4" aria-hidden />GitHub</a></li>
            <li><a className="tap inline-flex items-center gap-2 hover:text-signal" href={profile.linkedin} target="_blank" rel="noopener noreferrer"><Linkedin className="size-4" aria-hidden />LinkedIn</a></li>
            <li className="min-w-0"><a className="tap inline-flex items-center gap-2 [overflow-wrap:anywhere] hover:text-signal" href={`mailto:${profile.email}`}><Mail className="size-4 shrink-0" aria-hidden />{profile.email}</a></li>
          </ul>
        </div>
        <DroneFilm />
      </div>
    </div>
  </section>
);
export default Hero;
