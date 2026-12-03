import type { TodayTask } from '../../domain/today'
import type { Task } from '../../domain/types'
import { toggleTask } from '../../data/actions'
import { selectTask, selectedTaskId } from '../detail/selection'
import { formatShort, kstDate } from '../../domain/dates'

const PRI = ['p0', 'p1', 'p2', 'p3']

function dueLabel(t: Task, today: string): { text: string; late: boolean } | null {
  const d = t.do_date ?? t.due_date
  if (!d) return null
  if (d === today) return { text: t.start_time ?? '오늘', late: false }
  return { text: formatShort(d), late: d < today }
}

export function TaskRow({ task, showProject = true }: { task: TodayTask; showProject?: boolean }) {
  const today = kstDate()
  const due = dueLabel(task, today)
  const done = task.completed_at !== null
  const sel = selectedTaskId.value === task.id
  return (
    <div class={`task ${sel ? 'sel' : ''} ${done ? 'done' : ''}`} onClick={() => selectTask(task.id)}>
      <button
        class={`cb ${PRI[task.priority]} ${done ? 'on' : ''}`}
        role="checkbox"
        aria-checked={done}
        aria-label={`${task.title} 완료`}
        onClick={(e) => { e.stopPropagation(); void toggleTask(task) }}
      />
      <div class="t">
        <span class="t-title">{task.title}</span>
        <span class="t-meta">
          {showProject && task.projectName && <span class="chip" style={{ color: task.projectColor, background: `${task.projectColor}1a` }}>{task.projectName}</span>}
          {task.stepLabel && <span>{task.stepLabel}</span>}
          {task.dday && <span>{task.dday}</span>}
          {task.tags.map((g) => <span key={g} class="chip tag">#{g}</span>)}
          {task.needs_confirmation && <span class="warn">⚠ {task.note ?? '확인 필요'}</span>}
          {task.overdue && <span class="late">지난 일</span>}
        </span>
      </div>
      {due && <span class={`due ${due.late || task.overdue ? 'late' : ''}`}>{due.text}</span>}
    </div>
  )
}
