import { useState } from 'preact/hooks'
import type { Proposal } from '../../domain/types'
import { approveProposal, dismissProposal } from '../../data/actions'
import { formatShort } from '../../domain/dates'
import type { Edits } from '../../domain/applyProposal'

const KIND = { event: '일정', task: '할 일', project: '프로젝트', thought: '생각' } as const

export function proposalLine(p: Proposal): string {
  const s = p.payload
  const when = [s.date ? formatShort(s.date) : null, s.start_time].filter(Boolean).join(' ')
  return [when, s.title].filter(Boolean).join(' ')
}

function EditForm({ p, onDone }: { p: Proposal; onDone: () => void }) {
  const s = p.payload
  const [e, setE] = useState<Edits>({ title: s.title, date: s.date, start_time: s.start_time, project_name: s.project_name })
  const set = (k: keyof Edits) => (ev: Event) => setE({ ...e, [k]: (ev.target as HTMLInputElement).value || null })
  return (
    <form class="edit" onSubmit={async (ev) => { ev.preventDefault(); await approveProposal(p, { ...e, title: e.title || s.title }); onDone() }}>
      <label>제목<input value={e.title ?? ''} onInput={set('title')} /></label>
      <label>날짜<input type="date" value={e.date ?? ''} onInput={set('date')} /></label>
      <label>시각<input type="time" value={e.start_time ?? ''} onInput={set('start_time')} /></label>
      <label>프로젝트<input value={e.project_name ?? ''} onInput={set('project_name')} placeholder="없음" /></label>
      <div class="btns"><button class="btn pri" type="submit">이대로 승인</button><button class="btn" type="button" onClick={onDone}>취소</button></div>
    </form>
  )
}

/** 메모 하나에서 나온 제안 묶음 */
export function ProposalCard({ memoText, proposals }: { memoText: string; proposals: Proposal[] }) {
  const [editing, setEditing] = useState<string | null>(null)
  const pending = proposals.filter((p) => p.status === 'pending')
  if (!pending.length) return null
  return (
    <article class="prop" aria-label={`제안: ${memoText}`}>
      <div class="prop-h">“{memoText}” <span aria-hidden="true">✦</span></div>
      {pending.map((p) => (
        <div key={p.id} class="prop-item">
          <div class="prop-line">
            <span class={`chip k-${p.kind}`}>{KIND[p.kind]}</span>
            <span>{proposalLine(p)}</span>
            {p.payload.needs_confirmation && <span class="warn">⚠ {p.payload.confirmation_note ?? '확인 필요'}</span>}
          </div>
          {p.kind === 'project' && p.payload.steps.length > 0 && (
            <ol class="prop-steps">{p.payload.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
          )}
          {editing === p.id ? <EditForm p={p} onDone={() => setEditing(null)} /> : (
            <div class="btns">
              <button class="btn pri" onClick={() => approveProposal(p)}>승인</button>
              <button class="btn" onClick={() => setEditing(p.id)}>고치기</button>
              <button class="btn" onClick={() => dismissProposal(p)}>무시</button>
            </div>
          )}
        </div>
      ))}
      {pending.length > 1 && (
        <div class="btns all"><button class="btn pri" onClick={async () => { for (const p of pending) await approveProposal(p) }}>모두 승인</button></div>
      )}
    </article>
  )
}
