import { repo } from './repo'
import { db } from './localdb'
import { addDays, kstDate } from '../domain/dates'
import { weekStart } from '../domain/calendar'
import type { SuggestionPayload } from '../domain/types'

const P = (p: Partial<SuggestionPayload>): SuggestionPayload => ({ kind: 'task', title: '', date: null, start_time: null, end_time: null, project_name: null, new_project: false, steps: [], tags: [], priority: 0, needs_confirmation: false, confirmation_note: null, date_evidence: null, ...p })

/** 화면 둘러보기용 예시(시안과 같은 내용). 데이터가 비어 있을 때만 넣는다. 넣은 개수를 돌려준다. */
export async function seedDemo(): Promise<number> {
  if ((await db.tasks.count()) + (await db.memos.count()) > 0) return 0
  const d = kstDate()
  let n = 0
  const put = async (...a: Parameters<typeof repo.put>) => { n++; return repo.put(...a) }

  const exam = await put('projects', { name: '기말 대비', color: '#4772fa', sort: 0 })
  const pc = await put('projects', { name: 'PC 최적화', color: '#2bb673', sort: 1 })
  const hist = await put('projects', { name: '한국사 심화', color: '#8f6cf0', sort: 2 })
  await put('tasks', { title: '비평이론 3장 복습', project_id: exam.id, do_date: d, priority: 3, due_date: addDays(d, 3) })
  await put('tasks', { title: '현대강독 발제작 정리', project_id: exam.id, due_date: addDays(d, 2), priority: 2 })
  await put('tasks', { title: '디스크 정리', project_id: pc.id, step_order: 1, completed_at: new Date(Date.now() - 86_400_000 * 2).toISOString() })
  await put('tasks', { title: '시작 프로그램 정리', project_id: pc.id, step_order: 2, do_date: d, priority: 1 })
  await put('tasks', { title: '안 쓰는 프로그램 삭제', project_id: pc.id, step_order: 3 })
  await put('tasks', { title: '제로콜라 주문', do_date: d, tags: ['장보기'] })
  await put('tasks', { title: '한국사 시험 접수', project_id: hist.id, due_date: addDays(d, 32), needs_confirmation: true, note: '날짜 확인 필요', priority: 2 })
  await put('events', { title: '지도교수 면담', date: d, start_time: '15:00', end_time: '16:00' })
  await put('events', { title: '친구 저녁', date: addDays(d, 1), start_time: '19:00', end_time: '21:00' })
  await put('thoughts', { text: '고전강독 ○○랑 △△ 비교해 보면 재밌겠다', tags: ['고전강독'] })
  const m = await put('memos', { text: '다음 주 화요일 2시 조모임', status: 'proposed' })
  await put('proposals', { memo_id: m.id, kind: 'event', status: 'pending', payload: P({ kind: 'event', title: '조모임', date: addDays(weekStart(d), 9), start_time: '14:00', date_evidence: '다음 주 화요일 2시' }) })
  await put('memos', { text: '제로콜라 시키기', status: 'done' })
  return n
}
