import { db } from './localdb'
import { TABLES, type Row, type TableName } from '../domain/types'

/** 서버 쪽 연결부. 실제는 Supabase(supabaseRemote), 테스트는 가짜. */
export interface Remote {
  upsert(table: TableName, rows: Row[]): Promise<void>
  pullSince(table: TableName, cursor: string | null): Promise<Row[]>
}

/** 줄 단위 마지막 수정 승리. 같은 시각이면 원격. 지우기도 updated_at을 바꾸므로 늦은 지우기가 이긴다. */
export function mergeRow<T extends Row>(local: T | undefined, remote: T): T {
  if (!local) return remote
  return local.updated_at > remote.updated_at ? local : remote
}

const cursorKey = (t: TableName) => `cursor:${t}`

export async function runSync(remote: Remote): Promise<{ pushed: number; pulled: number }> {
  // 1) 보내기: outbox에 쌓인 id의 현재 줄을 표별로 묶어 upsert
  const items = await db.outbox.toArray()
  const byTable = new Map<TableName, Set<string>>()
  for (const it of items) {
    const s = byTable.get(it.table) ?? new Set<string>()
    s.add(it.id)
    byTable.set(it.table, s)
  }
  let pushed = 0
  for (const [table, ids] of byTable) {
    const rows = (await db.table(table).bulkGet([...ids])).filter(Boolean) as Row[]
    if (rows.length) await remote.upsert(table, rows)
    pushed += rows.length
  }
  // 보낸 것까지만 지운다(보내는 사이 새로 쌓인 것은 남김)
  const maxSeq = items.reduce((m, it) => Math.max(m, it.seq ?? 0), 0)
  if (maxSeq) await db.outbox.where('seq').belowOrEqual(maxSeq).delete()

  // 2) 받기: 표별 cursor 이후 줄을 합치기
  let pulled = 0
  for (const table of TABLES) {
    const cursor = (await db.meta.get(cursorKey(table)))?.value ?? null
    const rows = await remote.pullSince(table, cursor)
    if (!rows.length) continue
    const t = db.table(table)
    await db.transaction('rw', t, db.meta, async () => {
      for (const row of rows) {
        const local = (await t.get(row.id)) as Row | undefined
        await t.put(mergeRow(local, row))
      }
      // 받아 오기 기준은 서버가 받은 시각(오프라인에서 고친 줄의 과거 updated_at 때문에 놓치지 않게)
      const stamp = (r: Row) => (r as Row & { server_updated_at?: string }).server_updated_at ?? r.updated_at
      const newest = rows.reduce((m, r) => (stamp(r) > m ? stamp(r) : m), cursor ?? '')
      await db.meta.put({ key: cursorKey(table), value: newest })
    })
    pulled += rows.length
  }
  return { pushed, pulled }
}
