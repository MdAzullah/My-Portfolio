import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Power-up sequence only when the app arrives fast; on slow networks the static first screen was already readable.
if (performance.now() < 1500) {
  document.documentElement.classList.add('boot');
  setTimeout(() => document.documentElement.classList.remove('boot'), 2500);
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
