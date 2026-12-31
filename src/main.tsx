import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// replaces the prepared HTML with the live page, which looks the same
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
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
