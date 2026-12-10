import { repo } from './repo'
import { db } from './localdb'
import { planApply, derivedId, type Edits } from '../domain/applyProposal'
import type { Memo, Proposal, Task, SuggestionPayload } from '../domain/types'

/** 분류기 연결부: 실제는 Supabase Edge Function(classify). 연결 전에는 null → 메모는 '분류 대기'로 남는다. */
export interface Classifier {
  classify(memo: Memo): Promise<SuggestionPayload[]>
}
let classifier: Classifier | null = null
export function setClassifier(c: Classifier | null) { classifier = c }
export function hasClassifier() { return classifier !== null }

function device(): string {
  if (typeof navigator === 'undefined') return 'unknown'
  const w = typeof window !== 'undefined' ? window.innerWidth : 0
  return w >= 1200 ? 'pc' : w >= 768 ? 'tablet' : 'phone'
}

export async function addMemo(text: string): Promise<Memo | null> {
  const clean = text.trim()
  if (!clean) return null
  const memo = await repo.put('memos', { text: clean, status: 'unclassified', device: device() })
  void classifyMemo(memo.id)
  return memo
}

const isOffline = () => typeof navigator !== 'undefined' && navigator.onLine === false

/** 같은 메모에 이미 제안이 있으면 다시 만들지 않는다(Review 1). */
export async function classifyMemo(memoId: string): Promise<void> {
  if (!classifier) return
  const memo = await repo.get('memos', memoId)
  if (!memo || memo.status === 'done') return
  const existing = await db.proposals.where('memo_id').equals(memoId).filter((p) => p.deleted_at === null).count()
  if (existing > 0) return
  // 오프라인이면 분류 대기로 둔다 → 다시 온라인이 되면 classifyPending이 집어 간다(설계 §10)
  if (isOffline()) return
  try {
    const items = await classifier.classify(memo)
    // 제안 id는 메모 id에서 정한다: 두 기기가 같은 메모를 동시에 분류해도 한 벌
    for (const [i, payload] of items.entries()) await repo.put('proposals', { id: derivedId(memoId, `p${i}`), memo_id: memoId, kind: payload.kind, payload, status: 'pending' })
    await repo.put('memos', { id: memoId, status: 'proposed' })
  } catch (e) {
    console.warn('classify failed', e)
    // 보내는 중에 연결이 끊긴 것이면 실패로 굳히지 않는다
    await repo.put('memos', { id: memoId, status: isOffline() ? 'unclassified' : 'failed' })
  }
}

async function closeMemoIfDone(memoId: string) {
  const left = await db.proposals.where('memo_id').equals(memoId).filter((p) => p.deleted_at === null && p.status === 'pending').count()
  if (left === 0) await repo.put('memos', { id: memoId, status: 'done' })
}

/** 승인: 계획대로 줄을 만들고(정해진 id라 두 번 눌러도 한 벌) 제안을 approved로. */
export async function approveProposal(p: Proposal, edits: Edits = {}): Promise<void> {
  const fresh = await repo.get('proposals', p.id)
  if (!fresh || fresh.status !== 'pending') return
  const projects = await repo.list('projects')
  const plan = planApply(fresh, projects, edits)
  for (const row of plan.projects) await repo.put('projects', { sort: projects.length, ...row })
  for (const row of plan.tasks) await repo.put('tasks', row)
  for (const row of plan.events) await repo.put('events', row)
  for (const row of plan.thoughts) await repo.put('thoughts', row)
  await repo.put('proposals', { id: p.id, status: 'approved', payload: { ...fresh.payload, ...edits } })
  await closeMemoIfDone(p.memo_id)
}

export async function dismissProposal(p: Proposal): Promise<void> {
  await repo.put('proposals', { id: p.id, status: 'dismissed' })
  await closeMemoIfDone(p.memo_id)
}

export async function toggleTask(t: Task): Promise<void> {
  await repo.put('tasks', { id: t.id, completed_at: t.completed_at ? null : new Date().toISOString() })
}

/** 앱에서 직접 프로젝트를 만든다. 같은 이름(앞뒤 공백 무시)이 있으면 그것을 돌려준다. */
export async function createProject(name: string): Promise<string | null> {
  const clean = name.trim()
  if (!clean) return null
  const projects = await repo.list('projects')
  const same = projects.find((p) => p.name.trim() === clean)
  if (same) return same.id
  const row = await repo.put('projects', { name: clean, sort: projects.length })
  return row.id
}
