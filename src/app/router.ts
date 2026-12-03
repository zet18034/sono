import { signal } from '@preact/signals'

export type Screen =
  | 'today' | 'tomorrow' | 'next7' | 'calendar' | 'proposals' | 'journal' | 'all' | 'more' | 'project' | 'search'

export interface Route {
  screen: Screen
  /** 예: project 화면의 id */
  id?: string
  query: URLSearchParams
}

const SCREENS: Screen[] = ['today', 'tomorrow', 'next7', 'calendar', 'proposals', 'journal', 'all', 'more', 'project', 'search']

export function parseHash(hash: string): Route {
  const raw = hash.replace(/^#\/?/, '')
  const [path, qs = ''] = raw.split('?')
  const [name, id] = path.split('/')
  const screen = (SCREENS as string[]).includes(name) ? (name as Screen) : 'today'
  return { screen, id: id || undefined, query: new URLSearchParams(qs) }
}

export const route = signal<Route>(parseHash(typeof location === 'undefined' ? '' : location.hash))

if (typeof window !== 'undefined') {
  window.addEventListener('hashchange', () => { route.value = parseHash(location.hash) })
}

export function go(screen: Screen, id?: string) {
  location.hash = `#/${screen}${id ? '/' + id : ''}`
}
