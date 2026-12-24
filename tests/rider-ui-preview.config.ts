import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { resolve } from 'node:path';

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  publicDir: false,
  build: {
    outDir: 'dist-rider-ui-fixture',
    emptyOutDir: true,
    rollupOptions: { input: resolve(process.cwd(), 'tests/rider-ui-fixture.html') },
  }
});
