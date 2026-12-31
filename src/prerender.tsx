import { renderToString } from 'react-dom/server';
import App from './App';

/** The whole page as HTML. Runs in Node (vite.config.ts), never in the browser. */
export const page = () => renderToString(<App />);
