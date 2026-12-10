import { live } from '../../data/repo'
import { hasClassifier, classifyMemo } from '../../data/actions'
import { ProposalCard } from './ProposalCard'
import { syncState } from '../../data/session'

/** 처리 안 된 메모: 제안 대기 카드 + 분류 대기·실패 메모 */
export function PendingList({ limit }: { limit?: number }) {
  const memos = live('memos').value
  const proposals = live('proposals').value
  const open = memos
    .filter((m) => m.status !== 'done')
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, limit ?? Infinity)
  if (!open.length) return null
  return (
    <div class="pending">
      {open.map((m) => {
        if (m.status === 'proposed') {
          return <ProposalCard key={m.id} memoText={m.text} proposals={proposals.filter((p) => p.memo_id === m.id)} />
        }
        return (
          <article key={m.id} class="prop waiting" aria-label={`분류 대기: ${m.text}`}>
            <div class="prop-h">“{m.text}”</div>
            <div class="prop-line">
              {m.status === 'failed'
                ? <><span class="warn">분류에 실패했어요</span><button class="btn" onClick={() => classifyMemo(m.id)}>다시 시도</button></>
                : <span class="muted">{!hasClassifier() ? '분류 대기 · 서버 연결 후 Claude가 정리해요'
                  : syncState.value === 'offline' ? '오프라인 · 연결되면 Claude가 정리해요' : 'Claude가 정리하는 중…'}</span>}
            </div>
          </article>
        )
      })}
    </div>
  )
}
