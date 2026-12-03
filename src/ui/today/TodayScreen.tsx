import { live } from '../../data/repo'
import { selectToday } from '../../domain/today'
import { formatKoLong, kstDate } from '../../domain/dates'
import { TaskRow } from '../tasks/TaskRow'
import { EventRow } from '../calendar/EventRow'
import { PendingList } from '../proposals/PendingList'

export function TodayScreen() {
  const date = kstDate()
  const v = selectToday(date, live('tasks').value, live('events').value, live('projects').value)
  const empty = !v.events.length && !v.todo.length && !v.upcoming.length && !v.doneToday.length
  return (
    <section class="screen">
      <header class="screen-head"><h1>오늘</h1></header>
      <div class="sec"><span>{formatKoLong(date)}</span><span>할 일 {v.todo.length} · 일정 {v.events.length}</span></div>
      <PendingList limit={5} />
      {v.events.length > 0 && <div class="group" aria-label="오늘 일정">{v.events.map((e) => <EventRow key={e.id} event={e} />)}</div>}
      {v.todo.length > 0 && (
        <>
          <div class="sec"><span>오늘 할 일</span></div>
          <div class="group" aria-label="오늘 할 일">{v.todo.map((t) => <TaskRow key={t.id} task={t} />)}</div>
        </>
      )}
      {v.doneToday.length > 0 && <div class="group dim-group" aria-label="오늘 끝낸 일">{v.doneToday.map((t) => <TaskRow key={t.id} task={t} />)}</div>}
      {v.upcoming.length > 0 && (
        <>
          <div class="sec"><span>다가오는 마감</span></div>
          <div class="group" aria-label="다가오는 마감">{v.upcoming.map((t) => <TaskRow key={t.id} task={t} />)}</div>
        </>
      )}
      {empty && <p class="empty">오늘은 비어 있어요. 생각나는 걸 던져 보세요.</p>}
    </section>
  )
}
