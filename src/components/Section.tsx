import type { ReactNode } from 'react';

type Props = { id: string; title: string; tone?: 'ground' | 'panel'; children: ReactNode };

/** Page section with its heading. `panel` gives it the white background. */
const Section = ({ id, title, tone = 'ground', children }: Props) => (
  <section id={id} aria-labelledby={`${id}-title`} className={`later relative px-5 py-14 md:px-10 md:py-20 lg:py-28 ${tone === 'panel' ? 'bg-panel' : ''}`}>
    <div className="mx-auto max-w-7xl">
      <h2 id={`${id}-title`} className="mb-8 font-display text-5xl font-semibold uppercase leading-none tracking-tight md:mb-14 md:text-6xl">{title}</h2>
      {children}
    </div>
  </section>
);
export default Section;
