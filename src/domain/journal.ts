import type { Memo, Task } from './types'
import { kstDate, kstTime } from './dates'

export interface Fragment {
  id: string
  time: string
  text: string
  done?: boolean
  source: 'memo' | 'task'
}

/** 그날(한국 날짜)의 조각: 던진 메모 + 완료한 할 일, 시각순. */
export function dayFragments(date: string, memos: Memo[], tasks: Task[]): Fragment[] {
  const out: Fragment[] = []
  for (const m of memos) {
    if (m.deleted_at) continue
    const at = new Date(m.created_at)
    if (kstDate(at) === date) out.push({ id: m.id, time: kstTime(at), text: m.text, source: 'memo' })
  }
  for (const t of tasks) {
    if (t.deleted_at || !t.completed_at) continue
    const at = new Date(t.completed_at)
    if (kstDate(at) === date) out.push({ id: t.id, time: kstTime(at), text: t.title, done: true, source: 'task' })
  }
  return out.sort((a, b) => a.time.localeCompare(b.time))
}
