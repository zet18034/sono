import type { Proposal, Project, Task, CalEvent, Thought, SuggestionPayload } from './types'

/** 문자열에서 정해진 UUID(v4 모양)를 만든다. 같은 제안을 두 번 승인해도 같은 줄이 되게(upsert로 한 벌). */
export function derivedId(seed: string, n: number | string): string {
  const input = `${seed}:${n}`
  // FNV-1a 32비트 네 번(서로 다른 소금)으로 128비트
  const h = [0x811c9dc5, 0x01000193, 0x9e3779b9, 0x85ebca6b].map((salt) => {
    let x = salt >>> 0
    for (let i = 0; i < input.length; i++) {
      x ^= input.charCodeAt(i)
      x = Math.imul(x, 0x01000193) >>> 0
    }
    return x.toString(16).padStart(8, '0')
  }).join('')
  const v = ((parseInt(h[16], 16) & 0x3) | 0x8).toString(16)
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-${v}${h.slice(17, 20)}-${h.slice(20, 32)}`
}

export type Edits = Partial<Pick<SuggestionPayload, 'title' | 'date' | 'start_time' | 'end_time' | 'project_name' | 'priority' | 'tags'>>

export interface ApplyPlan {
  projects: Partial<Project>[]
  tasks: Partial<Task>[]
  events: Partial<CalEvent>[]
  thoughts: Partial<Thought>[]
}

/** 제안 하나를 실제 줄들로 바꾸는 계획(순수 함수). 저장은 호출하는 쪽에서 repo.put으로. */
export function planApply(p: Proposal, projects: Project[], edits: Edits = {}): ApplyPlan {
  const s: SuggestionPayload = { ...p.payload, ...edits }
  const plan: ApplyPlan = { projects: [], tasks: [], events: [], thoughts: [] }
  const memo_id = p.memo_id
  const needs = s.needs_confirmation
  const note = s.confirmation_note

  let projectId: string | null = null
  const existing = s.project_name ? projects.find((x) => x.deleted_at === null && x.name.trim() === s.project_name!.trim()) : undefined
  if (existing) projectId = existing.id
  else if (s.project_name && s.new_project) {
    projectId = derivedId(p.id, 'project')
    plan.projects.push({ id: projectId, name: s.project_name.trim(), memo_id })
  }

  if (s.kind === 'project') {
    const id = existing && existing.name === s.title ? existing.id : derivedId(p.id, 'project')
    if (!(existing && existing.id === id)) plan.projects.push({ id, name: s.title, memo_id, target_date: s.date })
    s.steps.forEach((title, i) => {
      plan.tasks.push({ id: derivedId(p.id, i + 1), title, project_id: id, step_order: i + 1, memo_id, priority: s.priority, tags: s.tags })
    })
    return plan
  }

  if (s.kind === 'event' && s.date) {
    plan.events.push({ id: derivedId(p.id, 0), title: s.title, date: s.date, start_time: s.start_time, end_time: s.end_time, all_day: !s.start_time, project_id: projectId, memo_id, needs_confirmation: needs })
    return plan
  }

  if (s.kind === 'thought') {
    plan.thoughts.push({ id: derivedId(p.id, 0), text: s.title, tags: s.tags, project_id: projectId, memo_id })
    return plan
  }

  // task(또는 날짜 없는 event)
  plan.tasks.push({
    id: derivedId(p.id, 0), title: s.title, do_date: s.date, start_time: s.start_time, end_time: s.end_time,
    priority: s.priority, tags: s.tags, project_id: projectId, memo_id,
    needs_confirmation: needs || (s.kind === 'event' && !s.date), note,
  })
  s.steps.forEach((title, i) => {
    plan.tasks.push({ id: derivedId(p.id, i + 1), title, project_id: projectId, step_order: projectId ? i + 1 : null, memo_id })
  })
  return plan
}
