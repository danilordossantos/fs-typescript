import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The frontend always calls the relative /api (src/constants.ts). In
// development (`npm run dev`) and in E2E tests (`vite preview` on the
// production build), Vite forwards those requests to the backend, as in
// Full Stack Open part 3. In production Express serves both on one origin.
const apiProxy = {
  '/api': {
    target: 'http://localhost:3001',
    changeOrigin: true,
  },
};

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  server: { proxy: apiProxy },
  preview: { proxy: apiProxy },
});
