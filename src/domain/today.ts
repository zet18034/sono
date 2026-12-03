import type { Task, CalEvent, Project } from './types'
import { addDays, diffDays, kstDate } from './dates'

export interface TodayTask extends Task {
  projectName?: string
  projectColor?: string
  /** '2/3 단계' */
  stepLabel?: string
  /** 'D-3' */
  dday?: string
  overdue?: boolean
}

export interface TodayView {
  events: CalEvent[]
  todo: TodayTask[]
  upcoming: TodayTask[]
  doneToday: Task[]
}

const alive = <T extends { deleted_at: string | null }>(x: T) => x.deleted_at === null

export function decorate(t: Task, date: string, all: Task[], projects: Project[]): TodayTask {
  const out: TodayTask = { ...t }
  if (t.project_id) {
    const p = projects.find((x) => x.id === t.project_id)
    if (p) { out.projectName = p.name; out.projectColor = p.color }
    if (t.step_order !== null) {
      const total = all.filter((x) => alive(x) && x.project_id === t.project_id && x.step_order !== null).length
      out.stepLabel = `${t.step_order}/${total} 단계`
    }
  }
  if (t.due_date) {
    const n = diffDays(date, t.due_date)
    out.dday = n === 0 ? 'D-day' : n > 0 ? `D-${n}` : `D+${-n}`
  }
  return out
}

function byTimeThenPriority(a: Task, b: Task) {
  const ta = a.start_time ?? a.due_time ?? '99:99'
  const tb = b.start_time ?? b.due_time ?? '99:99'
  if (ta !== tb) return ta < tb ? -1 : 1
  return b.priority - a.priority
}

export function eventSort(a: CalEvent, b: CalEvent) {
  if (a.all_day !== b.all_day) return a.all_day ? -1 : 1
  return (a.start_time ?? '').localeCompare(b.start_time ?? '')
}

export function selectToday(date: string, tasks: Task[], events: CalEvent[], projects: Project[]): TodayView {
  const live = tasks.filter(alive)
  const open = live.filter((t) => t.completed_at === null)

  const overdue = open.filter((t) => t.do_date !== null && t.do_date < date)
  const today = open.filter((t) => (t.do_date === date || t.due_date === date) && !overdue.includes(t))
  const todoIds = new Set([...overdue, ...today].map((t) => t.id))

  const upcoming = open
    .filter((t) => !todoIds.has(t.id) && t.due_date !== null && t.due_date > date && t.due_date <= addDays(date, 14))
    .sort((a, b) => a.due_date!.localeCompare(b.due_date!) || b.priority - a.priority)

  const doneToday = live.filter((t) => t.completed_at !== null && kstDate(new Date(t.completed_at)) === date)

  return {
    events: events.filter((e) => alive(e) && e.date === date).sort(eventSort),
    todo: [
      ...overdue.sort(byTimeThenPriority).map((t) => ({ ...decorate(t, date, live, projects), overdue: true })),
      ...today.sort(byTimeThenPriority).map((t) => decorate(t, date, live, projects)),
    ],
    upcoming: upcoming.map((t) => decorate(t, date, live, projects)),
    doneToday,
  }
}

export interface DayGroup { date: string; events: CalEvent[]; tasks: TodayTask[] }

/** 내일·다음 7일: start부터 days일, 날짜별로 그날 할 날짜/마감인 미완료 할 일과 일정. */
export function selectRange(start: string, days: number, tasks: Task[], events: CalEvent[], projects: Project[]): DayGroup[] {
  const live = tasks.filter(alive)
  const open = live.filter((t) => t.completed_at === null)
  return Array.from({ length: days }, (_, i) => {
    const d = addDays(start, i)
    return {
      date: d,
      events: events.filter((e) => alive(e) && e.date === d).sort(eventSort),
      tasks: open.filter((t) => t.do_date === d || (t.do_date === null && t.due_date === d)).sort(byTimeThenPriority).map((t) => decorate(t, start, live, projects)),
    }
  })
}
