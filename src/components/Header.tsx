import { Download } from 'lucide-react';
import { profile, SECTIONS } from '../data/content';

type Props = { active: string };

const Readout = ({ label, value }: { label: string; value: string }) => (
  <span className="flex shrink-0 gap-1.5 whitespace-nowrap">
    <span className="text-mute">{label}</span>
    <span className="text-ink tabular">{value}</span>
  </span>
);

const Header = ({ active }: Props) => {
  const wp = SECTIONS.findIndex((s) => s.id === active) + 1;
  return (
    <header className="fixed inset-x-0 top-0 z-30 border-b border-line bg-ground/95">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:bg-signal focus:px-3 focus:py-1 focus:text-ground">
        Skip to content
      </a>
      <div className="flex h-14 items-center gap-6 px-4 md:px-10">
        <a href="#home" className="font-display text-xl font-bold uppercase tracking-wide whitespace-nowrap">
          {profile.name}
        </a>
        <nav aria-label="Sections" className="ml-auto hidden md:block">
          <ul className="flex gap-7">
            {SECTIONS.slice(1).map((s) => (
              <li key={s.id}>
                <a
                  href={`#${s.id}`}
                  aria-current={active === s.id ? 'location' : undefined}
                  className={`font-display text-lg font-medium uppercase tracking-wide transition-colors hover:text-signal ${active === s.id ? 'text-signal' : 'text-mute'}`}
                >
                  {s.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        {profile.cvUrl ? (
          <a href={profile.cvUrl} download className="btn-primary ml-auto md:ml-0 !px-3 !py-1.5 !text-base">
            <Download className="size-4" aria-hidden /> CV
          </a>
        ) : (
          <span className="ml-auto md:ml-0 border border-dashed border-signal/60 px-3 py-1 font-display uppercase text-signal/90">[CV]</span>
        )}
      </div>
      {/* Telemetry strip: ALT/SPD/HDG come from the drone (stage 2); WP is the live section. */}
      <div className="flex h-8 items-center gap-5 overflow-x-auto border-t border-line bg-panel px-4 font-mono text-xs md:gap-8 md:px-10">
        <Readout label="ALT" value="---" />
        <Readout label="SPD" value="---" />
        <Readout label="HDG" value="---" />
        <span className="flex shrink-0 gap-1.5 whitespace-nowrap">
          <span className="text-mute">WP</span>
          <span className="text-signal tabular">{wp}/{SECTIONS.length}</span>
        </span>
      </div>
      <nav aria-label="Sections (compact)" className="overflow-x-auto border-t border-line md:hidden">
        <ul className="flex h-10 items-center gap-5 px-4">
          {SECTIONS.slice(1).map((s) => (
            <li key={s.id} className="shrink-0">
              <a href={`#${s.id}`} aria-current={active === s.id ? 'location' : undefined} className={`font-display text-base font-medium uppercase tracking-wide ${active === s.id ? 'text-signal' : 'text-mute'}`}>{s.label}</a>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
};
export default Header;
