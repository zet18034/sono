import { test, expect, type Page } from '@playwright/test'

async function throwMemo(page: Page, text: string, project: string) {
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

async function goMenu(page: Page, name: string, project: string) {
  if (project === 'phone') await page.getByRole('tablist', { name: '주 메뉴' }).getByRole('tab', { name }).click()
  else await page.getByRole('navigation', { name: '주 메뉴' }).getByRole('link', { name, exact: true }).click()
}

test('메모를 던지면 분류 대기 카드가 뜨고, 새로고침 뒤에도 남고, 기록 조각이 된다', async ({ page }, info) => {
  await page.goto('./#/today')
  await throwMemo(page, '제로콜라 시키기', info.project.name)
  await expect(page.getByRole('article', { name: '분류 대기: 제로콜라 시키기' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('article', { name: '분류 대기: 제로콜라 시키기' })).toBeVisible()
  await goMenu(page, '기록', info.project.name)
  await expect(page.locator('.frags')).toContainText('제로콜라 시키기')
})

test('빈 메모는 보낼 수 없다', async ({ page }, info) => {
  test.skip(info.project.name === 'pc', '넓은 화면 입력줄은 Enter로 보내며 빈 값은 무시')
  await page.goto('./#/today')
  await page.getByRole('button', { name: '새 메모' }).click()
  await expect(page.getByRole('button', { name: '보내기' })).toBeDisabled()
})

test('아이콘 바로가기(?new=1)로 열면 입력창이 바로 열린다', async ({ page }, info) => {
  test.skip(info.project.name === 'pc', '넓은 화면은 입력줄이 늘 보임')
  await page.goto('./#/today?new=1')
  await expect(page.getByRole('textbox', { name: '메모 입력' })).toBeFocused()
})

test('예시 데이터: 제안 승인 → 캘린더에 보이고, 할 일 상세가 화면 폭에 맞게 열린다', async ({ page }, info) => {
  await page.goto('./#/more')
  await page.getByRole('button', { name: /예시 데이터 넣기/ }).click()
  await expect(page.getByText(/예시 \d+개를 넣었어요/)).toBeVisible()

  await goMenu(page, '오늘', info.project.name)
  await expect(page.getByRole('region', { name: '오늘 할 일' }).or(page.locator('[aria-label="오늘 할 일"]'))).toContainText('시작 프로그램 정리')
  await expect(page.locator('[aria-label="오늘 할 일"]')).toContainText('2/3 단계')

  const card = page.getByRole('article', { name: '제안: 다음 주 화요일 2시 조모임' })
  await card.getByRole('button', { name: '승인' }).click()
  await expect(card).toBeHidden()

  await page.getByText('시작 프로그램 정리').first().click()
  const detail = page.getByRole('complementary', { name: '상세' })
  await expect(detail.getByRole('textbox', { name: '제목' })).toHaveValue('시작 프로그램 정리')
  await expect(detail).toContainText('프로젝트 진행 · 1/3')

  if (info.project.name !== 'pc') await detail.getByRole('button', { name: '닫기' }).click()
  await goMenu(page, '캘린더', info.project.name)
  await page.getByRole('tablist', { name: '보기' }).getByRole('tab', { name: '목록' }).click()
  // 조모임은 다음 주라 이번 달 목록 또는 다음 달에 있다
  const agenda = page.locator('.agenda')
  if (!(await agenda.textContent())?.includes('조모임')) await page.getByRole('button', { name: '다음' }).click()
  await expect(page.locator('.agenda')).toContainText('조모임')
})

test('할 일 체크 → 오늘 끝낸 일로 이동', async ({ page }, info) => {
  await page.goto('./#/more')
  await page.getByRole('button', { name: /예시 데이터 넣기/ }).click()
  await goMenu(page, '오늘', info.project.name)
  await page.getByRole('checkbox', { name: '제로콜라 주문 완료' }).click()
  await expect(page.locator('[aria-label="오늘 끝낸 일"]')).toContainText('제로콜라 주문')
})

test('폰·태블릿에서 상세를 연 채 다른 화면으로 가면 상세가 닫힌다', async ({ page }, info) => {
  test.skip(info.project.name === 'pc', '넓은 화면은 오른쪽 칸이 늘 있음')
  await page.goto('./#/more')
  await page.getByRole('button', { name: /예시 데이터 넣기/ }).click()
  await goMenu(page, '오늘', info.project.name)
  await page.getByText('시작 프로그램 정리').first().click()
  await expect(page.getByRole('complementary', { name: '상세' })).toBeVisible()
  await page.goto('./#/calendar')
  await expect(page.getByRole('complementary', { name: '상세' })).toBeHidden()
})

test('상세에서 새 프로젝트를 만들어 할 일을 옮기고, 같은 이름은 다시 만들지 않는다', async ({ page }, info) => {
  await page.goto('./#/more')
  await page.getByRole('button', { name: /예시 데이터 넣기/ }).click()
  await goMenu(page, '오늘', info.project.name)
  await page.getByText('제로콜라 주문').first().click()
  const detail = page.getByRole('complementary', { name: '상세' })
  const picker = detail.getByRole('combobox', { name: '프로젝트' })
  await picker.selectOption({ label: '+ 새 프로젝트…' })
  const nameBox = detail.getByRole('textbox', { name: '새 프로젝트 이름' })
  await expect(nameBox).toBeFocused()
  await nameBox.fill('  옷방 정리 ')
  await detail.getByRole('button', { name: '만들기' }).click()
  await expect(nameBox).toBeHidden()
  await expect(picker.locator('option:checked')).toHaveText('옷방 정리')
  await expect(detail.getByRole('link', { name: '옷방 정리' })).toBeVisible()

  // 같은 이름으로 또 만들면 새로 생기지 않고 있던 것을 고른다
  await picker.selectOption({ label: '+ 새 프로젝트…' })
  await nameBox.fill('옷방 정리')
  await nameBox.press('Enter')
  await expect(picker.locator('option', { hasText: '옷방 정리' })).toHaveCount(1)

  // 취소하면 원래 프로젝트가 그대로
  await picker.selectOption({ label: '+ 새 프로젝트…' })
  await detail.getByRole('button', { name: '취소' }).click()
  await expect(picker.locator('option:checked')).toHaveText('옷방 정리')
})
