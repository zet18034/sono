import { describe, it, expect } from 'vitest'
import { groupTasks } from './grouping'
import { task, project } from './fixtures'

const projects = [project({ id: 'p1', name: '기말 대비', sort: 0 }), project({ id: 'p2', name: 'PC 최적화', sort: 1 })]
const tasks = [
  task({ id: 'a', title: '복습', project_id: 'p1', due_date: '2026-12-07', priority: 3, tags: ['공부'] }),
  task({ id: 'b', title: '콜라', tags: ['장보기', '급함'], created_at: '2026-12-03T00:00:00Z' }),
  task({ id: 'c', title: '정리', project_id: 'p2', due_date: '2026-12-05', priority: 1 }),
  task({ id: 'd', title: '끝난 것', project_id: 'p1', completed_at: '2026-12-02T00:00:00Z' }),
]

describe('groupTasks', () => {
  it('프로젝트로 묶으면 프로젝트 순서, 없는 것은 마지막', () => {
    const g = groupTasks(tasks, 'project', 'due', true, projects)
    expect(g.map((x) => x.label)).toEqual(['기말 대비', 'PC 최적화', '프로젝트 없음'])
    expect(g[0].items.map((t) => t.id)).toEqual(['a'])
  })
  it('태그 두 개인 할 일은 두 그룹 모두에', () => {
    const g = groupTasks(tasks, 'tag', 'created', true, projects)
    expect(g.find((x) => x.label === '#장보기')!.items.map((t) => t.id)).toEqual(['b'])
    expect(g.find((x) => x.label === '#급함')!.items.map((t) => t.id)).toEqual(['b'])
    expect(g.at(-1)!.label).toBe('태그 없음')
  })
  it('마감순 정렬에서 마감 없는 것은 뒤', () => {
    const g = groupTasks(tasks, 'none', 'due', true, projects)
    expect(g[0].items.map((t) => t.id)).toEqual(['c', 'a', 'b'])
  })
  it('우선순위 묶기는 높음부터', () => {
    const g = groupTasks(tasks, 'priority', 'due', true, projects)
    expect(g.map((x) => x.label)).toEqual(['높음', '낮음', '없음'])
  })
  it('완료 숨기기를 끄면 완료도 보인다', () => {
    const g = groupTasks(tasks, 'none', 'due', false, projects)
    expect(g[0].items.map((t) => t.id)).toContain('d')
  })
  it('날짜로 묶기: 지난 것·오늘·날짜·날짜 없음', () => {
    const g = groupTasks([task({ id: 'x', title: 'x', do_date: '2026-12-01' }), task({ id: 'y', title: 'y', do_date: '2026-12-04' }), task({ id: 'z', title: 'z' })], 'date', 'due', true, [], '2026-12-04')
    expect(g.map((x) => x.label)).toEqual(['지난 일', '오늘', '날짜 없음'])
  })
})
