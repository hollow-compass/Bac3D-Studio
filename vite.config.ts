import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig } from 'vitest/config';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // Mise a jour proposee, jamais imposee : on ne recharge pas l'onglet en plein travail.
      registerType: 'prompt',
      // Enregistrement fait a la main dans src/pwa.ts, pour pouvoir le desactiver
      // dans l'application de bureau (WebView2) et dans le build HTML autonome.
      injectRegister: false,
      includeAssets: ['apple-touch-icon.png', 'pwa-192x192.png', 'pwa-512x512.png'],
      manifest: {
        id: '/',
        name: 'Bac3D Studio',
        short_name: 'Bac3D',
        lang: 'fr',
        description:
          'Generateur parametrique STL / 3MF pour moules de coulee resine et bacs imprimes en 3D.',
        theme_color: '#0b0f17',
        background_color: '#0b0f17',
        display: 'standalone',
        start_url: '/',
        scope: '/',
        icons: [
          { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          {
            src: '/pwa-maskable-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,wasm}'],
        // Le build HTML autonome est un artefact separe : il ne doit pas etre precharge.
        globIgnores: ['**/Bac3D_Studio_Offline.html'],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  define: {
    __OFFLINE_BUILD__: 'false',
  },
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, '.'),
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
