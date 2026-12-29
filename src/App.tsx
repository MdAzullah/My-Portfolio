import { lazy, Suspense, useEffect, useState } from 'react';
import Header from './components/Header';
import { hasWebGL } from './robots/store';
import FlightPath from './components/FlightPath';
import Hero from './components/Hero';
import About from './components/About';
import Skills from './components/Skills';
import Experience from './components/Experience';
import Projects from './components/Projects';
import Contact from './components/Contact';
import { profile, SECTIONS } from './data/content';
import { useActiveSection } from './hooks/useActiveSection';

const IDS = SECTIONS.map((s) => s.id);
const RobotLayer = lazy(() => import('./robots/RobotLayer'));

function App() {
  const active = useActiveSection(IDS);
  const [robots, setRobots] = useState(false);
  useEffect(() => {
    // text first: the 3D layer loads when the browser is idle
    const go = () => hasWebGL() && setRobots(true);
    if ('requestIdleCallback' in window) {
      const id = requestIdleCallback(go, { timeout: 1200 });
      return () => cancelIdleCallback(id);
    }
    const t = setTimeout(go, 300);
    return () => clearTimeout(t);
  }, []);
  return (
    <>
      <Header active={active} />
      <main id="main" className="relative">
        <FlightPath />
        <Hero />
        <About active={active === 'about'} />
        <Skills active={active === 'skills'} />
        <Experience active={active === 'experience'} />
        <Projects active={active === 'projects'} />
        <Contact active={active === 'contact'} />
      </main>
      <footer className="border-t border-line px-4 py-8 text-sm text-mute md:px-10">
        <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-4">
          <span>© {new Date().getFullYear()} {profile.name}</span>
          <a href="#home" className="hover:text-signal">Back to top</a>
        </div>
      </footer>
      {robots && (
        <Suspense fallback={null}>
          <RobotLayer />
        </Suspense>
      )}
    </>
  );
}

export default App;
