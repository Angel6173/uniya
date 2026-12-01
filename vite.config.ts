import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// Configuración de Vite. `host: true` permite abrir la app desde el celular
// en la misma red Wi-Fi (útil para probar en 375 px reales).
export default defineConfig({
  plugins: [
    react(),
    // PWA: UniYa se puede instalar en el celular como una app (ícono, pantalla completa, abre sin internet).
    VitePWA({
      registerType: 'autoUpdate', // al publicar una versión nueva, se actualiza sola
      includeAssets: ['favicon.svg', 'icons/apple-touch-icon.png'],
      manifest: {
        name: 'UniYa — todo tu campus en una app',
        short_name: 'UniYa',
        description: 'Mapa del campus, espacios libres, comunidad de ayuda y eventos de la UNSA.',
        lang: 'es-PE',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        theme_color: '#8f1d42',
        background_color: '#8f1d42',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Guarda los archivos de la app para que abra rápido y aunque se caiga el internet.
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
        navigateFallback: '/index.html',
        // Las rutas internas de Firebase Auth no deben responderse con la app.
        navigateFallbackDenylist: [/^\/__\//],
        runtimeCaching: [
          {
            // Teselas del mapa ya vistas: se reutilizan sin volver a descargarlas.
            urlPattern: /^https:\/\/[abc]\.tile\.openstreetmap\.org\/.*/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'mapa-teselas',
              expiration: { maxEntries: 400, maxAgeSeconds: 7 * 24 * 60 * 60 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
    }),
  ],
  server: { host: true },
  build: {
    // El único archivo grande es Firebase (~700 kB) y solo se descarga en modo Firebase (import dinámico).
    chunkSizeWarningLimit: 800,
    rollupOptions: {
      output: {
        // Separa las librerías grandes en archivos aparte (cargan en paralelo y se cachean mejor).
        manualChunks: {
          mapa: ['leaflet', 'react-leaflet'],
          react: ['react', 'react-dom', 'react-router-dom'],
        },
      },
    },
  },
});
