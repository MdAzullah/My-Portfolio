/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        ground: '#E8EBEC', // page
        panel: '#F8F9F9', // alternate sections, form
        line: '#C9D0D3',
        edge: '#9AA5AA',
        ink: '#14191C',
        mute: '#526068',
        safety: '#FF6A13', // orange as a surface, always with ink text on it
        signal: '#B53A06', // the same orange, dark enough to read as text
        ok: '#1B7A4B',
      },
      fontFamily: {
        // narrow fallbacks keep headings from overflowing while the web font is still loading
        display: ['"Barlow Condensed"', '"Roboto Condensed"', '"Arial Narrow"', 'sans-serif-condensed', 'sans-serif'],
        body: ['Barlow', '"Barlow Fallback"', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
