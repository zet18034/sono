import { test } from '@playwright/test'

// 눈으로 확인하는 캡처(검사 아님): screenshots/<폭>-<화면>.png
const SCREENS: [string, string, string?][] = [
  ['today', './#/today'],
  ['month', './#/calendar', 'month'],
  ['week', './#/calendar', 'week'],
  ['three', './#/calendar', 'three'],
  ['all', './#/all'],
  ['journal', './#/journal'],
  ['proposals', './#/proposals'],
]

test('화면 캡처', async ({ page }, info) => {
  await page.goto('./#/more')
  await page.getByRole('button', { name: /예시 데이터 넣기/ }).click()
  await page.waitForTimeout(300)
  for (const [name, url, view] of SCREENS) {
    await page.goto(url)
    if (view) await page.getByRole('tablist', { name: '보기' }).getByRole('tab', { name: { month: '월', week: '주', three: '3일' }[view]! }).click()
    await page.waitForTimeout(200)
    await page.screenshot({ path: `screenshots/${info.project.name}-${name}.png` })
    if (name === 'today') {
      await page.getByText('시작 프로그램 정리').first().click()
      await page.waitForTimeout(200)
      await page.screenshot({ path: `screenshots/${info.project.name}-detail.png` })
    }

  }
})
