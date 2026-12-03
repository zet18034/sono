import { repo } from './repo'
import { TABLES } from '../domain/types'

/** 지운 것을 뺀 7개 표 전체를 JSON 파일로 */
export async function exportAll(): Promise<Blob> {
  const out: Record<string, unknown[]> = {}
  for (const t of TABLES) out[t] = await repo.list(t)
  return new Blob([JSON.stringify({ app: 'sono', exported_at: new Date().toISOString(), ...out }, null, 2)], { type: 'application/json' })
}
