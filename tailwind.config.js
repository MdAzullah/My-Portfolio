/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        ground: '#14171A',
        panel: '#1D2226',
        line: '#2E363B',
        edge: '#3A444A', // stronger hairline for instruments and panel frames
        ink: '#E9ECEA',
        mute: '#8E989C',
        signal: '#FF6A13',
        ok: '#4CC38A',
      },
      fontFamily: {
        // narrow fallbacks keep headings from overflowing while the web font is still loading
        display: ['"Barlow Condensed"', '"Roboto Condensed"', '"Arial Narrow"', 'sans-serif-condensed', 'sans-serif'],
        body: ['Barlow', 'system-ui', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'monospace'],
      },
    },
  },
  plugins: [],
};
