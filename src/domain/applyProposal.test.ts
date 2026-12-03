import { describe, it, expect } from 'vitest'
import { planApply, derivedId } from './applyProposal'
import { project } from './fixtures'
import type { Proposal, SuggestionPayload } from './types'

const T = '2026-12-04T00:00:00Z'
function prop(id: string, p: Partial<SuggestionPayload>): Proposal {
  const payload: SuggestionPayload = { kind: 'task', title: '제목', date: null, start_time: null, end_time: null, project_name: null, new_project: false, steps: [], tags: [], priority: 0, needs_confirmation: false, confirmation_note: null, date_evidence: null, ...p }
  return { id, memo_id: 'm1', kind: payload.kind, payload, status: 'pending', created_at: T, updated_at: T, deleted_at: null }
}

describe('derivedId', () => {
  it('같은 입력이면 같은 UUID 모양', () => {
    expect(derivedId('p1', 0)).toBe(derivedId('p1', 0))
    expect(derivedId('p1', 0)).not.toBe(derivedId('p1', 1))
    expect(derivedId('p1', 0)).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
  })
})

describe('planApply', () => {
  it('일정 제안 → events 한 줄, 메모 연결', () => {
    const r = planApply(prop('p1', { kind: 'event', title: '친구 저녁', date: '2026-12-05', start_time: '19:00' }), [])
    expect(r.events).toHaveLength(1)
    expect(r.events[0]).toMatchObject({ title: '친구 저녁', date: '2026-12-05', start_time: '19:00', all_day: false, memo_id: 'm1' })
  })
  it('날짜 없는 일정은 확인 필요 할 일로 바뀐다', () => {
    const r = planApply(prop('p1', { kind: 'event', title: '한국사 시험', needs_confirmation: true, confirmation_note: '날짜 확인 필요' }), [])
    expect(r.events).toHaveLength(0)
    expect(r.tasks[0]).toMatchObject({ title: '한국사 시험', needs_confirmation: true, note: '날짜 확인 필요' })
  })
  it('프로젝트 + 단계 3개 → 프로젝트 1, 할 일 3(step_order 1..3)', () => {
    const r = planApply(prop('p1', { kind: 'project', title: 'PC 최적화', steps: ['디스크 정리', '시작 프로그램 정리', '삭제'] }), [])
    expect(r.projects).toHaveLength(1)
    expect(r.tasks.map((t) => [t.title, t.step_order, t.project_id])).toEqual([
      ['디스크 정리', 1, r.projects[0].id], ['시작 프로그램 정리', 2, r.projects[0].id], ['삭제', 3, r.projects[0].id],
    ])
  })
  it('같은 이름의 기존 프로젝트가 있으면 새로 만들지 않고 연결', () => {
    const existing = project({ id: 'old', name: '기말 대비' })
    const r = planApply(prop('p1', { kind: 'task', title: '비평이론 복습', project_name: '기말 대비' }), [existing])
    expect(r.projects).toHaveLength(0)
    expect(r.tasks[0].project_id).toBe('old')
  })
  it('new_project면 프로젝트를 만들고 연결', () => {
    const r = planApply(prop('p1', { kind: 'task', title: '접수', project_name: '한국사 심화', new_project: true }), [])
    expect(r.projects[0].name).toBe('한국사 심화')
    expect(r.tasks[0].project_id).toBe(r.projects[0].id)
  })
  it('두 번 계산해도 같은 id(두 번 승인해도 한 벌)', () => {
    const p = prop('p9', { kind: 'project', title: 'X', steps: ['a', 'b'] })
    expect(planApply(p, []).tasks.map((t) => t.id)).toEqual(planApply(p, []).tasks.map((t) => t.id))
  })
  it('고치기 값이 제안을 덮는다', () => {
    const r = planApply(prop('p1', { kind: 'event', title: '저녁', date: '2026-12-05', start_time: '19:00' }), [], { title: '친구 저녁', start_time: '18:30' })
    expect(r.events[0]).toMatchObject({ title: '친구 저녁', start_time: '18:30' })
  })
  it('생각 → thoughts', () => {
    const r = planApply(prop('p1', { kind: 'thought', title: '고전강독 비교', tags: ['고전강독'] }), [])
    expect(r.thoughts[0]).toMatchObject({ text: '고전강독 비교', tags: ['고전강독'] })
  })
})
