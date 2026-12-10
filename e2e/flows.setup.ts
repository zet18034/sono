import { randomBytes } from 'node:crypto'
import { ACCOUNTS, admin, assertLocal } from './flows.helpers'

/**
 * 흐름 테스트용 시험 계정 2개(실제 계정 아님)를 로컬 Supabase에 새로 만든다.
 * 비밀번호는 실행할 때마다 새로 만들어 환경 변수로만 넘긴다(파일·저장소에 남기지 않음).
 */
export default async function setup() {
  assertLocal()
  for (const [key, email] of Object.entries(ACCOUNTS)) {
    await admin('/rest/v1/allowed_emails', { method: 'POST', body: { email }, prefer: 'resolution=ignore-duplicates' })
    const list = await admin(`/auth/v1/admin/users?per_page=1000`)
    for (const u of (list.users ?? []) as { id: string; email: string }[])
      if (u.email === email) await admin(`/auth/v1/admin/users/${u.id}`, { method: 'DELETE' })
    const password = randomBytes(18).toString('base64url')
    await admin('/auth/v1/admin/users', { method: 'POST', body: { email, password, email_confirm: true } })
    process.env[`SONO_PW_${key}`] = password
  }
}
