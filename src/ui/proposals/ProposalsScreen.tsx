import { live } from '../../data/repo'
import { PendingList } from './PendingList'
import { proposalLine } from './ProposalCard'

export function ProposalsScreen() {
  const proposals = live('proposals').value
  const recent = proposals.filter((p) => p.status !== 'pending').sort((a, b) => b.updated_at.localeCompare(a.updated_at)).slice(0, 20)
  const anyOpen = live('memos').value.some((m) => m.status !== 'done')
  return (
    <section class="screen">
      <header class="screen-head"><h1>제안</h1></header>
      {anyOpen ? <PendingList /> : <p class="empty">기다리는 제안이 없어요.</p>}
      {recent.length > 0 && (
        <>
          <div class="sec"><span>최근 처리</span></div>
          <ul class="history">
            {recent.map((p) => <li key={p.id}><span class={p.status === 'approved' ? 'ok' : 'muted'}>{p.status === 'approved' ? '승인' : '무시'}</span> {proposalLine(p)}</li>)}
          </ul>
        </>
      )}
    </section>
  )
}
