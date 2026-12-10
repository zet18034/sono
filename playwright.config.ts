import { defineConfig } from '@playwright/test'

// 설계 §10: 폰·태블릿·PC 세 폭에서 모두 확인한다.
export default defineConfig({
  testDir: 'e2e',
  testIgnore: 'flows.spec.ts', // 로컬 Supabase가 필요한 흐름 테스트는 playwright.flows.config.ts
  timeout: 30_000,
  use: { baseURL: 'http://localhost:5174/sono/', locale: 'ko-KR', timezoneId: 'Asia/Seoul' },
  projects: [
    { name: 'phone', use: { viewport: { width: 360, height: 800 }, hasTouch: true } },
    { name: 'tablet', use: { viewport: { width: 800, height: 1280 }, hasTouch: true } },
    { name: 'pc', use: { viewport: { width: 1440, height: 900 } } },
  ],
  webServer: {
    command: 'npx vite --port 5174 --strictPort --bypass-lock',
    url: 'http://localhost:5174/sono/',
    env: { VITE_LOCAL_ONLY: '1' },
    reuseExistingServer: true,
    timeout: 60_000,
  },
})
