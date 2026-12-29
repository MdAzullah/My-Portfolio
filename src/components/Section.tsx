import type { ReactNode } from 'react';

type Props = { id: string; wp: number; total: number; title: string; active: boolean; children: ReactNode };

/** A mission waypoint: node on the flight path + section heading. */
const Section = ({ id, wp, total, title, active, children }: Props) => (
  <section id={id} aria-labelledby={`${id}-title`} className="relative py-24 md:py-32 pl-12 pr-4 md:pl-32 md:pr-12">
    <div aria-hidden className="absolute left-5 md:left-10 top-[6.6rem] md:top-[8.6rem] flex items-center gap-3 -translate-x-1/2 md:translate-x-[-7px]">
      <span className={`block size-3.5 rotate-45 border-2 transition-colors ${active ? 'border-signal bg-signal' : 'border-mute bg-ground'}`} />
      <span className={`hidden md:block font-mono text-xs tabular transition-colors ${active ? 'text-signal' : 'text-mute'}`}>
        WP{wp}/{total}
      </span>
    </div>
    <div className="mx-auto max-w-6xl">
      <h2 id={`${id}-title`} className="h2 mb-12 md:mb-16">{title}</h2>
      {children}
    </div>
  </section>
);
export default Section;
