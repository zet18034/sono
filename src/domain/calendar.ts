import type { Task, CalEvent } from './types'
import { addDays, weekdayIndex } from './dates'

export interface CalItem {
  id: string
  kind: 'event' | 'task'
  title: string
  date: string
  start: string | null
  end: string | null
  allDay: boolean
  done: boolean
  color: string
}

export interface Placed extends CalItem {
  /** 0시부터 분 */
  top: number
  height: number
  col: number
  cols: number
}

const pad = (n: number) => String(n).padStart(2, '0')

export function weekStart(date: string): string {
  return addDays(date, -weekdayIndex(date))
}

/** 일요일 시작, 그 달을 덮는 5~6주. */
export function monthMatrix(year: number, month: number): string[][] {
  const first = `${year}-${pad(month)}-01`
  const start = weekStart(first)
  const nextMonth = month === 12 ? `${year + 1}-01-01` : `${year}-${pad(month + 1)}-01`
  const weeks: string[][] = []
  let d = start
  while (d < nextMonth) {
    weeks.push(Array.from({ length: 7 }, (_, i) => addDays(d, i)))
    d = addDays(d, 7)
  }
  return weeks
}

export const EVENT_COLOR = '#2bb673'
export const TASK_COLOR = '#4772fa'

/** from~to(포함) 날짜별 칸 내용. 할 일은 할 날짜(없으면 마감) 기준. */
export function itemsByDate(from: string, to: string, tasks: Task[], events: CalEvent[]): Map<string, CalItem[]> {
  const map = new Map<string, CalItem[]>()
  const put = (it: CalItem) => {
    if (it.date < from || it.date > to) return
    const arr = map.get(it.date) ?? []
    arr.push(it)
    map.set(it.date, arr)
  }
  for (const e of events) {
    if (e.deleted_at) continue
    put({ id: e.id, kind: 'event', title: e.title, date: e.date, start: e.all_day ? null : e.start_time, end: e.all_day ? null : e.end_time, allDay: e.all_day || !e.start_time, done: false, color: EVENT_COLOR })
  }
  for (const t of tasks) {
    if (t.deleted_at) continue
    const date = t.do_date ?? t.due_date
    if (!date) continue
    put({ id: t.id, kind: 'task', title: t.title, date, start: t.start_time, end: t.end_time, allDay: !t.start_time, done: t.completed_at !== null, color: TASK_COLOR })
  }
  for (const arr of map.values()) arr.sort((a, b) => Number(b.allDay) - Number(a.allDay) || (a.start ?? '').localeCompare(b.start ?? ''))
  return map
}

const toMin = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5))

/** 하루치 시간 블록 배치: 겹치는 무리마다 열을 나눈다. */
export function layoutTimeGrid(items: CalItem[]): Placed[] {
  const timed = items.filter((i) => !i.allDay && i.start).map((i) => {
    const top = toMin(i.start!)
    const end = i.end ? Math.max(toMin(i.end), top + 15) : top + 60
    return { ...i, top, height: end - top, col: 0, cols: 1 }
  }).sort((a, b) => a.top - b.top || b.height - a.height)

  const out: Placed[] = []
  let cluster: Placed[] = []
  let clusterEnd = -1
  const flush = () => {
    const colEnds: number[] = []
    for (const p of cluster) {
      let c = colEnds.findIndex((e) => e <= p.top)
      if (c === -1) { c = colEnds.length; colEnds.push(0) }
      colEnds[c] = p.top + p.height
      p.col = c
    }
    for (const p of cluster) p.cols = colEnds.length
    out.push(...cluster)
    cluster = []
  }
  for (const p of timed) {
    if (cluster.length && p.top >= clusterEnd) flush()
    cluster.push(p)
    clusterEnd = Math.max(clusterEnd, p.top + p.height)
  }
  if (cluster.length) flush()
  return out
}
