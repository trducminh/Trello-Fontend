import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const apiOrigin = process.env.API_ORIGIN || 'http://localhost:4000';
const stylesDir = fileURLToPath(new URL('../../packages/ui/styles', import.meta.url));

export default defineConfig({
  base: '/admin/',
  plugins: [react()],
  css: {
    preprocessorOptions: {
      scss: { includePaths: [stylesDir] },
    },
  },
  server: {
    port: 5173,
    proxy: { '/api': { target: apiOrigin, changeOrigin: false } },
  },
});
