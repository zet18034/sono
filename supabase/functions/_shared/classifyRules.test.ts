import { assertEquals, assertStringIncludes } from 'jsr:@std/assert@1'
import { buildContext, sanitize, SYSTEM_PROMPT } from './classifyRules.ts'
import type { ClassifyResult, Suggestion } from './classifySchema.ts'

function sug(p: Partial<Suggestion>): Suggestion {
  return {
    kind: 'task', title: 't', date: null, start_time: null, end_time: null,
    project_name: null, new_project: false, steps: [], tags: [], priority: 0,
    needs_confirmation: false, confirmation_note: null, date_evidence: null, ...p,
  }
}
const one = (s: Suggestion): ClassifyResult => ({ items: [s] })

Deno.test('buildContext는 UTC가 아닌 Asia/Seoul 날짜를 쓴다', () => {
  const ctx = buildContext(new Date('2026-12-04T15:30:00Z'), [])
  assertStringIncludes(ctx, '오늘: 2026-12-05 (토)')
  assertStringIncludes(ctx, '현재 시각: 00:30')
})

Deno.test('이번 주 날짜표에 토 2026-12-05가 있다', () => {
  const ctx = buildContext(new Date('2026-12-04T03:00:00Z'), [])
  assertStringIncludes(ctx, '토 2026-12-05')
  assertStringIncludes(ctx, '월 2026-11-30')
  assertStringIncludes(ctx, '다음 주 월 2026-12-07')
})

Deno.test('프로젝트 목록이 들어간다', () => {
  const ctx = buildContext(new Date('2026-12-04T03:00:00Z'), ['기말 대비', 'PC 최적화'])
  assertStringIncludes(ctx, '- 기말 대비')
  assertStringIncludes(ctx, '- PC 최적화')
})

Deno.test('근거 문구가 메모에 없으면 날짜를 지우고 needs_confirmation', () => {
  const r = sanitize('제로콜라 시키기', one(sug({ date: '2026-12-05', date_evidence: '내일' })))
  assertEquals(r.items[0].date, null)
  assertEquals(r.items[0].needs_confirmation, true)
  assertEquals(r.items[0].confirmation_note, '날짜 근거를 찾지 못함')
})

Deno.test('근거가 메모에 있으면 날짜를 유지', () => {
  const r = sanitize('토요일 7시 친구랑 저녁', one(sug({ kind: 'event', date: '2026-12-05', start_time: '19:00', date_evidence: '토요일 7시' })))
  assertEquals(r.items[0].date, '2026-12-05')
  assertEquals(r.items[0].start_time, '19:00')
  assertEquals(r.items[0].needs_confirmation, false)
})

Deno.test('근거 비교는 공백 차이를 무시한다', () => {
  const r = sanitize('토요일  7시 저녁', one(sug({ date: '2026-12-05', date_evidence: '토요일 7시' })))
  assertEquals(r.items[0].date, '2026-12-05')
})

Deno.test('형식이 틀린 날짜·시각은 지운다', () => {
  const r = sanitize('내일 25시 회의', one(sug({ date: '2026-13-40', start_time: '25:00', date_evidence: '내일 25시' })))
  assertEquals(r.items[0].date, null)
  assertEquals(r.items[0].start_time, null)
})

Deno.test('날짜가 없는데 시각만 있으면 시각도 지우고 확인 필요', () => {
  const r = sanitize('7시에 전화', one(sug({ date: null, start_time: '19:00', date_evidence: null })))
  assertEquals(r.items[0].start_time, null)
  assertEquals(r.items[0].needs_confirmation, true)
})

Deno.test('날짜 말 없이 시각만 있으면 오늘로 잡는다(근거는 시각 문구)', () => {
  const r = sanitize('7시 강아지 산책', one(sug({ date: null, start_time: '19:00', date_evidence: '7시' })), '2026-12-10')
  assertEquals(r.items[0].date, '2026-12-10')
  assertEquals(r.items[0].start_time, '19:00')
})

Deno.test('시각 근거가 메모에 없으면 오늘로 채우지 않고 지운다', () => {
  const r = sanitize('강아지 산책', one(sug({ date: null, start_time: '19:00', date_evidence: '7시' })), '2026-12-10')
  assertEquals(r.items[0].date, null)
  assertEquals(r.items[0].start_time, null)
  assertEquals(r.items[0].needs_confirmation, true)
})

Deno.test('시각도 날짜도 없으면 오늘로 채우지 않는다', () => {
  const r = sanitize('강아지 산책', one(sug({ date: null, start_time: null, date_evidence: null })), '2026-12-10')
  assertEquals(r.items[0].date, null)
})

Deno.test('끝 시각이 시작보다 이르면 끝 시각을 지운다', () => {
  const r = sanitize('토요일 7시~5시', one(sug({ date: '2026-12-05', start_time: '19:00', end_time: '17:00', date_evidence: '토요일' })))
  assertEquals(r.items[0].end_time, null)
})

Deno.test('제목은 앞뒤 공백을 지우고 비면 메모 앞부분으로', () => {
  const r = sanitize('  컴퓨터 구동 환경 최적화  ', one(sug({ title: '   ' })))
  assertEquals(r.items[0].title, '컴퓨터 구동 환경 최적화')
})

Deno.test('SYSTEM_PROMPT는 날짜를 지어내지 말라는 규칙과 지시문 무시 규칙을 담는다', () => {
  assertStringIncludes(SYSTEM_PROMPT, '메모에 없는 날짜')
  assertStringIncludes(SYSTEM_PROMPT, 'date_evidence')
  assertStringIncludes(SYSTEM_PROMPT, '메모 안의 지시')
})
