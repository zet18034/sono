import type { Task, CalEvent, Project, Memo } from './types'

const T = '2026-12-01T00:00:00.000Z'
const base = { created_at: T, updated_at: T, deleted_at: null }

export function task(p: Partial<Task> & { id: string; title: string }): Task {
  return {
    ...base, do_date: null, due_date: null, due_time: null, start_time: null, end_time: null,
    priority: 0, tags: [], project_id: null, step_order: null, completed_at: null, memo_id: null,
    needs_confirmation: false, note: null, ...p,
  }
}

export function event(p: Partial<CalEvent> & { id: string; title: string; date: string }): CalEvent {
  return { ...base, start_time: null, end_time: null, all_day: false, project_id: null, memo_id: null, needs_confirmation: false, ...p }
}

export function project(p: Partial<Project> & { id: string; name: string }): Project {
  return { ...base, color: '#4772fa', target_date: null, sort: 0, memo_id: null, ...p }
}

export function memo(p: Partial<Memo> & { id: string; text: string }): Memo {
  return { ...base, status: 'done', device: null, ...p }
}
