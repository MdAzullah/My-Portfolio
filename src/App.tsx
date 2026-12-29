import { Component, lazy, Suspense, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import Header from './components/Header';
import { hasWebGL, robotStore, skipReason } from './robots/store';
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

/** The 3D layer is optional: if its download fails (flaky network) or it throws, the page carries on without it. */
class Optional extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

function App() {
  const active = useActiveSection(IDS);
  const [robots, setRobots] = useState(false);
  const wanted = useSyncExternalStore(robotStore.subscribe, () => robotStore.get().wanted);
  useEffect(() => {
    // text first: the 3D layer loads when the browser is idle
    const go = () => {
      if (!hasWebGL()) return;
      const reason = skipReason();
      if (reason) robotStore.setSkipped(reason);
      else setRobots(true);
    };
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
          <a href="#home" className="-my-2 inline-block py-2 hover:text-signal">Back to top</a>
        </div>
      </footer>
      {(robots || wanted) && (
        <Optional>
        <Suspense fallback={null}>
          <RobotLayer />
        </Suspense>
        </Optional>
      )}
    </>
  );
}

export default App;
