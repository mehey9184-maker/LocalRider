import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig, loadEnv} from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({mode}) => {
  const env = loadEnv(mode, '.', '');
  // Include the complete static graph, even when Rollup creates shared chunks.
  const shell = new Set(['index.html', 'manifest.json', 'app-icon.svg']);
  return {
    plugins: [
      {
        name: 'rider-shell',
        apply: 'build',
        generateBundle(_, bundle) {
          function include(file: string) {
            if (shell.has(file)) return;
            shell.add(file);
            const chunk = bundle[file];
            if (chunk?.type !== 'chunk') return;
            chunk.imports.forEach(include);
            chunk.viteMetadata?.importedCss.forEach(include);
          }
          for (const chunk of Object.values(bundle)) {
            if (chunk.type === 'chunk' && (chunk.isEntry || /^(virtual_pwa-register|workbox-window)/.test(chunk.name))) {
              include(chunk.fileName);
            }
          }
        }
      },
      react(), 
      tailwindcss(),
      VitePWA({
        strategies: 'injectManifest',
        srcDir: 'src',
        filename: 'sw.ts',
        registerType: 'autoUpdate',
        injectManifest: {
          globPatterns: ['**/*.{js,css,html}', 'app-icon.svg', 'manifest.json'],
          manifestTransforms: [async entries => ({
            manifest: entries.filter(entry => shell.has(entry.url)),
            warnings: []
          })]
        },
        manifest: false // using the existing public/manifest.json
      })
    ],
    build: {
      rollupOptions: {
        output: {
          // Keep stable dependencies reusable across rider UI releases.
          manualChunks(id) {
            if (/\/node_modules\/(react|react-dom|scheduler)\//.test(id)) return 'react';
            if (/\/node_modules\/(framer-motion|motion|motion-dom|motion-utils)\//.test(id)) return 'motion';
            if (/\/node_modules\/@firebase\/(auth|app|messaging|installations|util|component|logger)\//.test(id)) return 'identity';
          }
        }
      }
    },
    define: {
      'process.env.GEMINI_API_KEY': JSON.stringify(env.GEMINI_API_KEY),
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    optimizeDeps: {
      include: ['react-leaflet', 'leaflet', 'leaflet-routing-machine'],
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modifyâfile watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
    },
  };
});
