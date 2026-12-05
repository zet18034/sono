import { live, repo } from '../../data/repo'
import { selectedTaskId, selectTask } from './selection'
import { useState } from 'preact/hooks'
import { toggleTask, createProject } from '../../data/actions'
import type { Priority, Task } from '../../domain/types'
import { kstDate, kstTime } from '../../domain/dates'

const PRI_LABEL = ['없음', '낮음', '보통', '높음']
const NEW_PROJECT = '__new__'

/** 프로젝트 고르기. 맨 아래 '+ 새 프로젝트'를 고르면 이름 칸이 열리고, 만들면 바로 이 할 일에 붙인다. */
function ProjectPicker({ task, save }: { task: Task; save: (patch: Partial<Task>) => unknown }) {
  const projects = live('projects').value
  const [creating, setCreating] = useState(false)
  const [name, setName] = useState('')
  const close = () => { setCreating(false); setName('') }
  const create = async () => {
    const id = await createProject(name)
    if (id) await save({ project_id: id, step_order: null })
    close()
  }
  return (
    <>
      <label class="td-row"><b>프로젝트</b>
        <select value={creating ? NEW_PROJECT : (task.project_id ?? '')} onChange={(e) => {
          const v = (e.target as HTMLSelectElement).value
          if (v === NEW_PROJECT) { setCreating(true); return }
          close()
          save({ project_id: v || null, step_order: null })
        }}>
          <option value="">없음</option>
          {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          <option value={NEW_PROJECT}>+ 새 프로젝트…</option>
        </select>
      </label>
      {creating && (
        <form class="td-newproj" onSubmit={(e) => { e.preventDefault(); void create() }}>
          <input aria-label="새 프로젝트 이름" placeholder="예: 옷방 정리" value={name} autoFocus
            onInput={(e) => setName((e.target as HTMLInputElement).value)}
            onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); close() } }} />
          <button class="btn pri" type="submit" disabled={!name.trim()}>만들기</button>
          <button class="btn" type="button" onClick={close}>취소</button>
        </form>
      )}
    </>
  )
}

function TaskDetail({ task }: { task: Task }) {
  const projects = live('projects').value
  const tasks = live('tasks').value
  const memo = live('memos').value.find((m) => m.id === task.memo_id)
  const project = projects.find((p) => p.id === task.project_id)
  const steps = project ? tasks.filter((t) => t.project_id === project.id && t.step_order !== null).sort((a, b) => a.step_order! - b.step_order!) : []
  const doneSteps = steps.filter((s) => s.completed_at).length
  const save = (patch: Partial<Task>) => repo.put('tasks', { id: task.id, ...patch })
  const val = (e: Event) => (e.target as HTMLInputElement).value || null

  return (
    <div class="td">
      <div class="td-top">
        <button class={`cb p${task.priority} ${task.completed_at ? 'on' : ''}`} role="checkbox" aria-checked={!!task.completed_at} aria-label="완료" onClick={() => toggleTask(task)} />
        {project && <a class="muted" href={`#/project/${project.id}`}>{project.name}{task.step_order ? ` › ${task.step_order}단계` : ''}</a>}
        <button class="td-close" aria-label="닫기" onClick={() => selectTask(null)}>✕</button>
      </div>
      <input class="td-title" aria-label="제목" value={task.title} onChange={(e) => save({ title: (e.target as HTMLInputElement).value.trim() || task.title })} />
      <label class="td-row"><b>할 날짜</b><input type="date" value={task.do_date ?? ''} onChange={(e) => save({ do_date: val(e) })} /></label>
      <label class="td-row"><b>시각</b><input type="time" value={task.start_time ?? ''} onChange={(e) => save({ start_time: val(e) })} /></label>
      <label class="td-row"><b>마감</b><input type="date" value={task.due_date ?? ''} onChange={(e) => save({ due_date: val(e) })} /></label>
      <label class="td-row"><b>우선순위</b>
        <select value={task.priority} onChange={(e) => save({ priority: Number((e.target as HTMLSelectElement).value) as Priority })}>
          {PRI_LABEL.map((l, i) => <option key={i} value={i}>{l}</option>)}
        </select>
      </label>
      <ProjectPicker key={task.id} task={task} save={save} />
      <label class="td-row"><b>태그</b><input value={task.tags.join(' ')} placeholder="띄어쓰기로 구분" onChange={(e) => save({ tags: (e.target as HTMLInputElement).value.split(/\s+/).map((x) => x.replace(/^#/, '')).filter(Boolean) })} /></label>
      {task.needs_confirmation && (
        <div class="td-warn"><span class="warn">⚠ {task.note ?? '확인 필요'}</span><button class="btn" onClick={() => save({ needs_confirmation: false })}>확인함</button></div>
      )}
      <textarea class="td-note" aria-label="메모" placeholder="자세한 내용" value={task.note && !task.needs_confirmation ? task.note : ''} onChange={(e) => save({ note: val(e) })} />
      {steps.length > 0 && (
        <div class="td-steps">
          <div class="muted">프로젝트 진행 · {doneSteps}/{steps.length}</div>
          <div class="prog"><i style={{ width: `${(doneSteps / steps.length) * 100}%` }} /></div>
          {steps.map((s) => (
            <div key={s.id} class={`step ${s.id === task.id ? 'cur' : ''}`}>
              <button class={`cb ${s.completed_at ? 'on' : ''}`} role="checkbox" aria-checked={!!s.completed_at} aria-label={`${s.title} 완료`} onClick={() => toggleTask(s)} />
              <span onClick={() => selectTask(s.id)}>{s.step_order} {s.title}</span>
            </div>
          ))}
        </div>
      )}
      {memo && (
        <div class="td-memo">📝 원래 메모 · {kstDate(new Date(memo.created_at)).slice(5).replace('-', '/')} {kstTime(new Date(memo.created_at))}<br />“{memo.text}”</div>
      )}
      <button class="btn danger" onClick={async () => { await repo.remove('tasks', task.id); selectTask(null) }}>지우기</button>
    </div>
  )
}

export function DetailPane({ mode }: { mode: 'column' | 'slide' | 'full' }) {
  const id = selectedTaskId.value
  const task = id ? live('tasks').value.find((t) => t.id === id) : undefined
  if (mode === 'column') {
    return (
      <aside class={`detail ${task ? '' : 'detail-empty'}`} aria-label="상세">
        {task ? <TaskDetail task={task} /> : <p>할 일을 고르면 여기에 자세히 보여요</p>}
      </aside>
    )
  }
  if (!task) return null
  return (
    <>
      {mode === 'slide' && <div class="slide-dim" onClick={() => selectTask(null)} />}
      <aside class={mode === 'slide' ? 'slide' : 'full'} aria-label="상세"><TaskDetail task={task} /></aside>
    </>
  )
}
