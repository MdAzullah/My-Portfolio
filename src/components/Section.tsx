import type { ReactNode } from 'react';

type Props = { id: string; title: string; intro?: string; children: ReactNode };

/** Page section with its heading. The page is one surface; the cards on it carry the contrast. */
const Section = ({ id, title, intro, children }: Props) => (
  <section id={id} aria-labelledby={`${id}-title`} className="later relative px-4 py-12 sm:px-6 md:px-10 md:py-20 lg:py-24">
    <div className="mx-auto max-w-7xl">
      <h2 id={`${id}-title`} className="text-[clamp(2.6rem,6.5vw,5rem)] font-semibold leading-[0.95] tracking-[-0.05em]">{title}</h2>
      {intro && <p className="mt-4 max-w-[46ch] text-lg text-mute">{intro}</p>}
      <div className="mt-8 md:mt-12">{children}</div>
    </div>
  </section>
);
export default Section;
