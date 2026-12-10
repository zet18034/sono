import 'fake-indexeddb/auto'
import { describe, it, expect, beforeEach } from 'vitest'
import { resetDb, db } from './localdb'
import { repo } from './repo'
import { addMemo, approveProposal, classifyMemo, dismissProposal, setClassifier } from './actions'
import type { SuggestionPayload } from '../domain/types'

const sug = (p: Partial<SuggestionPayload>): SuggestionPayload => ({ kind: 'task', title: 't', date: null, start_time: null, end_time: null, project_name: null, new_project: false, steps: [], tags: [], priority: 0, needs_confirmation: false, confirmation_note: null, date_evidence: null, ...p })

describe('actions', () => {
  beforeEach(async () => { await resetDb(); setClassifier(null) })

  it('빈 메모는 저장하지 않는다', async () => {
    expect(await addMemo('   ')).toBeNull()
    expect(await db.memos.count()).toBe(0)
  })

  it('분류기가 없으면 메모는 분류 대기로 남는다', async () => {
    const m = await addMemo('제로콜라 시키기')
    expect(m!.status).toBe('unclassified')
  })

  it('classifyMemo는 같은 memo_id에 두 번째 호출 시 새 제안을 만들지 않는다', async () => {
    let calls = 0
    setClassifier({ classify: async () => { calls++; return [sug({ kind: 'event', title: '저녁', date: '2026-12-05', start_time: '19:00' })] } })
    const m = await repo.put('memos', { text: '토요일 7시 저녁', status: 'unclassified' })
    await classifyMemo(m.id)
    await classifyMemo(m.id)
    expect(calls).toBe(1)
    expect(await db.proposals.count()).toBe(1)
    expect((await repo.get('memos', m.id))!.status).toBe('proposed')
  })

  it('분류 실패면 메모 failed', async () => {
    setClassifier({ classify: async () => { throw new Error('502') } })
    const m = await repo.put('memos', { text: 'x', status: 'unclassified' })
    await classifyMemo(m.id)
    expect((await repo.get('memos', m.id))!.status).toBe('failed')
  })

  it('오프라인이면 분류를 부르지 않고 분류 대기로 둔다(다시 온라인이 되면 재시도)', async () => {
    let calls = 0
    setClassifier({ classify: async () => { calls++; return [sug({})] } })
    const m = await repo.put('memos', { text: '우산 챙기기', status: 'unclassified' })
    const online = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
    Object.defineProperty(globalThis, 'navigator', { value: { onLine: false }, configurable: true })
    try { await classifyMemo(m.id) } finally { if (online) Object.defineProperty(globalThis, 'navigator', online) }
    expect(calls).toBe(0)
    expect((await repo.get('memos', m.id))!.status).toBe('unclassified')
    await classifyMemo(m.id)
    expect(calls).toBe(1)
  })

  it('승인을 두 번 눌러도 항목은 한 벌, 모두 처리되면 메모 done', async () => {
    const m = await repo.put('memos', { text: '토요일 7시 저녁', status: 'proposed' })
    const p = await repo.put('proposals', { memo_id: m.id, kind: 'event', status: 'pending', payload: sug({ kind: 'event', title: '저녁', date: '2026-12-05', start_time: '19:00' }) })
    await Promise.all([approveProposal(p), approveProposal(p)])
    expect((await repo.list('events')).length).toBe(1)
    expect((await repo.get('memos', m.id))!.status).toBe('done')
  })

  it('무시하면 아무것도 만들지 않는다', async () => {
    const m = await repo.put('memos', { text: 'x', status: 'proposed' })
    const p = await repo.put('proposals', { memo_id: m.id, kind: 'task', status: 'pending', payload: sug({ title: 'x' }) })
    await dismissProposal(p)
    await approveProposal(p)
    expect((await repo.list('tasks')).length).toBe(0)
  })
})
