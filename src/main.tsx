import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { modest, reducedMotion } from './lib/device';
import App from './App.tsx';
import './index.css';

const root = document.getElementById('root')!;
const app = <StrictMode><App /></StrictMode>;
// The page is already in index.html, prepared for a normal device: bring it to life in place. Other devices get their own version.
const phone = Math.min(window.innerWidth, window.innerHeight) < 768 && window.devicePixelRatio < 1.8; // gets the small pictures, see DroneFilm.tsx
if (root.firstElementChild && !modest() && !reducedMotion() && !phone) hydrateRoot(root, app);
else createRoot(root).render(app);
if (import.meta.env.DEV) setTimeout(() => document.getElementById('dev-css')?.remove(), 1000); // from here on the dev server keeps the styles up to date

// Opened with a link such as #about: the page stays on that section while it loads, without sliding there.
const target = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
const stay = () => {
  if (location.hash.length > 1 && target?.type === 'navigate') document.getElementById(location.hash.slice(1))?.scrollIntoView();
};
let touched = false;
for (const type of ['wheel', 'touchstart', 'keydown', 'pointerdown'] as const) addEventListener(type, () => (touched = true), { once: true, passive: true });
requestAnimationFrame(stay);
void document.fonts.ready.then(() => {
  if (!touched) stay();
  document.documentElement.style.scrollBehavior = ''; // menu links slide again from now on
});
