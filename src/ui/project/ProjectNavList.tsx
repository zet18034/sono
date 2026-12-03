import { live } from '../../data/repo'
import { route } from '../../app/router'

export function ProjectNavList() {
  const projects = [...live('projects').value].sort((a, b) => a.sort - b.sort)
  const tasks = live('tasks').value
  const r = route.value
  return (
    <div class="side-projects">
      {projects.length === 0 && <div class="side-empty">메모에서 프로젝트가 생기면 여기에</div>}
      {projects.map((p) => {
        const open = tasks.filter((t) => t.project_id === p.id && !t.completed_at).length
        const on = r.screen === 'project' && r.id === p.id
        return (
          <a key={p.id} href={`#/project/${p.id}`} class={on ? 'side-item on' : 'side-item'} aria-current={on ? 'page' : undefined}>
            <span class="dot" style={{ background: p.color }} />{p.name}<span class="side-count">{open || ''}</span>
          </a>
        )
      })}
    </div>
  )
}
