import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa';
import { fileURLToPath, URL } from 'node:url';
const currentAssets = new Set(['index.html', 'registerSW.js', 'icon.svg', 'icon-192.png', 'icon-512.png']);

// https://vite.dev/config/
export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src',import.meta.url)) } },
  build: { emptyOutDir: true },
  plugins: [
    react(),
    { name: 'current-build-assets', generateBundle(_options, bundle) { for (const name of Object.keys(bundle)) currentAssets.add(name); } },
    VitePWA({
      registerType: 'prompt',
      injectRegister: 'auto',
      manifest: { name: 'Sổ Tay — Ghi chú & công việc', short_name: 'Sổ Tay', description: 'Ghi chú riêng tư, lịch âm dương và công việc nhóm.', lang: 'vi', start_url: '/', display: 'standalone', background_color: '#faf7f2', theme_color: '#ad512e', icons: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: '/icon-512.png', sizes: '512x512', type: 'image/png' }] },
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png}'], manifestTransforms: [async entries => ({ manifest: entries.filter(entry => currentAssets.has(entry.url)), warnings: [] })], navigateFallbackDenylist: [/^\/api\//, /^\/auth\//], cleanupOutdatedCaches: true },
      devOptions: { enabled: false },
    }),
  ]
});

