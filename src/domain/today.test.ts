import { describe, it, expect } from 'vitest'
import { selectToday, selectRange } from './today'
import { task, event, project } from './fixtures'

const D = '2026-12-04'
const pc = project({ id: 'p1', name: 'PC 최적화' })
const steps = [
  task({ id: 's1', title: '디스크 정리', project_id: 'p1', step_order: 1, completed_at: '2026-12-02T01:00:00Z' }),
  task({ id: 's2', title: '시작 프로그램 정리', project_id: 'p1', step_order: 2, do_date: D }),
  task({ id: 's3', title: '안 쓰는 프로그램 삭제', project_id: 'p1', step_order: 3 }),
]

describe('selectToday', () => {
  it('할 날짜가 오늘이면 todo', () => {
    const r = selectToday(D, [task({ id: 'a', title: '제로콜라', do_date: D })], [], [])
    expect(r.todo.map((t) => t.id)).toEqual(['a'])
  })
  it('지난 할 날짜 미완료는 todo 맨 위에 overdue', () => {
    const r = selectToday(D, [task({ id: 'a', title: '오늘', do_date: D }), task({ id: 'b', title: '지난', do_date: '2026-12-02' })], [], [])
    expect(r.todo.map((t) => t.id)).toEqual(['b', 'a'])
    expect(r.todo[0].overdue).toBe(true)
  })
  it('마감이 오늘이면 todo, 1~14일 뒤면 upcoming(마감순)과 D-day', () => {
    const r = selectToday(D, [
      task({ id: 'x', title: '오늘 마감', due_date: D }),
      task({ id: 'y', title: '나중', due_date: '2026-12-10' }),
      task({ id: 'z', title: '곧', due_date: '2026-12-07' }),
      task({ id: 'w', title: '먼 미래', due_date: '2027-02-01' }),
    ], [], [])
    expect(r.todo.map((t) => t.id)).toEqual(['x'])
    expect(r.upcoming.map((t) => t.id)).toEqual(['z', 'y'])
    expect(r.upcoming[0].dday).toBe('D-3')
  })
  it('프로젝트 단계 표시 2/3 단계', () => {
    const r = selectToday(D, steps, [], [pc])
    const s2 = r.todo.find((t) => t.id === 's2')!
    expect(s2.stepLabel).toBe('2/3 단계')
    expect(s2.projectName).toBe('PC 최적화')
  })
  it('오늘 완료한 것은 doneToday, todo에서 빠짐', () => {
    const r = selectToday(D, [task({ id: 'a', title: '끝', do_date: D, completed_at: '2026-12-04T05:00:00Z' })], [], [])
    expect(r.todo).toEqual([])
    expect(r.doneToday.map((t) => t.id)).toEqual(['a'])
  })
  it('지운 것은 어디에도 없다', () => {
    const r = selectToday(D, [task({ id: 'a', title: 'x', do_date: D, deleted_at: '2026-12-04T00:00:00Z' })], [], [])
    expect(r.todo).toEqual([])
  })
  it('오늘 일정은 시각순, 종일 먼저', () => {
    const r = selectToday(D, [], [
      event({ id: 'e2', title: '면담', date: D, start_time: '15:00' }),
      event({ id: 'e1', title: '종일', date: D, all_day: true }),
      event({ id: 'e3', title: '어제', date: '2026-12-03', start_time: '09:00' }),
    ], [])
    expect(r.events.map((e) => e.id)).toEqual(['e1', 'e2'])
  })
  it('우선순위 높은 것이 먼저(같은 그룹 안)', () => {
    const r = selectToday(D, [task({ id: 'l', title: '낮음', do_date: D, priority: 1 }), task({ id: 'h', title: '높음', do_date: D, priority: 3 })], [], [])
    expect(r.todo.map((t) => t.id)).toEqual(['h', 'l'])
  })
})

describe('selectRange', () => {
  it('내일 하루 / 다음 7일은 날짜별로 묶인다', () => {
    const tasks = [task({ id: 'a', title: '내일', do_date: '2026-12-05' }), task({ id: 'b', title: '모레', due_date: '2026-12-06' }), task({ id: 'c', title: '한참 뒤', do_date: '2026-12-20' })]
    expect(selectRange('2026-12-05', 1, tasks, [], []).map((g) => [g.date, g.tasks.map((t) => t.id)])).toEqual([['2026-12-05', ['a']]])
    const week = selectRange('2026-12-05', 7, tasks, [], [])
    expect(week.map((g) => g.date)).toEqual(['2026-12-05', '2026-12-06', '2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11'])
    expect(week[1].tasks.map((t) => t.id)).toEqual(['b'])
  })
})
