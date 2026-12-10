import { describe, it, expect } from 'vitest'
import { dayFragments, journalId } from './journal'
import { task, memo } from './fixtures'

describe('dayFragments', () => {
  it('메모와 그날 완료한 할 일을 한국 시각순으로', () => {
    const f = dayFragments('2026-12-04',
      [memo({ id: 'm1', text: '제로콜라 시키기', created_at: '2026-12-04T00:12:00Z' }), memo({ id: 'm2', text: '고전강독 생각', created_at: '2026-12-04T02:40:00Z' })],
      [task({ id: 't1', title: '지도교수 면담', completed_at: '2026-12-04T06:50:00Z' })])
    expect(f.map((x) => [x.time, x.text, x.done ?? false])).toEqual([
      ['09:12', '제로콜라 시키기', false], ['11:40', '고전강독 생각', false], ['15:50', '지도교수 면담', true],
    ])
  })
  it('23:50과 00:10 메모는 한국 날짜로 갈린다(UTC 아님)', () => {
    const memos = [memo({ id: 'a', text: '늦은 밤', created_at: '2026-12-04T14:50:00Z' }), memo({ id: 'b', text: '자정 넘음', created_at: '2026-12-04T15:10:00Z' })]
    expect(dayFragments('2026-12-04', memos, []).map((x) => x.text)).toEqual(['늦은 밤'])
    expect(dayFragments('2026-12-05', memos, []).map((x) => x.text)).toEqual(['자정 넘음'])
  })
  it('지운 메모는 빠진다', () => {
    expect(dayFragments('2026-12-04', [memo({ id: 'a', text: 'x', created_at: '2026-12-04T01:00:00Z', deleted_at: '2026-12-04T02:00:00Z' })], [])).toEqual([])
  })
})

describe('journalId', () => {
  it('같은 사람·같은 날은 같은 id, 다른 사람은 다른 id', () => {
    expect(journalId('u1', '2026-12-10')).toBe(journalId('u1', '2026-12-10'))
    expect(journalId('u1', '2026-12-10')).not.toBe(journalId('u2', '2026-12-10'))
    expect(journalId('u1', '2026-12-10')).not.toBe(journalId('u1', '2026-12-11'))
  })
})
