import { expect, type Browser, type BrowserContext, type Page, type TestInfo } from '@playwright/test'

/** 시험 계정(실제 계정 아님). .test 도메인은 메일이 갈 수 없는 예약 도메인. */
export const ACCOUNTS = { A: 'flow-a@sono.test', B: 'flow-b@sono.test' } as const
export type AccountKey = keyof typeof ACCOUNTS

const URL_ = () => process.env.SONO_LOCAL_URL!
const PUB = () => process.env.SONO_LOCAL_PUBLISHABLE!
const SECRET = () => process.env.SONO_LOCAL_SECRET!

/** 계정을 지우고 만드는 일은 로컬 스택에서만 한다 */
export function assertLocal() {
  const host = new URL(URL_()).hostname
  if (!['127.0.0.1', 'localhost'].includes(host)) throw new Error(`로컬 Supabase가 아님: ${host}`)
}

type Opts = { method?: string; body?: unknown; prefer?: string }

/** 로컬 관리자 호출(계정 준비용) */
export async function admin(path: string, o: Opts = {}) {
  assertLocal()
  const r = await fetch(URL_() + path, {
    method: o.method ?? 'GET',
    headers: { apikey: SECRET(), Authorization: `Bearer ${SECRET()}`, 'Content-Type': 'application/json', ...(o.prefer ? { Prefer: o.prefer } : {}) },
    body: o.body ? JSON.stringify(o.body) : undefined,
  })
  if (!r.ok) throw new Error(`${o.method ?? 'GET'} ${path} → ${r.status} ${await r.text()}`)
  const t = await r.text()
  return t ? JSON.parse(t) : null
}

export interface SessionJson { access_token: string; refresh_token: string; expires_at: number; user: { id: string } }

/** 비밀번호로 로그인(앱 화면은 구글 로그인만 있으므로 세션을 받아 브라우저에 넣는다) */
export async function signIn(key: AccountKey): Promise<SessionJson> {
  const r = await fetch(`${URL_()}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: PUB(), 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: ACCOUNTS[key], password: process.env[`SONO_PW_${key}`] }),
  })
  if (!r.ok) throw new Error(`로그인 실패 ${key}: ${r.status} ${await r.text()}`)
  return r.json()
}

/** 앱과 같은 공개 키로 REST를 바로 부른다. token이 없으면 로그아웃 상태. */
export async function rest(path: string, token?: string): Promise<{ status: number; rows: unknown[] }> {
  const r = await fetch(`${URL_()}/rest/v1/${path}`, { headers: { apikey: PUB(), ...(token ? { Authorization: `Bearer ${token}` } : {}) } })
  const body = await r.json().catch(() => null)
  return { status: r.status, rows: Array.isArray(body) ? body : [] }
}

export function kstToday(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
}

/**
 * classify 서버 함수 대신 정해진 답을 주는 가짜 AI(실제 Claude는 부르지 않음).
 * 진짜 함수처럼 요청한 사람의 토큰으로 서버의 메모를 읽고, 없으면 404 — 메모가 먼저 동기화됐는지도 확인된다.
 * 메모 글 규칙: " / "로 나눈 조각마다 "일정 제목"이면 오늘 15:00 일정, 아니면 오늘 할 일.
 */
async function fakeClassify(ctx: BrowserContext) {
  const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'POST, OPTIONS' }
  await ctx.route('**/functions/v1/classify', async (route) => {
    const req = route.request()
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 200, headers: cors, body: 'ok' })
    const token = (req.headers()['authorization'] ?? '').replace(/^Bearer /, '')
    const { memo_id } = req.postDataJSON() as { memo_id: string }
    const { rows } = await rest(`memos?id=eq.${memo_id}&select=text`, token)
    const memo = rows[0] as { text: string } | undefined
    if (!memo) return route.fulfill({ status: 404, headers: cors, contentType: 'application/json', body: '{"error":"not_found"}' })
    const day = kstToday()
    const items = memo.text.split(' / ').map((seg) => {
      const ev = seg.startsWith('일정 ')
      return {
        kind: ev ? 'event' : 'task', title: ev ? seg.slice(3) : seg, date: day,
        start_time: ev ? '15:00' : null, end_time: ev ? '16:00' : null,
        project_name: null, new_project: false, steps: [], tags: [], priority: 0,
        needs_confirmation: false, confirmation_note: null, date_evidence: '오늘',
      }
    })
    return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify({ items }) })
  })
}

/** 한 기기(브라우저 문맥)를 연다. session을 주면 로그인된 상태로 시작한다. */
export async function openDevice(browser: Browser, info: TestInfo, session?: SessionJson): Promise<{ ctx: BrowserContext; page: Page }> {
  const u = info.project.use
  const ctx = await browser.newContext({ viewport: u.viewport, hasTouch: u.hasTouch, baseURL: u.baseURL, locale: u.locale, timezoneId: u.timezoneId })
  await fakeClassify(ctx)
  if (session) {
    // supabase-js 기본 저장 이름: sb-<주소 첫 마디>-auth-token
    const storageKey = `sb-${new URL(URL_()).hostname.split('.')[0]}-auth-token`
    await ctx.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, v) }, [storageKey, JSON.stringify(session)] as const)
  }
  const page = await ctx.newPage()
  return { ctx, page }
}

export async function throwMemo(page: Page, text: string, project: string) {
  if (project === 'pc') {
    const input = page.getByRole('textbox', { name: '메모 입력' })
    await input.fill(text)
    await input.press('Enter')
  } else {
    await page.getByRole('button', { name: '새 메모' }).click()
    await page.getByRole('textbox', { name: '메모 입력' }).fill(text)
    await page.getByRole('button', { name: '보내기' }).click()
  }
}

export async function goMenu(page: Page, name: string, project: string) {
  if (project === 'phone') await page.getByRole('tablist', { name: '주 메뉴' }).getByRole('tab', { name }).click()
  else await page.getByRole('navigation', { name: '주 메뉴' }).getByRole('link', { name, exact: true }).click()
}

/** 서버에 조건에 맞는 줄이 생길 때까지 기다린다(동기화 확인) */
export async function waitServer(path: string, token: string, count = 1) {
  await expect.poll(async () => (await rest(path, token)).rows.length, { timeout: 15_000 }).toBe(count)
}
