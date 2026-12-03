import { signal, type Signal } from '@preact/signals'
import { liveQuery } from 'dexie'
import { db } from './localdb'
import type { Tables, TableName } from '../domain/types'

const DEFAULTS: { [K in TableName]: Omit<Tables[K], 'id' | 'created_at' | 'updated_at' | 'deleted_at'> } = {
  memos: { text: '', status: 'unclassified', device: null },
  proposals: { memo_id: '', kind: 'task', status: 'pending', payload: { kind: 'task', title: '', date: null, start_time: null, end_time: null, project_name: null, new_project: false, steps: [], tags: [], priority: 0, needs_confirmation: false, confirmation_note: null, date_evidence: null } },
  projects: { name: '', color: '#4772fa', target_date: null, sort: 0, memo_id: null },
  tasks: { title: '', do_date: null, due_date: null, due_time: null, start_time: null, end_time: null, priority: 0, tags: [], project_id: null, step_order: null, completed_at: null, memo_id: null, needs_confirmation: false, note: null },
  events: { title: '', date: '', start_time: null, end_time: null, all_day: false, project_id: null, memo_id: null, needs_confirmation: false },
  thoughts: { text: '', tags: [], project_id: null, memo_id: null },
  journal_entries: { date: '', text: '' },
}

type Listener = () => void
const listeners = new Set<Listener>()
/** 로컬 쓰기 뒤에 부름(동기화 예약 등) */
export function onLocalWrite(fn: Listener) { listeners.add(fn); return () => listeners.delete(fn) }

function now() { return new Date().toISOString() }

export const repo = {
  /** 새 줄이면 기본값을 채우고, 있던 줄이면 고친 칸만 덮는다. updated_at은 항상 지금. */
  async put<K extends TableName>(table: K, patch: Partial<Tables[K]>): Promise<Tables[K]> {
    const t = db.table(table)
    const existing = patch.id ? ((await t.get(patch.id)) as Tables[K] | undefined) : undefined
    const stamp = now()
    const row = (existing
      ? { ...existing, ...patch, updated_at: stamp }
      : { ...DEFAULTS[table], id: crypto.randomUUID(), created_at: stamp, deleted_at: null, ...patch, updated_at: stamp }) as Tables[K]
    await db.transaction('rw', t, db.outbox, async () => {
      await t.put(row)
      await db.outbox.add({ table, id: row.id })
    })
    listeners.forEach((fn) => fn())
    return row
  },

  async remove(table: TableName, id: string) {
    await repo.put(table, { id, deleted_at: now() } as never)
  },

  async get<K extends TableName>(table: K, id: string): Promise<Tables[K] | undefined> {
    const row = (await db.table(table).get(id)) as Tables[K] | undefined
    return row && row.deleted_at === null ? row : undefined
  },

  async list<K extends TableName>(table: K): Promise<Tables[K][]> {
    return ((await db.table(table).toArray()) as Tables[K][]).filter((r) => r.deleted_at === null)
  },
}

const liveCache = new Map<TableName, Signal<unknown[]>>()

/** 표 전체(지운 것 제외)를 signal로. 화면은 이걸 읽고 도메인 함수로 거른다. */
export function live<K extends TableName>(table: K): Signal<Tables[K][]> {
  let s = liveCache.get(table) as Signal<Tables[K][]> | undefined
  if (!s) {
    const created = signal<Tables[K][]>([])
    liveQuery(() => db.table(table).toArray()).subscribe({
      next: (rows) => { created.value = (rows as Tables[K][]).filter((r) => r.deleted_at === null) },
      error: (e) => console.error('liveQuery', table, e),
    })
    liveCache.set(table, created as Signal<unknown[]>)
    s = created
  }
  return s
}
