import { describe, it, expect } from 'vitest'
import { monthMatrix, itemsByDate, layoutTimeGrid, weekStart } from './calendar'
import { task, event } from './fixtures'

describe('monthMatrix', () => {
  it('2026년 12월은 11/29(일)부터, 12/1은 첫 주 셋째 칸(화)', () => {
    const m = monthMatrix(2026, 12)
    expect(m[0][0]).toBe('2026-11-29')
    expect(m[0][2]).toBe('2026-12-01')
    expect(m.length).toBe(5)
    expect(m.at(-1)!.at(-1)).toBe('2027-01-02')
  })
  it('6주가 필요한 달', () => {
    expect(monthMatrix(2026, 8).length).toBe(6) // 8/1이 토요일
  })
})

describe('weekStart', () => {
  it('일요일 시작 주의 첫날', () => {
    expect(weekStart('2026-12-04')).toBe('2026-11-29')
    expect(weekStart('2026-11-29')).toBe('2026-11-29')
  })
})

describe('itemsByDate', () => {
  it('시각 없는 할 일은 allDay, 일정과 할 일을 날짜별로', () => {
    const map = itemsByDate('2026-12-01', '2026-12-07',
      [task({ id: 't1', title: '제로콜라', do_date: '2026-12-04' }), task({ id: 't2', title: '복습', do_date: '2026-12-04', start_time: '10:00', end_time: '12:00' })],
      [event({ id: 'e1', title: '면담', date: '2026-12-04', start_time: '15:00', end_time: '16:00' }), event({ id: 'e2', title: '범위 밖', date: '2026-12-20' })])
    const d4 = map.get('2026-12-04')!
    expect(d4.filter((i) => i.allDay).map((i) => i.id)).toEqual(['t1'])
    expect(d4.filter((i) => !i.allDay).map((i) => i.id).sort()).toEqual(['e1', 't2'])
    expect(map.has('2026-12-20')).toBe(false)
  })
  it('완료한 할 일은 done 표시, 지운 것은 빠짐', () => {
    const map = itemsByDate('2026-12-04', '2026-12-04',
      [task({ id: 'a', title: '끝', do_date: '2026-12-04', completed_at: '2026-12-04T01:00:00Z' }), task({ id: 'b', title: 'x', do_date: '2026-12-04', deleted_at: '2026-12-04T01:00:00Z' })], [])
    expect(map.get('2026-12-04')!.map((i) => [i.id, i.done])).toEqual([['a', true]])
  })
})

describe('layoutTimeGrid', () => {
  it('겹치면 두 열로 나눈다', () => {
    const placed = layoutTimeGrid([
      { id: 'a', kind: 'event', title: 'A', date: 'd', start: '10:00', end: '11:00', allDay: false, done: false, color: '' },
      { id: 'b', kind: 'task', title: 'B', date: 'd', start: '10:30', end: '12:00', allDay: false, done: false, color: '' },
      { id: 'c', kind: 'event', title: 'C', date: 'd', start: '13:00', end: '14:00', allDay: false, done: false, color: '' },
    ])
    const a = placed.find((p) => p.id === 'a')!, b = placed.find((p) => p.id === 'b')!, c = placed.find((p) => p.id === 'c')!
    expect([a.col, a.cols, b.col, b.cols]).toEqual([0, 2, 1, 2])
    expect([c.col, c.cols]).toEqual([0, 1])
    expect(a.top).toBe(10 * 60)
    expect(b.height).toBe(90)
  })
  it('끝 시각이 없으면 1시간', () => {
    const [p] = layoutTimeGrid([{ id: 'a', kind: 'event', title: 'A', date: 'd', start: '15:00', end: null, allDay: false, done: false, color: '' }])
    expect(p.height).toBe(60)
  })
})
