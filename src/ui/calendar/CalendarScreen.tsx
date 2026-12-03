import { signal } from '@preact/signals'
import { live, repo } from '../../data/repo'
import { addDays, formatKoLong, kstDate, parts, weekdayKo } from '../../domain/dates'
import { itemsByDate, layoutTimeGrid, monthMatrix, weekStart, type CalItem } from '../../domain/calendar'
import { layout } from '../layout/breakpoints'
import { selectTask } from '../detail/selection'
import { selectToday } from '../../domain/today'
import { TaskRow } from '../tasks/TaskRow'
import { EventRow } from './EventRow'

type View = 'month' | 'week' | 'three' | 'day' | 'list'
const VIEWS: { id: View; label: string }[] = [
  { id: 'month', label: '월' }, { id: 'week', label: '주' }, { id: 'three', label: '3일' }, { id: 'day', label: '일' }, { id: 'list', label: '목록' },
]

const view = signal<View>((localStorage.getItem('sono.calView') as View) || 'month')
const cursor = signal<string>(kstDate())
const picked = signal<string>(kstDate())

function setView(v: View) { view.value = v; localStorage.setItem('sono.calView', v) }

function step(dir: 1 | -1) {
  const v = view.value
  if (v === 'month' || v === 'list') {
    const { y, m } = parts(cursor.value)
    const nm = m + dir
    const ny = nm < 1 ? y - 1 : nm > 12 ? y + 1 : y
    const mm = ((nm + 11) % 12) + 1
    cursor.value = `${ny}-${String(mm).padStart(2, '0')}-01`
  } else {
    cursor.value = addDays(cursor.value, dir * (v === 'week' ? 7 : v === 'three' ? 3 : 1))
  }
}

function openItem(it: CalItem) { if (it.kind === 'task') selectTask(it.id) }

function MonthView() {
  const { y, m } = parts(cursor.value)
  const weeks = monthMatrix(y, m)
  const map = itemsByDate(weeks[0][0], weeks.at(-1)![6], live('tasks').value, live('events').value)
  const today = kstDate()
  const day = selectToday(picked.value, live('tasks').value, live('events').value, live('projects').value)
  const dayTasks = live('tasks').value.filter((t) => (t.do_date ?? t.due_date) === picked.value)
  return (
    <>
      <div class="month" role="grid" aria-label={`${y}년 ${m}월`}>
        {['일', '월', '화', '수', '목', '금', '토'].map((d) => <div key={d} class="mdw">{d}</div>)}
        {weeks.flat().map((d) => {
          const items = map.get(d) ?? []
          const mute = parts(d).m !== m
          return (
            <button key={d} role="gridcell" class={`mc ${mute ? 'mute' : ''} ${d === picked.value ? 'picked' : ''}`} onClick={() => { picked.value = d }} aria-label={formatKoLong(d)}>
              <span class={`md ${d === today ? 'today' : ''}`}>{parts(d).d}</span>
              {items.slice(0, 3).map((it) => <span key={it.id} class={`mb ${it.kind} ${it.done ? 'done' : ''}`}>{it.title}</span>)}
              {items.length > 3 && <span class="more">+{items.length - 3}</span>}
            </button>
          )
        })}
      </div>
      <div class="sec"><span>{formatKoLong(picked.value)}</span></div>
      {day.events.map((e) => <EventRow key={e.id} event={e} />)}
      {dayTasks.map((t) => <TaskRow key={t.id} task={{ ...t }} />)}
      {!day.events.length && !dayTasks.length && <p class="empty">이날은 비어 있어요.</p>}
    </>
  )
}

const HOUR_PX = 48
const START_H = 7

function TimeGrid({ days }: { days: number }) {
  const start = days === 7 ? weekStart(cursor.value) : cursor.value
  const dates = Array.from({ length: days }, (_, i) => addDays(start, i))
  const map = itemsByDate(dates[0], dates.at(-1)!, live('tasks').value, live('events').value)
  const today = kstDate()
  const hours = Array.from({ length: 24 - START_H }, (_, i) => START_H + i)

  const onDrop = async (e: DragEvent, date: string) => {
    e.preventDefault()
    const id = e.dataTransfer?.getData('text/sono-task')
    if (!id) return
    const col = e.currentTarget as HTMLElement
    const y = e.clientY - col.getBoundingClientRect().top
    const mins = Math.max(0, Math.round((y / HOUR_PX) * 60 / 15) * 15) + START_H * 60
    const t = live('tasks').value.find((x) => x.id === id)
    if (!t) return
    const dur = t.start_time && t.end_time ? (Number(t.end_time.slice(0, 2)) * 60 + Number(t.end_time.slice(3))) - (Number(t.start_time.slice(0, 2)) * 60 + Number(t.start_time.slice(3))) : 60
    const hh = (n: number) => `${String(Math.floor(n / 60) % 24).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`
    await repo.put('tasks', { id, do_date: date, start_time: hh(mins), end_time: hh(Math.min(mins + dur, 23 * 60 + 59)) })
  }

  return (
    <div class="tgrid" style={{ ['--days' as string]: days }}>
      <div class="tg-head">
        <div />
        {dates.map((d) => <div key={d} class={`tg-hd ${d === today ? 'today' : ''}`}>{weekdayKo(d)}<b>{parts(d).d}</b></div>)}
      </div>
      <div class="tg-all">
        <div class="tg-lab">종일</div>
        {dates.map((d) => (
          <div key={d} class="tg-allcell" onDragOver={(e) => e.preventDefault()}>
            {(map.get(d) ?? []).filter((i) => i.allDay).map((it) => (
              <span key={it.id} class={`chipblk ${it.kind} ${it.done ? 'done' : ''}`} draggable={it.kind === 'task'}
                onDragStart={(e) => e.dataTransfer?.setData('text/sono-task', it.id)} onClick={() => openItem(it)}>{it.title}</span>
            ))}
          </div>
        ))}
      </div>
      <div class="tg-body">
        <div class="tg-hours">{hours.map((h) => <div key={h} style={{ height: `${HOUR_PX}px` }}>{h}</div>)}</div>
        {dates.map((d) => (
          <div key={d} class="tg-col" style={{ height: `${hours.length * HOUR_PX}px` }} onDragOver={(e) => e.preventDefault()} onDrop={(e) => onDrop(e, d)} aria-label={`${formatKoLong(d)} 시간선`}>
            {layoutTimeGrid(map.get(d) ?? []).map((p) => (
              <div key={p.id} class={`blk ${p.kind} ${p.done ? 'done' : ''}`} draggable={p.kind === 'task'}
                onDragStart={(e) => e.dataTransfer?.setData('text/sono-task', p.id)} onClick={() => openItem(p)}
                style={{ top: `${((p.top - START_H * 60) / 60) * HOUR_PX}px`, height: `${Math.max((p.height / 60) * HOUR_PX, 18)}px`, left: `calc(${(p.col / p.cols) * 100}% + 2px)`, width: `calc(${100 / p.cols}% - 4px)` }}>
                <span class="blk-t">{p.start} {p.title}</span>
              </div>
            ))}
            {d === today && <NowLine />}
          </div>
        ))}
      </div>
    </div>
  )
}

function NowLine() {
  const now = new Date()
  const t = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Seoul', hour: '2-digit', hourCycle: 'h23' }).format(now)) * 60 + now.getMinutes()
  if (t < START_H * 60) return null
  return <div class="now" style={{ top: `${((t - START_H * 60) / 60) * HOUR_PX}px` }} />
}

function ListView() {
  const { y, m } = parts(cursor.value)
  const from = `${y}-${String(m).padStart(2, '0')}-01`
  const to = addDays(m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, '0')}-01`, -1)
  const map = itemsByDate(from, to, live('tasks').value, live('events').value)
  const days = [...map.keys()].sort()
  if (!days.length) return <p class="empty">이 달에는 일정도 할 일도 없어요.</p>
  return (
    <div class="agenda">
      {days.map((d) => (
        <div key={d}>
          <div class="sec"><span>{formatKoLong(d)}</span></div>
          {map.get(d)!.map((it) => (
            <div key={it.id} class={`ag-item ${it.kind} ${it.done ? 'done' : ''}`} onClick={() => openItem(it)}>
              <span class="ag-tm">{it.allDay ? '종일' : it.start}</span><span class="ag-dot" />{it.title}
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}

function UndatedPanel() {
  const tasks = live('tasks').value.filter((t) => !t.do_date && !t.due_date && !t.completed_at)
  return (
    <aside class="cal-side" aria-label="날짜 없는 할 일">
      <div class="cal-side-h">날짜 없는 할 일</div>
      {tasks.length === 0 && <p class="muted">없어요</p>}
      {tasks.map((t) => (
        <div key={t.id} class="undated" draggable onDragStart={(e) => e.dataTransfer?.setData('text/sono-task', t.id)} onClick={() => selectTask(t.id)}>{t.title}</div>
      ))}
      <p class="muted small">끌어서 시간선에 놓으면 그 시각으로</p>
    </aside>
  )
}

export function CalendarScreen() {
  const { y, m } = parts(cursor.value)
  const v = view.value
  const wide = layout.value === 'wide'
  return (
    <section class="screen cal">
      <header class="screen-head">
        <h1>{y}년 {m}월</h1>
        <button class="head-btn" aria-label="이전" onClick={() => step(-1)}>‹</button>
        <button class="head-btn" onClick={() => { cursor.value = kstDate(); picked.value = kstDate() }}>오늘</button>
        <button class="head-btn" aria-label="다음" onClick={() => step(1)}>›</button>
      </header>
      <div class="vsw" role="tablist" aria-label="보기">
        {VIEWS.map((x) => <button key={x.id} role="tab" aria-selected={v === x.id} class={v === x.id ? 'on' : ''} onClick={() => setView(x.id)}>{x.label}</button>)}
      </div>
      <div class="cal-body">
        <div class="cal-main">
          {v === 'month' && <MonthView />}
          {v === 'week' && <TimeGrid days={7} />}
          {v === 'three' && <TimeGrid days={3} />}
          {v === 'day' && <TimeGrid days={1} />}
          {v === 'list' && <ListView />}
        </div>
        {wide && (v === 'week' || v === 'three' || v === 'day') && <UndatedPanel />}
      </div>
    </section>
  )
}
