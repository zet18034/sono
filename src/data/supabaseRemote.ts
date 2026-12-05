import type { SupabaseClient } from '@supabase/supabase-js'
import type { Remote } from './sync'
import type { Row, TableName } from '../domain/types'

const PAGE = 1000

/** sync.ts의 Remote를 Supabase로. RLS가 본인 줄만 허락하므로 user_id는 보내지 않는다(서버 기본값). */
export function supabaseRemote(sb: SupabaseClient): Remote {
  return {
    async upsert(table: TableName, rows: Row[]) {
      const clean = rows.map(({ user_id: _u, ...r }) => {
        const { server_updated_at: _s, ...rest } = r as Row & { server_updated_at?: string }
        return rest
      })
      const { error } = await sb.from(table).upsert(clean, { onConflict: 'id' })
      if (error) throw error
    },
    async pullSince(table: TableName, cursor: string | null) {
      let q = sb.from(table).select('*').order('server_updated_at', { ascending: true }).limit(PAGE)
      if (cursor) q = q.gt('server_updated_at', cursor)
      const { data, error } = await q
      if (error) throw error
      return (data ?? []) as Row[]
    },
  }
}
