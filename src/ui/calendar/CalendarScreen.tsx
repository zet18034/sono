import { kstDate, parts } from '../../domain/dates'
export function CalendarScreen() {
  const { y, m } = parts(kstDate())
  return <section class="screen"><header class="screen-head"><h1>{y}년 {m}월</h1></header></section>
}
