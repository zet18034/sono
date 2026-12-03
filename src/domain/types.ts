/** DB 열 이름 그대로(snake_case). 계획 Task 2의 표와 같다. */
export interface Row {
  id: string
  user_id?: string
  created_at: string
  updated_at: string
  deleted_at: string | null
}

export type MemoStatus = 'unclassified' | 'proposed' | 'done' | 'failed'
export interface Memo extends Row {
  text: string
  status: MemoStatus
  device: string | null
}

export type ProposalKind = 'event' | 'task' | 'project' | 'thought'
export type ProposalStatus = 'pending' | 'approved' | 'dismissed'
export interface SuggestionPayload {
  kind: ProposalKind
  title: string
  date: string | null
  start_time: string | null
  end_time: string | null
  project_name: string | null
  new_project: boolean
  steps: string[]
  tags: string[]
  priority: Priority
  needs_confirmation: boolean
  confirmation_note: string | null
  date_evidence: string | null
}
export interface Proposal extends Row {
  memo_id: string
  kind: ProposalKind
  payload: SuggestionPayload
  status: ProposalStatus
}

export type Priority = 0 | 1 | 2 | 3

export interface Project extends Row {
  name: string
  color: string
  target_date: string | null
  sort: number
  memo_id: string | null
}

export interface Task extends Row {
  title: string
  /** 할 날짜 */
  do_date: string | null
  due_date: string | null
  due_time: string | null
  start_time: string | null
  end_time: string | null
  priority: Priority
  tags: string[]
  project_id: string | null
  step_order: number | null
  completed_at: string | null
  memo_id: string | null
  needs_confirmation: boolean
  note: string | null
}

export interface CalEvent extends Row {
  title: string
  date: string
  start_time: string | null
  end_time: string | null
  all_day: boolean
  project_id: string | null
  memo_id: string | null
  needs_confirmation: boolean
}

export interface Thought extends Row {
  text: string
  tags: string[]
  project_id: string | null
  memo_id: string | null
}

export interface JournalEntry extends Row {
  date: string
  text: string
}

export interface Tables {
  memos: Memo
  proposals: Proposal
  projects: Project
  tasks: Task
  events: CalEvent
  thoughts: Thought
  journal_entries: JournalEntry
}
export type TableName = keyof Tables
export const TABLES: TableName[] = ['memos', 'proposals', 'projects', 'tasks', 'events', 'thoughts', 'journal_entries']
