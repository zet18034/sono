import { layout } from '../ui/layout/breakpoints'
import { route, type Screen } from './router'
import { MAIN_NAV, SIDE_NAV } from './nav'
import { TodayScreen } from '../ui/today/TodayScreen'
import { CalendarScreen } from '../ui/calendar/CalendarScreen'
import { ProposalsScreen } from '../ui/proposals/ProposalsScreen'
import { JournalScreen } from '../ui/journal/JournalScreen'
import { MoreScreen } from '../ui/more/MoreScreen'
import { TaskListScreen } from '../ui/tasks/TaskListScreen'
import { ProjectScreen } from '../ui/project/ProjectScreen'
import { QuickAdd, openQuickAdd } from '../ui/memo/QuickAdd'
import { QuickInput } from '../ui/memo/QuickInput'
import { DetailPane } from '../ui/detail/DetailPane'
import { ProjectNavList } from '../ui/project/ProjectNavList'
import { Login } from '../ui/auth/Login'
import { authState } from '../data/session'

function ScreenView({ screen }: { screen: Screen }) {
  switch (screen) {
    case 'today': return <TodayScreen />
    case 'tomorrow': return <TaskListScreen preset="tomorrow" />
    case 'next7': return <TaskListScreen preset="next7" />
    case 'all': return <TaskListScreen preset="all" />
    case 'calendar': return <CalendarScreen />
    case 'proposals': return <ProposalsScreen />
    case 'journal': return <JournalScreen />
    case 'project': return <ProjectScreen id={route.value.id ?? ''} />
    case 'more':
    case 'search':
    default: return <MoreScreen />
  }
}

function isActive(item: Screen, current: Screen) {
  return item === current
}

function BottomTabs({ current }: { current: Screen }) {
  return (
    <div class="tabs" role="tablist" aria-label="주 메뉴">
      {MAIN_NAV.map((n) => (
        <button
          key={n.screen}
          role="tab"
          aria-selected={isActive(n.screen, current)}
          class={isActive(n.screen, current) ? 'tab on' : 'tab'}
          onClick={() => { location.hash = `#/${n.screen}` }}
        >
          <span class="tab-ic" aria-hidden="true" data-icon={n.icon} />
          {n.label}
        </button>
      ))}
    </div>
  )
}

function Rail({ current }: { current: Screen }) {
  return (
    <nav class="rail" aria-label="주 메뉴">
      <div class="brand-mark" aria-hidden="true" />
      {MAIN_NAV.map((n) => (
        <a key={n.screen} href={`#/${n.screen}`} aria-label={n.label} title={n.label}
          class={isActive(n.screen, current) ? 'rail-item on' : 'rail-item'}
          aria-current={isActive(n.screen, current) ? 'page' : undefined}>
          <span aria-hidden="true">{n.icon}</span>
        </a>
      ))}
    </nav>
  )
}

function Sidebar({ current }: { current: Screen }) {
  return (
    <nav class="side" aria-label="주 메뉴">
      <div class="brand"><span class="brand-mark" aria-hidden="true" />Sono</div>
      {SIDE_NAV.map((n) => (
        <a key={n.screen} href={`#/${n.screen}`}
          class={isActive(n.screen, current) ? 'side-item on' : 'side-item'}
          aria-current={isActive(n.screen, current) ? 'page' : undefined}>
          <span class="side-ic" aria-hidden="true">{n.icon}</span>{n.label}
        </a>
      ))}
      <div class="side-group">프로젝트</div>
      <ProjectNavList />
      <div class="side-foot">
        <a href="#/more" class="side-item"><span class="side-ic" aria-hidden="true">⚙</span>설정·더보기</a>
      </div>
    </nav>
  )
}

export function App() {
  if (authState.value === 'loading' || authState.value === 'signed-out') return <Login />
  const lay = layout.value
  const r = route.value
  const showFab = lay !== 'wide'

  if (r.query.get('new') === '1') queueMicrotask(() => openQuickAdd())

  return (
    <div class={`shell shell-${lay}`}>
      {lay === 'tablet' && <Rail current={r.screen} />}
      {lay === 'wide' && <Sidebar current={r.screen} />}
      <main class="main">
        {lay === 'wide' && r.screen !== 'calendar' && <QuickInput />}
        <ScreenView screen={r.screen} />
      </main>
      {lay !== 'phone' && <DetailPane mode={lay === 'wide' ? 'column' : 'slide'} />}
      {lay === 'phone' && <DetailPane mode="full" />}
      {showFab && (
        <button class="fab" aria-label="새 메모" onClick={() => openQuickAdd()}>＋</button>
      )}
      <QuickAdd />
      {lay === 'phone' && <BottomTabs current={r.screen} />}
    </div>
  )
}
