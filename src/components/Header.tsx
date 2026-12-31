import { Download } from 'lucide-react';
import { profile, SECTIONS } from '../data/content';

const Header = ({ active, drone }: { active: string; drone: { off: boolean; toggle: () => void } | null }) => {
  const link = (id: string) => `tap inline-flex items-center font-display text-lg font-medium uppercase tracking-wide transition-colors hover:text-signal ${active === id ? 'text-signal' : 'text-mute'}`;
  return (
    <header className="fixed inset-x-0 top-0 z-30 border-b border-line bg-ground">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:bg-ink focus:px-3 focus:py-1 focus:text-ground">
        Skip to content
      </a>
      <div className="mx-auto flex h-14 max-w-[85rem] items-center gap-6 px-5 md:h-16 md:px-10">
        <a href="#home" className="tap flex min-w-0 items-center truncate font-display text-xl font-bold uppercase tracking-wide max-[359px]:text-base max-[359px]:tracking-normal">{profile.name}</a>
        <nav aria-label="Sections" className="ml-auto hidden md:block">
          <ul className="flex gap-5 lg:gap-7">
            {SECTIONS.slice(1).map((s) => (
              <li key={s.id}><a href={`#${s.id}`} aria-current={active === s.id ? 'location' : undefined} className={link(s.id)}>{s.label}</a></li>
            ))}
          </ul>
        </nav>
        {drone && (
          <button type="button" onClick={drone.toggle} className="ml-auto shrink-0 border border-edge px-3 py-1 text-sm font-semibold text-mute hover:border-ink hover:text-ink md:ml-0">
            {drone.off ? 'Fly drone' : 'Land drone'}
          </button>
        )}
        {profile.cvUrl && (
          <a href={profile.cvUrl} download className="btn-primary ml-auto !px-3 !py-1.5 !text-base md:ml-0">
            <Download className="size-4" aria-hidden /> CV
          </a>
        )}
      </div>
      <nav aria-label="Sections (compact)" className="overflow-x-auto border-t border-line md:hidden">
        <ul className="flex h-11 items-center justify-between gap-3 px-5">
          {SECTIONS.slice(1).map((s) => (
            <li key={s.id} className="shrink-0"><a href={`#${s.id}`} aria-current={active === s.id ? 'location' : undefined} className={`${link(s.id)} !text-base max-[359px]:!text-sm max-[359px]:!tracking-normal`}>{s.label}</a></li>
          ))}
        </ul>
      </nav>
    </header>
  );
};
export default Header;
