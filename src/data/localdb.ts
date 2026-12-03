import Dexie, { type Table } from 'dexie'
import type { Tables, TableName } from '../domain/types'

export interface OutboxItem { seq?: number; table: TableName; id: string }
export interface MetaItem { key: string; value: string }

class SonoDB extends Dexie {
  memos!: Table<Tables['memos'], string>
  proposals!: Table<Tables['proposals'], string>
  projects!: Table<Tables['projects'], string>
  tasks!: Table<Tables['tasks'], string>
  events!: Table<Tables['events'], string>
  thoughts!: Table<Tables['thoughts'], string>
  journal_entries!: Table<Tables['journal_entries'], string>
  outbox!: Table<OutboxItem, number>
  meta!: Table<MetaItem, string>

  constructor() {
    super('sono')
    this.version(1).stores({
      memos: 'id, updated_at, created_at, status',
      proposals: 'id, updated_at, memo_id, status',
      projects: 'id, updated_at, sort',
      tasks: 'id, updated_at, do_date, due_date, project_id, completed_at',
      events: 'id, updated_at, date',
      thoughts: 'id, updated_at, project_id',
      journal_entries: 'id, updated_at, date',
      outbox: '++seq, [table+id]',
      meta: 'key',
    })
  }
}

export const db = new SonoDB()

/** 테스트용: 모든 표 비우기 */
export async function resetDb() {
  await db.transaction('rw', db.tables, async () => {
    for (const t of db.tables) await t.clear()
  })
}
