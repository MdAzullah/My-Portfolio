import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vitejs.dev/config/
export default defineConfig({
  base: '/My-Portfolio/', // GitHub Pages serves at mdazullah.github.io/My-Portfolio/
  plugins: [react()],
  optimizeDeps: {
    exclude: ['lucide-react'],
  },
});
