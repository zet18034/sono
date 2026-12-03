import { test, expect } from '@playwright/test'

const MAIN = ['오늘', '캘린더', '제안', '기록', '더보기']

test('화면 폭에 맞는 탐색과 메모 입력', async ({ page }, info) => {
  await page.goto('./#/today')
  await expect(page.getByRole('heading', { name: '오늘', level: 1 })).toBeVisible()

  if (info.project.name === 'phone') {
    const tabs = page.getByRole('tablist', { name: '주 메뉴' }).getByRole('tab')
    await expect(tabs).toHaveText(MAIN)
    await expect(page.getByRole('button', { name: '새 메모' })).toBeVisible()
  } else if (info.project.name === 'tablet') {
    const rail = page.getByRole('navigation', { name: '주 메뉴' })
    for (const name of MAIN) await expect(rail.getByRole('link', { name })).toBeVisible()
    await expect(page.getByRole('button', { name: '새 메모' })).toBeVisible()
  } else {
    const side = page.getByRole('navigation', { name: '주 메뉴' })
    for (const name of ['오늘', '내일', '다음 7일', '캘린더', '제안', '기록', '모든 할 일'])
      await expect(side.getByRole('link', { name, exact: true })).toBeVisible()
    await expect(page.getByRole('textbox', { name: '메모 입력' })).toBeVisible()
  }
})

test('메뉴로 캘린더에 가면 주소와 제목이 바뀐다', async ({ page }, info) => {
  await page.goto('./#/today')
  if (info.project.name === 'phone') {
    await page.getByRole('tablist', { name: '주 메뉴' }).getByRole('tab', { name: '캘린더' }).click()
  } else {
    await page.getByRole('navigation', { name: '주 메뉴' }).getByRole('link', { name: '캘린더', exact: true }).click()
  }
  await expect(page).toHaveURL(/#\/calendar/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/\d{4}년 \d{1,2}월/)
})
