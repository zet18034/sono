import type { Screen } from './router'

export interface NavItem { screen: Screen; label: string; icon: string }

/** 아래 탭·아이콘 막대(폰·태블릿) — 순서 고정: 오늘 · 캘린더 · 제안 · 기록 · 더보기 */
export const MAIN_NAV: NavItem[] = [
  { screen: 'today', label: '오늘', icon: '☑' },
  { screen: 'calendar', label: '캘린더', icon: '▦' },
  { screen: 'proposals', label: '제안', icon: '✦' },
  { screen: 'journal', label: '기록', icon: '✎' },
  { screen: 'more', label: '더보기', icon: '⋯' },
]

/** 넓은 화면 왼쪽 목록 막대의 스마트 목록 */
export const SIDE_NAV: NavItem[] = [
  { screen: 'today', label: '오늘', icon: '☑' },
  { screen: 'tomorrow', label: '내일', icon: '☀' },
  { screen: 'next7', label: '다음 7일', icon: '7' },
  { screen: 'calendar', label: '캘린더', icon: '▦' },
  { screen: 'proposals', label: '제안', icon: '✦' },
  { screen: 'journal', label: '기록', icon: '✎' },
  { screen: 'all', label: '모든 할 일', icon: '☰' },
]
