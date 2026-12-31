import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vitejs.dev/config/
export default defineConfig({
  base: '/My-Portfolio/', // GitHub Pages serves at mdazullah.github.io/My-Portfolio/
  plugins: [react()],
  optimizeDeps: {
    exclude: ['lucide-react'],
    // used only by the robots' background thread: prepared at start-up, or the first visit after 'npm run dev' reloads halfway
    include: ['three', 'three/examples/jsm/loaders/GLTFLoader.js', 'three/examples/jsm/libs/meshopt_decoder.module.js', 'three/examples/jsm/environments/RoomEnvironment.js'],
  },
});
