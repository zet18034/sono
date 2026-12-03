import { live, repo } from '../../data/repo'
import { addMemo } from '../../data/actions'
import { decorate } from '../../domain/today'
import { kstDate } from '../../domain/dates'
import { TaskRow } from '../tasks/TaskRow'

export function ProjectScreen({ id }: { id: string }) {
  const project = live('projects').value.find((p) => p.id === id)
  const tasks = live('tasks').value
  const thoughts = live('thoughts').value.filter((t) => t.project_id === id)
  const memo = live('memos').value.find((m) => m.id === project?.memo_id)
  if (!project) return <section class="screen"><header class="screen-head"><h1>프로젝트</h1></header><p class="empty">프로젝트를 찾지 못했어요.</p></section>

  const today = kstDate()
  const projTasks = tasks.filter((t) => t.project_id === id)
  const steps = projTasks.filter((t) => t.step_order !== null).sort((a, b) => a.step_order! - b.step_order!)
  const others = projTasks.filter((t) => t.step_order === null)
  const done = steps.filter((s) => s.completed_at).length

  const split = async () => {
    await addMemo(`프로젝트 "${project.name}"을(를) 순서 있는 단계로 나눠 줘${steps.length ? ` (이미 있는 단계: ${steps.map((s) => s.title).join(', ')})` : ''}`)
    location.hash = '#/proposals'
  }
  const addStep = async (title: string) => {
    if (!title.trim()) return
    await repo.put('tasks', { title: title.trim(), project_id: id, step_order: steps.length + 1 })
  }

  return (
    <section class="screen">
      <header class="screen-head"><span class="dot" style={{ background: project.color }} /><h1>{project.name}</h1></header>
      {steps.length > 0 && (
        <>
          <div class="prog wide"><i style={{ width: `${(done / steps.length) * 100}%` }} /></div>
          <div class="pmeta"><span>{done} / {steps.length} 완료</span>{project.target_date && <span>목표 {project.target_date}</span>}</div>
        </>
      )}
      <div class="sec"><span>단계</span><button class="link" onClick={split}>✦ Claude로 단계 나누기</button></div>
      {steps.map((t) => <TaskRow key={t.id} task={decorate(t, today, tasks, live('projects').value)} showProject={false} />)}
      <form class="add-step" onSubmit={(e) => { e.preventDefault(); const f = e.currentTarget as HTMLFormElement; const inp = f.elements.namedItem('step') as HTMLInputElement; void addStep(inp.value); inp.value = '' }}>
        <input name="step" aria-label="단계 추가" placeholder="＋ 단계 추가" />
      </form>
      {others.length > 0 && <><div class="sec"><span>그 밖의 할 일</span></div>{others.map((t) => <TaskRow key={t.id} task={decorate(t, today, tasks, [])} showProject={false} />)}</>}
      {(thoughts.length > 0 || memo) && (
        <>
          <div class="sec"><span>연결된 메모·생각</span></div>
          {memo && <div class="note-line">📝 “{memo.text}” <span class="muted">— 이 메모에서 만들어짐</span></div>}
          {thoughts.map((t) => <div key={t.id} class="note-line">💭 {t.text}</div>)}
        </>
      )}
    </section>
  )
}
