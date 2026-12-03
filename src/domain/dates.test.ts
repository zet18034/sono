import { describe, it, expect } from 'vitest'
import { kstDate, kstTime, addDays, weekdayKo, formatKoLong, formatShort, diffDays } from './dates'

describe('dates (Asia/Seoul)', () => {
  it('UTC가 아닌 한국 날짜를 쓴다', () => {
    expect(kstDate(new Date('2026-12-04T15:30:00Z'))).toBe('2026-12-05')
    expect(kstDate(new Date('2026-12-04T14:59:00Z'))).toBe('2026-12-04')
  })
  it('한국 시각 HH:MM', () => {
    expect(kstTime(new Date('2026-12-04T15:30:00Z'))).toBe('00:30')
  })
  it('날짜 더하기는 달과 해를 넘는다', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2026-12-01', -2)).toBe('2026-11-29')
  })
  it('요일과 표기', () => {
    expect(weekdayKo('2026-12-04')).toBe('금')
    expect(weekdayKo('2026-12-05')).toBe('토')
    expect(formatKoLong('2026-12-04')).toBe('12월 4일 금요일')
    expect(formatShort('2026-12-05')).toBe('12/5(토)')
  })
  it('날짜 차이', () => {
    expect(diffDays('2026-12-04', '2026-12-07')).toBe(3)
    expect(diffDays('2026-12-04', '2026-12-02')).toBe(-2)
  })
})
