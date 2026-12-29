import { about, profile } from '../data/content';
import Section from './Section';

const About = ({ active }: { active: boolean }) => (
  <Section id="about" wp={2} total={6} title="About" active={active}>
    <div className="grid gap-12 md:grid-cols-[18rem_9rem_1fr] md:gap-x-6 lg:gap-x-10">
      <figure className="relative aspect-[4/5] w-full max-w-[18rem] border border-line bg-panel">
        {profile.photoUrl ? (
          <img src={profile.photoUrl} alt={`Portrait of ${profile.name}`} className="size-full object-cover" />
        ) : (
          <figcaption className="absolute inset-3 flex items-center justify-center border border-dashed border-mute/50 p-4 text-center text-mute">
            [Your photo: add public/photo.jpg]
          </figcaption>
        )}
      </figure>
      <div data-bay="dog" aria-hidden className="hidden md:block self-end h-36" />
      <div className="max-w-[65ch] space-y-5 text-lg leading-relaxed text-ink/85">
        {about.map((p) => <p key={p}>{p}</p>)}
      </div>
    </div>
  </Section>
);
export default About;
