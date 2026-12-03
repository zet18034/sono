/// <reference types="vitest/config" />
import preact from '@preact/preset-vite'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// 배포 주소: https://zet18034.github.io/sono/
export default defineConfig({
  base: '/sono/',
  plugins: [
    preact(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg'],
      manifest: {
        name: 'Sono',
        short_name: 'Sono',
        description: '생각나면 던지고, AI가 정리해 주는 소소한 노트',
        lang: 'ko',
        start_url: '/sono/#/today',
        scope: '/sono/',
        display: 'standalone',
        background_color: '#ffffff',
        theme_color: '#4772fa',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        shortcuts: [
          { name: '새 메모', url: '/sono/#/today?new=1' },
          { name: '오늘', url: '/sono/#/today' },
        ],
      },
    }),
  ],
  server: { port: 5173, strictPort: true },
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
})
