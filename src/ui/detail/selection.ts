import { signal } from '@preact/signals'
import { BP } from '../layout/breakpoints'

/** 지금 상세 칸에 보이는 할 일 id(없으면 null) */
export const selectedTaskId = signal<string | null>(null)
export function selectTask(id: string | null) { selectedTaskId.value = id }

if (typeof window !== 'undefined') {
  // 폰·태블릿에서는 상세가 화면을 덮으므로, 다른 화면으로 가면 닫는다(넓은 화면의 오른쪽 칸은 유지).
  window.addEventListener('hashchange', () => { if (window.innerWidth < BP.wide) selectTask(null) })
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape') selectTask(null) })
}
