import { ArrowDown, Download, Github, Linkedin, Mail } from 'lucide-react';
import { profile } from '../data/content';
import DroneFilm from './DroneFilm';

const pill = 'inline-flex h-11 items-center justify-center gap-2 min-w-11 rounded-full bg-white/80 px-2.5 text-[0.75rem] md:px-3.5 md:text-[0.85rem] font-medium text-ink transition-colors hover:bg-white hover:text-signal';

const Hero = () => (
  <section id="home" aria-labelledby="home-title" className="hero-pin relative">
    <div className="hero-stage flex min-h-[100svh] items-center px-4 pb-10 pt-[5.4rem] sm:px-6 md:pt-24 md:px-10">
      <div className="hero-grid mx-auto grid w-full max-w-7xl items-center gap-2 md:gap-8 lg:grid-cols-[1fr_1.35fr] lg:gap-4">
        <div className="relative z-[1] min-w-0">
          <p className="hero-role inline-flex items-center gap-2.5 rounded-full bg-white py-2 pl-3.5 pr-4 text-[0.9rem] font-medium max-[359px]:text-[0.78rem] md:text-base">
            <span aria-hidden className="size-2.5 shrink-0 rounded-full bg-safety" />
            {profile.role}{profile.company && <> at {profile.company}</>}
          </p>
          <h1 id="home-title" className="mt-4 text-[clamp(2.9rem,6.2vw,6rem)] max-[359px]:text-[2.6rem] font-semibold leading-[0.92] tracking-[-0.06em] md:mt-6">
            {profile.name}
          </h1>
          <p className="hero-intro mt-4 max-w-[40ch] leading-relaxed text-ink/85 max-md:text-[0.97rem] md:mt-7 md:text-xl md:leading-relaxed">{profile.intro}</p>
          <p className="hero-study mt-2 text-[0.8rem] tracking-[-0.02em] text-mute md:mt-3 md:text-[0.95rem] md:tracking-normal">{profile.study}</p>
          <div className="hero-actions mt-5 flex flex-wrap gap-2.5 md:mt-8">
            <a href="#projects" className="btn-primary">View projects <ArrowDown className="size-5" aria-hidden /></a>
            {profile.cvUrl ? (
              <a href={profile.cvUrl} download className="btn-secondary"><Download className="size-5" aria-hidden /> Download CV</a>
            ) : (
              <a href="#contact" className="btn-secondary">Contact me</a>
            )}
          </div>
          <ul className="hero-links mt-2.5 flex flex-wrap gap-1.5 md:mt-4 md:gap-2">
            <li><a className={pill} href={profile.github} target="_blank" rel="noopener noreferrer"><Github className="size-4" aria-hidden /><span className="max-sm:sr-only">GitHub</span></a></li>
            <li><a className={pill} href={profile.linkedin} target="_blank" rel="noopener noreferrer"><Linkedin className="size-4" aria-hidden /><span className="max-sm:sr-only">LinkedIn</span></a></li>
            <li className="min-w-0"><a className={pill} href={`mailto:${profile.email}`}><Mail className="size-4 shrink-0" aria-hidden /><span className="truncate">{profile.email}</span></a></li>
          </ul>
        </div>
        <DroneFilm />
      </div>
    </div>
  </section>
);
export default Hero;
