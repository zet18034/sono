import type { Task, Project } from './types'
import { formatKoLong, kstDate } from './dates'

export type GroupBy = 'none' | 'date' | 'project' | 'priority' | 'tag'
export type SortBy = 'due' | 'priority' | 'created'
export interface TaskGroup { key: string; label: string; items: Task[] }

const PRIORITY_LABEL = ['없음', '낮음', '보통', '높음']

function sorter(sort: SortBy) {
  return (a: Task, b: Task) => {
    if (sort === 'priority') return b.priority - a.priority || a.title.localeCompare(b.title)
    if (sort === 'created') return a.created_at.localeCompare(b.created_at)
    const da = a.due_date ?? a.do_date, db = b.due_date ?? b.do_date
    if (da === db) return b.priority - a.priority
    if (da === null) return 1
    if (db === null) return -1
    return da.localeCompare(db)
  }
}

export function groupTasks(tasks: Task[], by: GroupBy, sort: SortBy, hideDone: boolean, projects: Project[], today: string = kstDate()): TaskGroup[] {
  const list = tasks.filter((t) => t.deleted_at === null && (!hideDone || t.completed_at === null)).sort(sorter(sort))
  const groups = new Map<string, TaskGroup>()
  const add = (key: string, label: string, t: Task) => {
    const g = groups.get(key) ?? { key, label, items: [] }
    g.items.push(t)
    groups.set(key, g)
  }

  if (by === 'none') return list.length ? [{ key: 'all', label: '전체', items: list }] : []

  for (const t of list) {
    if (by === 'project') {
      const p = projects.find((x) => x.id === t.project_id)
      p ? add(`p:${p.id}`, p.name, t) : add('p:none', '프로젝트 없음', t)
    } else if (by === 'priority') {
      add(`pr:${t.priority}`, PRIORITY_LABEL[t.priority], t)
    } else if (by === 'tag') {
      if (t.tags.length === 0) add('tag:none', '태그 없음', t)
      for (const tag of t.tags) add(`tag:${tag}`, `#${tag}`, t)
    } else {
      const d = t.do_date ?? t.due_date
      if (!d) add('d:none', '날짜 없음', t)
      else if (d < today) add('d:past', '지난 일', t)
      else if (d === today) add(`d:${d}`, '오늘', t)
      else add(`d:${d}`, formatKoLong(d), t)
    }
  }

  /** [순위, 같은 순위 안 정렬 문자열] — 빈 그룹('없음')은 항상 맨 뒤 */
  const order = (g: TaskGroup): [number, string] => {
    if (by === 'project') {
      if (g.key === 'p:none') return [2, '']
      const p = projects.find((x) => `p:${x.id}` === g.key)!
      return [1, String(p.sort).padStart(6, '0') + p.name]
    }
    if (by === 'priority') return [3 - Number(g.key.slice(3)), '']
    if (by === 'tag') return g.key === 'tag:none' ? [2, ''] : [1, g.label]
    if (g.key === 'd:past') return [0, '']
    if (g.key === 'd:none') return [2, '']
    return [1, g.key]
  }
  return [...groups.values()].sort((a, b) => {
    const [ra, sa] = order(a), [rb, sb] = order(b)
    return ra - rb || (sa < sb ? -1 : sa > sb ? 1 : 0)
  })
}
