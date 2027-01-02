import { ArrowUp } from 'lucide-react';
import { lazy, Suspense, useEffect, useState } from 'react';
import Header from './components/Header';
import Hero from './components/Hero';
import About from './components/About';
import Skills from './components/Skills';
import Experience from './components/Experience';
import Projects from './components/Projects';
import Contact from './components/Contact';
import Fly from './components/Fly';
import { profile, SECTIONS } from './data/content';
import { heroLanded } from './lib/heroLanded';
import { drawLowerPart } from './lib/lowerPart';
import { modest } from './lib/device';
import { useActiveSection } from './hooks/useActiveSection';

const IDS = SECTIONS.map((s) => s.id);

const CursorDrone = lazy(() => import('./robots/CursorDrone'));
const KEY = 'drone-off';
const stored = () => {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
};

function App() {
  const active = useActiveSection(IDS);
  // it follows the mouse, or the finger on touch screens; it loads after the big drone has landed
  const [canFly, setCanFly] = useState(false);
  const [off, setOff] = useState(stored);
  useEffect(drawLowerPart, []);
  useEffect(() => {
    if (!window.matchMedia('(prefers-reduced-motion: no-preference)').matches || modest()) return;
    let here = true;
    void heroLanded.then(() => here && setCanFly(true));
    return () => {
      here = false;
    };
  }, []);
  const toggle = () => {
    setOff(!off);
    try {
      localStorage.setItem(KEY, off ? '0' : '1');
    } catch {
      /* storage blocked: the choice lasts for this visit */
    }
  };
  return (
    <>
      <Header active={active} drone={canFly ? { off, toggle } : null} />
      <main id="main">
        <Hero />
        {/* each in its own Suspense: React brings them to life one at a time, after the top */}
        <Suspense><About /></Suspense>
        <Suspense><Projects /></Suspense>
        <Suspense><Experience /></Suspense>
        <Suspense><Skills /></Suspense>
        <Suspense><Fly /></Suspense>
        <Suspense><Contact /></Suspense>
      </main>
      <footer className="px-4 pb-28 pt-6 text-sm text-mute sm:px-6 md:px-10 md:pb-10">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
          <span>© {new Date().getFullYear()} {profile.name}</span>
          <a href="#home" className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-4 font-medium text-ink hover:text-signal">Back to top <ArrowUp className="size-4" aria-hidden /></a>
        </div>
      </footer>
      {canFly && !off && <Suspense fallback={null}><CursorDrone /></Suspense>}
    </>
  );
}

export default App;
