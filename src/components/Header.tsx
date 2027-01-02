import { Download } from 'lucide-react';
import { profile, SECTIONS } from '../data/content';

/** Floating menu: one bar at the top; on phones the links sit in a bar at the bottom, within reach of the thumb. */
const Header = ({ active, drone }: { active: string; drone: { off: boolean; toggle: () => void } | null }) => {
  const links = SECTIONS.slice(1);
  return (
    <>
      <header className="pointer-events-none fixed inset-x-0 top-0 z-30 px-3 pt-3 md:px-6 md:pt-4">
        <a href="#main" className="pointer-events-auto sr-only focus:not-sr-only focus:absolute focus:left-6 focus:top-5 focus:z-50 focus:rounded-full focus:bg-ink focus:px-4 focus:py-2 focus:text-ground">
          Skip to content
        </a>
        <div className="float pointer-events-auto mx-auto flex h-14 max-w-6xl items-center gap-3 rounded-full bg-white pl-5 pr-2">
          <a href="#home" className="tap flex min-w-0 items-center truncate text-[1.05rem] font-semibold tracking-[-0.03em] max-[359px]:text-[0.92rem]">{profile.name}</a>
          <nav aria-label="Sections" className="mx-auto hidden md:block">
            <ul className="flex">
              {links.map((s) => (
                <li key={s.id}>
                  <a href={`#${s.id}`} aria-current={active === s.id ? 'location' : undefined} className={`flex h-10 items-center rounded-full px-4 text-[0.95rem] font-medium transition-colors ${active === s.id ? 'bg-ink text-white' : 'text-mute hover:text-ink'}`}>{s.label}</a>
                </li>
              ))}
            </ul>
          </nav>
          {/* its place is kept free until the small drone is there, so the links do not move */}
          <span className="ml-auto flex shrink-0 justify-end md:ml-0 md:min-w-[6.6rem]">
            {drone && (
              <button type="button" onClick={drone.toggle} className="h-10 rounded-full bg-ground px-4 text-sm font-medium text-ink max-[359px]:px-3 max-[359px]:text-[0.8rem] transition-colors hover:bg-line">
                {drone.off ? 'Fly drone' : 'Land drone'}
              </button>
            )}
          </span>
          {profile.cvUrl && (
            <a href={profile.cvUrl} download className="flex h-10 items-center gap-2 rounded-full bg-safety px-4 text-sm font-semibold text-ink">
              <Download className="size-4" aria-hidden /> CV
            </a>
          )}
        </div>
      </header>
      <nav aria-label="Sections (phone)" className="tabbar fixed inset-x-3 bottom-3 z-30 md:hidden">
        <ul className="mx-auto flex max-w-md justify-between rounded-full bg-ink p-1.5">
          {links.map((s) => (
            <li key={s.id}>
              <a href={`#${s.id}`} aria-current={active === s.id ? 'location' : undefined} className={`flex h-11 items-center rounded-full px-[clamp(0.32rem,2vw,0.85rem)] text-[clamp(0.7rem,3.2vw,0.875rem)] font-medium max-[359px]:px-1.5 max-[359px]:text-[0.68rem] max-[359px]:tracking-[-0.02em] transition-colors ${active === s.id ? 'bg-safety text-ink' : 'text-ground/80'}`}>{s.label}</a>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
};
export default Header;
