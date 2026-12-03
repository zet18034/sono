import 'fake-indexeddb/auto'
import { describe, it, expect, beforeEach } from 'vitest'
import { mergeRow, runSync, type Remote } from './sync'
import { db, resetDb } from './localdb'
import { repo } from './repo'
import type { Row, TableName } from '../domain/types'

const r = (id: string, updated_at: string, extra: Partial<Row> & Record<string, unknown> = {}) =>
  ({ id, created_at: '2026-12-01T00:00:00Z', updated_at, deleted_at: null, ...extra }) as Row

describe('mergeRow', () => {
  it('늦은 updated_at을 고른다', () => {
    expect(mergeRow(r('a', '2026-12-04T01:00:00Z'), r('a', '2026-12-04T02:00:00Z'))!.updated_at).toBe('2026-12-04T02:00:00Z')
    expect(mergeRow(r('a', '2026-12-04T03:00:00Z'), r('a', '2026-12-04T02:00:00Z'))!.updated_at).toBe('2026-12-04T03:00:00Z')
  })
  it('늦은 deleted_at이 이른 수정보다 우선', () => {
    const editedEarlier = r('a', '2026-12-04T01:00:00Z', { title: '고침' })
    const deletedLater = r('a', '2026-12-04T05:00:00Z', { deleted_at: '2026-12-04T05:00:00Z' })
    expect(mergeRow(editedEarlier, deletedLater)!.deleted_at).toBe('2026-12-04T05:00:00Z')
    expect(mergeRow(deletedLater, editedEarlier)!.deleted_at).toBe('2026-12-04T05:00:00Z')
  })
  it('같은 시각이면 원격', () => {
    const local = r('a', '2026-12-04T01:00:00Z', { title: '로컬' })
    const remote = r('a', '2026-12-04T01:00:00Z', { title: '원격' })
    expect((mergeRow(local, remote) as unknown as { title: string }).title).toBe('원격')
  })
  it('로컬에 없으면 원격', () => {
    expect(mergeRow(undefined, r('a', 't'))!.id).toBe('a')
  })
})

function fakeRemote(): Remote & { store: Map<string, Row[]>; fail: boolean } {
  const store = new Map<string, Row[]>()
  return {
    store, fail: false,
    async upsert(table: TableName, rows: Row[]) {
      if (this.fail) throw new Error('offline')
      const cur = store.get(table) ?? []
      for (const row of rows) {
        const i = cur.findIndex((x) => x.id === row.id)
        if (i >= 0) cur[i] = mergeRow(cur[i], row)!; else cur.push(row)
      }
      store.set(table, cur)
    },
    async pullSince(table: TableName, cursor: string | null) {
      if (this.fail) throw new Error('offline')
      return (store.get(table) ?? []).filter((x) => !cursor || x.updated_at > cursor)
    },
  }
}

describe('repo + runSync', () => {
  beforeEach(async () => { await resetDb() })

  it('put은 기본값을 채우고 outbox에 넣는다', async () => {
    const t = await repo.put('tasks', { title: '제로콜라 주문' })
    expect(t.id).toMatch(/[0-9a-f-]{36}/)
    expect(t.priority).toBe(0)
    expect(t.deleted_at).toBeNull()
    expect(await db.outbox.count()).toBe(1)
  })

  it('보내기에 성공하면 outbox가 비고, 실패하면 남는다', async () => {
    const remote = fakeRemote()
    await repo.put('memos', { text: '토요일 7시 저녁' })
    remote.fail = true
    await expect(runSync(remote)).rejects.toThrow()
    expect(await db.outbox.count()).toBe(1)
    remote.fail = false
    const res = await runSync(remote)
    expect(res.pushed).toBe(1)
    expect(await db.outbox.count()).toBe(0)
    expect(remote.store.get('memos')!.length).toBe(1)
  })

  it('다른 기기가 올린 줄을 받아 온다', async () => {
    const remote = fakeRemote()
    remote.store.set('tasks', [r('other', '2026-12-04T09:00:00Z', { title: '다른 기기에서', priority: 0, tags: [] })])
    const res = await runSync(remote)
    expect(res.pulled).toBe(1)
    expect((await db.table('tasks').get('other')).title).toBe('다른 기기에서')
  })

  it('remove는 deleted_at을 남기고 목록에서 빠진다', async () => {
    const t = await repo.put('tasks', { title: '지울 것' })
    await repo.remove('tasks', t.id)
    const row = await db.table('tasks').get(t.id)
    expect(row.deleted_at).not.toBeNull()
    expect((await repo.list('tasks')).map((x) => x.id)).not.toContain(t.id)
  })
})
