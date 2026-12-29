import { useSyncExternalStore } from 'react';
import { Download, PlaneLanding, PlaneTakeoff } from 'lucide-react';
import { robotStore } from '../robots/store';
import { profile, SECTIONS } from '../data/content';

type Props = { active: string };

const Readout = ({ id, label, unit }: { id: string; label: string; unit: string }) => (
  <span className="flex shrink-0 gap-1.5 whitespace-nowrap">
    <span className="text-mute">{label}</span>
    <span id={id} className="whitespace-pre text-ink tabular">---</span>
    <span className="hidden text-mute sm:inline">{unit}</span>
  </span>
);

const Header = ({ active }: Props) => {
  const wp = SECTIONS.findIndex((s) => s.id === active) + 1;
  const robots = useSyncExternalStore(robotStore.subscribe, robotStore.get);
  return (
    <header className="fixed inset-x-0 top-0 z-30 border-b border-line bg-ground/95">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:bg-signal focus:px-3 focus:py-1 focus:text-ground">
        Skip to content
      </a>
      <div className="flex h-14 items-center gap-6 px-4 md:px-10">
        <a href="#home" className="min-w-0 truncate font-display text-lg font-bold uppercase tracking-wide sm:text-xl">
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
          <span className="ml-auto md:ml-0 border border-dashed border-mute/50 px-3 py-1 font-display uppercase text-mute">[CV]</span>
        )}
      </div>
      {/* Telemetry: ALT/SPD/HDG are written live by the drone (src/robots); WP is the current section. */}
      <div className="flex h-8 items-center gap-4 overflow-x-auto border-t border-line bg-panel px-4 font-mono text-xs md:gap-8 md:px-10">
        <Readout id="tel-alt" label="ALT" unit="px" />
        <Readout id="tel-spd" label="SPD" unit="px/s" />
        <Readout id="tel-hdg" label="HDG" unit="°" />
        <span className="flex shrink-0 gap-1.5 whitespace-nowrap">
          <span className="text-mute">WP</span>
          <span className="text-signal tabular">{wp}/{SECTIONS.length}</span>
        </span>
        {!robots.available && robots.skipped && (
          <button
            type="button"
            onClick={() => robotStore.requestLoad()}
            className="ml-auto flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap px-1 font-body text-xs font-semibold uppercase tracking-wider text-mute hover:text-signal"
            title={`3D robots were not loaded because of: ${robots.skipped}`}
          >
            <PlaneTakeoff className="size-3.5" aria-hidden />
            Load robots
          </button>
        )}
        {robots.available && (
          <button
            type="button"
            aria-pressed={robots.parked}
            onClick={() => robotStore.setParked(!robots.parked)}
            className="ml-auto flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap px-1 font-body text-xs font-semibold uppercase tracking-wider text-mute hover:text-signal"
          >
            {robots.parked ? <PlaneTakeoff className="size-3.5" aria-hidden /> : <PlaneLanding className="size-3.5" aria-hidden />}
            {robots.parked ? 'Fly drone' : 'Land drone'}
          </button>
        )}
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
