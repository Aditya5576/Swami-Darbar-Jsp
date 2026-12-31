import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({ command, mode }) => {
  const isDevServer = command === 'serve' && mode !== 'production';
  const buildId = mode === 'production' ? `build-${Date.now()}` : 'dev';
  return {
    define: {
      __APP_BUILD_ID__: JSON.stringify(buildId),
      __IS_DEV_SERVER__: JSON.stringify(isDevServer),
    },
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: [],
        includeManifestIcons: false,
        manifest: {
          id: '/',
          lang: 'mr',
          name: 'श्री स्वामी समर्थ सेवा केंद्र, जयसिंगपूर',
          short_name: 'स्वामी समर्थ',
          description: 'श्री स्वामी समर्थ सेवा केंद्र, जयसिंगपूर (जि. कोल्हापूर) • दिनदर्शिका, पंचांग, नित्यसेवा व सण उत्सव.',
          theme_color: '#7c2d12',
          background_color: '#fff7ed',
          display: 'standalone',
          orientation: 'any',
          start_url: '/',
          scope: '/',
          categories: ['lifestyle', 'utilities', 'books'],
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,svg,jpg,jpeg,webp,woff,woff2,mp3,wav,json}'],
          globIgnores: [
            '**/assets/aistudio/image_*.png',
            '**/assets/aistudio/*Template*.png',
            '**/assets/aistudio/WhatsApp_Image_*.jpeg',
            '**/assets/aistudio/*.pdf',
            '**/assets/html2canvas-*.js',
            '**/assets/index.es-*.js',
            '**/assets/purify.es-*.js',
            '**/test_crop.jpg',
            '**/ocr/**',
          ],
          maximumFileSizeToCacheInBytes: 10 * 1024 * 1024,
          cleanupOutdatedCaches: true,
          clientsClaim: true,
          skipWaiting: true,
          navigateFallback: '/index.html',
          navigateFallbackDenylist: [/^\/api\//, /^\/assets\//, /^\/ocr\//, /\.(?:png|jpe?g|webp|svg|ico|pdf|gz|wasm)$/i],
          ignoreURLParametersMatching: [/^v$/],
          importScripts: ['/sw-custom.js'],
          runtimeCaching: [
            {
              urlPattern: /\/api\/youtube\/kumudinidabade/i,
              handler: 'NetworkFirst',
              options: {
                cacheName: 'swami-youtube-feed-cache',
                networkTimeoutSeconds: 3,
                expiration: {
                  maxEntries: 5,
                  maxAgeSeconds: 60 * 60 * 24 * 30, // 30 days
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/i\.ytimg\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'swami-youtube-thumbs-cache',
                expiration: {
                  maxEntries: 60,
                  maxAgeSeconds: 60 * 60 * 24 * 90, // 90 days
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /\/api\/gallery\/temple-photos/i,
              handler: 'NetworkFirst',
              options: {
                cacheName: 'swami-gallery-feed-cache',
                networkTimeoutSeconds: 3,
                expiration: {
                  maxEntries: 5,
                  maxAgeSeconds: 60 * 60 * 24 * 30, // 30 days
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/lh3\.googleusercontent\.com\/pw\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'swami-temple-photos-cache',
                expiration: {
                  maxEntries: 120,
                  maxAgeSeconds: 60 * 60 * 24 * 60, // 60 days
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365, // 1 year
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 20,
                  maxAgeSeconds: 60 * 60 * 24 * 365, // 1 year
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: true,
          type: 'module',
        },
      }),
    ],
    build: {
      cssCodeSplit: true,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('node_modules/react/') || id.includes('node_modules/react-dom/') || id.includes('node_modules/scheduler/')) {
              return 'react-vendor';
            }
            if (id.includes('node_modules/lucide-react/')) {
              return 'icons-vendor';
            }
            return undefined;
          },
        },
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    optimizeDeps: {
      include: ['tesseract.js'],
    },
    server: {
      hmr: false,
      ws: false as const,
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
