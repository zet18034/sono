import { signal } from '@preact/signals'
import { live } from '../../data/repo'
import { addDays, formatKoLong, kstDate } from '../../domain/dates'
import { selectRange, decorate } from '../../domain/today'
import { groupTasks, type GroupBy, type SortBy } from '../../domain/grouping'
import { TaskRow } from './TaskRow'
import { EventRow } from '../calendar/EventRow'

const TITLES = { tomorrow: '내일', next7: '다음 7일', all: '모든 할 일' } as const

interface ListPrefs { by: GroupBy; sort: SortBy; hideDone: boolean }
const saved = JSON.parse(localStorage.getItem('sono.listPrefs') ?? 'null') as ListPrefs | null
const prefs = signal<ListPrefs>(saved ?? { by: 'project', sort: 'due', hideDone: true })
const menuOpen = signal(false)
function setPrefs(p: Partial<ListPrefs>) { prefs.value = { ...prefs.value, ...p }; localStorage.setItem('sono.listPrefs', JSON.stringify(prefs.value)) }

const BY: { id: GroupBy; label: string }[] = [{ id: 'date', label: '날짜' }, { id: 'project', label: '프로젝트' }, { id: 'priority', label: '우선순위' }, { id: 'tag', label: '태그' }, { id: 'none', label: '묶지 않음' }]
const SORT: { id: SortBy; label: string }[] = [{ id: 'due', label: '마감순' }, { id: 'priority', label: '우선순위순' }, { id: 'created', label: '만든 순' }]

function GroupMenu() {
  const p = prefs.value
  return (
    <div class="menu-pop" role="menu" aria-label="묶기와 정렬">
      <div class="menu-lab">묶기</div>
      {BY.map((b) => <button key={b.id} role="menuitemradio" aria-checked={p.by === b.id} onClick={() => setPrefs({ by: b.id })}>{b.label}{p.by === b.id && <span>✓</span>}</button>)}
      <div class="menu-lab">정렬</div>
      {SORT.map((s) => <button key={s.id} role="menuitemradio" aria-checked={p.sort === s.id} onClick={() => setPrefs({ sort: s.id })}>{s.label}{p.sort === s.id && <span>✓</span>}</button>)}
      <div class="menu-lab">보기</div>
      <button role="menuitemcheckbox" aria-checked={p.hideDone} onClick={() => setPrefs({ hideDone: !p.hideDone })}>완료 숨기기{p.hideDone && <span>✓</span>}</button>
    </div>
  )
}

export function TaskListScreen({ preset }: { preset: keyof typeof TITLES }) {
  const tasks = live('tasks').value
  const events = live('events').value
  const projects = live('projects').value
  const today = kstDate()

  let body
  if (preset === 'all') {
    const groups = groupTasks(tasks, prefs.value.by, prefs.value.sort, prefs.value.hideDone, projects, today)
    body = groups.length ? groups.map((g) => (
      <div key={g.key}>
        <div class="gh"><span>{g.label}</span><small>{g.items.length}</small></div>
        {g.items.map((t) => <TaskRow key={t.id + g.key} task={decorate(t, today, tasks, projects)} showProject={prefs.value.by !== 'project'} />)}
      </div>
    )) : <p class="empty">할 일이 없어요.</p>
  } else {
    const days = selectRange(addDays(today, 1), preset === 'tomorrow' ? 1 : 7, tasks, events, projects)
    const any = days.some((d) => d.tasks.length || d.events.length)
    body = any ? days.filter((d) => d.tasks.length || d.events.length).map((d) => (
      <div key={d.date}>
        <div class="sec"><span>{formatKoLong(d.date)}</span><span>{d.tasks.length}</span></div>
        {d.events.map((e) => <EventRow key={e.id} event={e} />)}
        {d.tasks.map((t) => <TaskRow key={t.id} task={t} />)}
      </div>
    )) : <p class="empty">{TITLES[preset]} 할 일이 없어요.</p>
  }

  return (
    <section class="screen">
      <header class="screen-head">
        <h1>{TITLES[preset]}</h1>
        {preset === 'all' && <button class="head-btn" aria-haspopup="menu" aria-expanded={menuOpen.value} onClick={() => { menuOpen.value = !menuOpen.value }}>⇅ 묶기·정렬</button>}
      </header>
      {preset === 'all' && menuOpen.value && <><div class="menu-dim" onClick={() => { menuOpen.value = false }} /><GroupMenu /></>}
      {body}
    </section>
  )
}
