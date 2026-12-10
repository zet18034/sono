import { test, expect } from '@playwright/test'
import { goMenu, kstToday, openDevice, rest, signIn, throwMemo, waitServer } from './flows.helpers'

// 계획 Task 12 · 설계 §10 — 로컬 Supabase + 시험 계정 A·B. 실행: npm run test:flows
// 분류는 가짜 AI(flows.helpers의 fakeClassify), 나머지(로그인 세션·동기화·RLS)는 실제 로컬 서버.

const tag = (p: string) => `${p}${Date.now().toString(36).slice(-5)}`

test('① 메모 → 제안 → 승인 → 오늘·캘린더 ② 새로고침·다른 기기에서도 보임 ⑤ 캡처', async ({ browser }, info) => {
  const p = info.project.name
  const t = tag(p)
  const A = await signIn('A')
  const { ctx, page } = await openDevice(browser, info, A)
  await page.goto('./#/today')
  await expect(page.getByRole('heading', { name: '오늘', level: 1 })).toBeVisible()

  const task = `보고서 제출 ${t}`
  const ev = `치과 ${t}`
  const memo = `${task} / 일정 ${ev}`
  await throwMemo(page, memo, p)
  const card = page.getByRole('article', { name: `제안: ${memo}` })
  await expect(card).toBeVisible({ timeout: 15_000 })
  await page.screenshot({ path: `screenshots/flows-${p}-1-proposal.png` })
  await card.getByRole('button', { name: '모두 승인' }).click()

  await expect(page.locator('[aria-label="오늘 할 일"]').getByText(task)).toBeVisible()
  await expect(page.locator('[aria-label="오늘 일정"]').getByText(ev)).toBeVisible()
  await page.screenshot({ path: `screenshots/flows-${p}-2-today.png` })

  await goMenu(page, '캘린더', p)
  // 오늘 화면에도 같은 일정이 있으므로 캘린더가 뜬 것부터 확인한다
  await expect(page.getByRole('tablist', { name: '보기' })).toBeVisible()
  await expect(page.locator('[aria-label="오늘 일정"]')).toHaveCount(0)
  await expect(page.getByText(ev).first()).toBeVisible()
  await page.screenshot({ path: `screenshots/flows-${p}-3-calendar.png` })

  // 서버에 올라갔는지(승인 결과가 동기화됨)
  await waitServer(`tasks?title=eq.${encodeURIComponent(task)}&select=id`, A.access_token)
  await waitServer(`events?title=eq.${encodeURIComponent(ev)}&select=id`, A.access_token)

  // ② 새로고침 뒤에도 남음
  await page.goto('./#/today')
  await page.reload()
  await expect(page.locator('[aria-label="오늘 할 일"]').getByText(task)).toBeVisible()

  // ② 다른 기기(새 브라우저 문맥, 빈 저장소)에서 같은 계정으로 열면 받아 온다
  const other = await openDevice(browser, info, await signIn('A'))
  await other.page.goto('./#/today')
  await expect(other.page.locator('[aria-label="오늘 할 일"]').getByText(task)).toBeVisible({ timeout: 15_000 })
  await expect(other.page.locator('[aria-label="오늘 일정"]').getByText(ev)).toBeVisible()
  // 승인한 제안 카드는 다른 기기에서도 다시 뜨지 않는다
  await expect(other.page.getByRole('article', { name: `제안: ${memo}` })).toHaveCount(0)
  await other.ctx.close()
  await ctx.close()
})

test('③ 오프라인에서 메모 → 다시 온라인 → 동기화·분류', async ({ browser }, info) => {
  const p = info.project.name
  const t = tag(p)
  const A = await signIn('A')
  const { ctx, page } = await openDevice(browser, info, A)
  await page.goto('./#/today')
  await expect(page.getByRole('heading', { name: '오늘', level: 1 })).toBeVisible()

  await ctx.setOffline(true)
  const memo = `우산 챙기기 ${t}`
  await throwMemo(page, memo, p)
  await expect(page.getByRole('article', { name: `분류 대기: ${memo}` })).toBeVisible()
  // 쓰기 1초 뒤 동기화 시도 — 오프라인이라 못 올라가고, 카드는 연결을 기다린다고 알린다
  await expect(page.getByRole('article', { name: `분류 대기: ${memo}` })).toContainText('오프라인', { timeout: 5_000 })
  expect((await rest(`memos?text=eq.${encodeURIComponent(memo)}&select=id`, A.access_token)).rows).toHaveLength(0)
  await page.screenshot({ path: `screenshots/flows-${p}-4-offline.png` })

  await ctx.setOffline(false)
  await waitServer(`memos?text=eq.${encodeURIComponent(memo)}&select=id`, A.access_token)
  await expect(page.getByRole('article', { name: `제안: ${memo}` })).toBeVisible({ timeout: 15_000 })
  await ctx.close()
})

test('④ 로그아웃 창과 계정 B에서는 A의 메모·일기가 0건', async ({ browser }, info) => {
  const p = info.project.name
  const t = tag(p)
  const A = await signIn('A')
  const a = await openDevice(browser, info, A)
  await a.page.goto('./#/today')
  const memo = `비밀 메모 ${t}`
  await throwMemo(a.page, memo, p)
  await goMenu(a.page, '기록', p)
  const diary = `A의 일기 ${t}`
  await a.page.getByRole('textbox', { name: '자유글' }).fill(diary)
  await expect(a.page.getByText('저장됨')).toBeVisible({ timeout: 5_000 })
  await waitServer(`memos?text=eq.${encodeURIComponent(memo)}&select=id`, A.access_token)
  await waitServer(`journal_entries?text=eq.${encodeURIComponent(diary)}&select=id`, A.access_token)

  // 로그아웃 상태: 화면은 로그인만, REST로 바로 물어도 0건
  const out = await openDevice(browser, info)
  await out.page.goto('./#/today')
  await expect(out.page.getByRole('button', { name: '구글로 로그인' })).toBeVisible()
  for (const table of ['memos', 'journal_entries', 'tasks', 'events', 'proposals', 'projects', 'thoughts'])
    expect((await rest(`${table}?select=id`)).rows, `로그아웃 ${table}`).toHaveLength(0)
  await out.ctx.close()

  // 계정 B: REST 0건, 화면에도 없음
  const B = await signIn('B')
  for (const table of ['memos', 'journal_entries', 'tasks', 'events', 'proposals', 'projects', 'thoughts']) {
    const r = await rest(`${table}?select=id,user_id`, B.access_token)
    expect(r.status, `B ${table}`).toBe(200)
    expect((r.rows as { user_id: string }[]).filter((x) => x.user_id !== B.user.id), `B가 본 남의 ${table}`).toHaveLength(0)
  }
  const b = await openDevice(browser, info, B)
  await b.page.goto('./#/today')
  await expect(b.page.getByRole('heading', { name: '오늘', level: 1 })).toBeVisible()
  await b.page.waitForTimeout(1500)
  await expect(b.page.getByText(memo)).toHaveCount(0)
  await goMenu(b.page, '기록', p)
  // B 자신의 이전 일기는 보일 수 있다(앞선 폭에서 쓴 것). A의 일기만 없어야 한다.
  await expect(b.page.getByRole('textbox', { name: '자유글' })).not.toHaveValue(/A의 일기/)
  await expect(b.page.getByText(diary)).toHaveCount(0)

  // B가 같은 날 일기를 써도 A의 일기와 섞이지 않고 각자 저장된다
  const diaryB = `B의 일기 ${t}`
  await b.page.getByRole('textbox', { name: '자유글' }).fill(diaryB)
  await expect(b.page.getByText('저장됨')).toBeVisible({ timeout: 5_000 })
  await waitServer(`journal_entries?text=eq.${encodeURIComponent(diaryB)}&select=id`, B.access_token)
  const mine = await rest(`journal_entries?date=eq.${kstToday()}&select=text`, A.access_token)
  expect((mine.rows as { text: string }[]).map((r) => r.text)).not.toContain(diaryB)
  await b.ctx.close()
  await a.ctx.close()
})
