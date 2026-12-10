import { defineConfig } from '@playwright/test'
import { execSync } from 'node:child_process'

// 계획 Task 12 · 설계 §10: 로컬 Supabase(`npx supabase start`)에 붙인 실제 사용 흐름.
// 키는 로컬 스택이 알려 주는 값을 쓴다(원격 값·비밀은 쓰지 않음).
if (!process.env.SONO_LOCAL_URL) {
  const raw = execSync('npx supabase status -o json', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
  const s = JSON.parse(raw.slice(raw.indexOf('{')))
  if (!s.API_URL || !s.PUBLISHABLE_KEY || !s.SECRET_KEY) throw new Error('로컬 Supabase가 꺼져 있어요: npx supabase start')
  process.env.SONO_LOCAL_URL = s.API_URL
  process.env.SONO_LOCAL_PUBLISHABLE = s.PUBLISHABLE_KEY
  process.env.SONO_LOCAL_SECRET = s.SECRET_KEY
}

const PORT = 5175

export default defineConfig({
  testDir: 'e2e',
  testMatch: 'flows.spec.ts',
  globalSetup: './e2e/flows.setup.ts',
  timeout: 60_000,
  // 시험 계정 A를 여러 테스트가 같이 쓰므로(같은 날 일기 한 줄) 차례로 돈다
  workers: 1,
  use: { baseURL: `http://localhost:${PORT}/sono/`, locale: 'ko-KR', timezoneId: 'Asia/Seoul' },
  projects: [
    { name: 'phone', use: { viewport: { width: 360, height: 800 }, hasTouch: true } },
    { name: 'tablet', use: { viewport: { width: 800, height: 1280 }, hasTouch: true } },
    { name: 'pc', use: { viewport: { width: 1280, height: 800 } } },
  ],
  webServer: {
    command: `npx vite --port ${PORT} --strictPort --bypass-lock`,
    url: `http://localhost:${PORT}/sono/`,
    // 이미 있는 환경 변수는 .env.local(원격 값)보다 앞선다
    env: {
      VITE_SUPABASE_URL: process.env.SONO_LOCAL_URL!,
      VITE_SUPABASE_ANON_KEY: process.env.SONO_LOCAL_PUBLISHABLE!,
      VITE_LOCAL_ONLY: '0',
    },
    reuseExistingServer: false,
    timeout: 60_000,
  },
})
