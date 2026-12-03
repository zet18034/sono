/** 날짜는 'YYYY-MM-DD', 시각은 'HH:MM' 문자열. 기준 시간대는 항상 Asia/Seoul. */
export const TZ = 'Asia/Seoul'

const dateFmt = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' })
const timeFmt = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })

export function kstDate(d: Date = new Date()): string {
  return dateFmt.format(d)
}

export function kstTime(d: Date = new Date()): string {
  return timeFmt.format(d)
}

function toUTC(date: string): Date {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d))
}

function fromUTC(d: Date): string {
  return d.toISOString().slice(0, 10)
}

export function addDays(date: string, n: number): string {
  const d = toUTC(date)
  d.setUTCDate(d.getUTCDate() + n)
  return fromUTC(d)
}

export function diffDays(from: string, to: string): number {
  return Math.round((toUTC(to).getTime() - toUTC(from).getTime()) / 86_400_000)
}

const WD = ['일', '월', '화', '수', '목', '금', '토']

export function weekdayIndex(date: string): number {
  return toUTC(date).getUTCDay()
}

export function weekdayKo(date: string): string {
  return WD[weekdayIndex(date)]
}

export function parts(date: string): { y: number; m: number; d: number } {
  const [y, m, d] = date.split('-').map(Number)
  return { y, m, d }
}

export function formatKoLong(date: string): string {
  const { m, d } = parts(date)
  return `${m}월 ${d}일 ${weekdayKo(date)}요일`
}

export function formatShort(date: string): string {
  const { m, d } = parts(date)
  return `${m}/${d}(${weekdayKo(date)})`
}

export function isoNow(): string {
  return new Date().toISOString()
}
