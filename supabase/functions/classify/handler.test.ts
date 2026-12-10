import { assertEquals } from 'jsr:@std/assert@1'
import { handleClassify, DAILY_LIMIT, type Store, type AI } from './handler.ts'
import type { ClassifyResult } from '../_shared/classifySchema.ts'

const NOW = new Date('2026-12-04T03:00:00Z') // 한국 12/4 12:00

function store(over: Partial<Store> = {}): Store & { usage: number } {
  const s: Store & { usage: number } = {
    usage: 0,
    async getMemo(id: string) { return id === 'm1' ? { id: 'm1', text: '토요일 7시 친구랑 저녁' } : null },
    async projectNames() { return ['기말 대비'] },
    async bumpUsage(_day: string) { s.usage++; return s.usage },
    ...over,
  }
  return s
}

const okResult: ClassifyResult = { items: [{ kind: 'event', title: '친구 저녁', date: '2026-12-05', start_time: '19:00', end_time: null, project_name: null, new_project: false, steps: [], tags: [], priority: 0, needs_confirmation: false, confirmation_note: null, date_evidence: '토요일 7시' }] }
const ai = (r: { stop: string; parsed: ClassifyResult | null }): AI & { calls: string[] } => {
  const calls: string[] = []
  return { calls, async classify(_system, user) { calls.push(user); return r } }
}

Deno.test('정상: 재검사한 제안을 돌려준다', async () => {
  const a = ai({ stop: 'end_turn', parsed: okResult })
  const res = await handleClassify('m1', store(), a, NOW)
  assertEquals(res.status, 200)
  assertEquals((res.body as { items: unknown[] }).items.length, 1)
})

Deno.test('시각만 있는 메모는 한국 날짜 기준 오늘로(자정 넘은 00:30도 그날)', async () => {
  const walk: ClassifyResult = { items: [{ ...okResult.items[0], title: '강아지 산책', date: null, start_time: '07:00', date_evidence: '7시' }] }
  const st = store({ async getMemo() { return { id: 'm1', text: '7시 강아지 산책' } } })
  const res = await handleClassify('m1', st, ai({ stop: 'end_turn', parsed: walk }), new Date('2026-12-04T15:30:00Z')) // 한국 12/5 00:30
  const item = (res.body as ClassifyResult).items[0]
  assertEquals(item.date, '2026-12-05')
  assertEquals(item.start_time, '07:00')
})

Deno.test('맥락에 한국 날짜와 프로젝트 목록, 메모가 데이터로 들어간다', async () => {
  const a = ai({ stop: 'end_turn', parsed: okResult })
  await handleClassify('m1', store(), a, NOW)
  const u = a.calls[0]
  assertEquals(u.includes('오늘: 2026-12-04 (금)'), true)
  assertEquals(u.includes('- 기말 대비'), true)
  assertEquals(u.includes('<memo>\n토요일 7시 친구랑 저녁\n</memo>'), true)
})

Deno.test('남의 memo_id(또는 없는 메모)는 404, AI를 부르지 않는다', async () => {
  const a = ai({ stop: 'end_turn', parsed: okResult })
  const res = await handleClassify('other', store(), a, NOW)
  assertEquals(res.status, 404)
  assertEquals(a.calls.length, 0)
})

Deno.test(`${DAILY_LIMIT + 1}번째 호출은 429`, async () => {
  const s = store({ async bumpUsage() { return DAILY_LIMIT + 1 } })
  const a = ai({ stop: 'end_turn', parsed: okResult })
  const res = await handleClassify('m1', s, a, NOW)
  assertEquals(res.status, 429)
  assertEquals(a.calls.length, 0)
})

Deno.test('사용량은 한국 날짜로 센다', async () => {
  let day = ''
  const s = store({ async bumpUsage(d: string) { day = d; return 1 } })
  await handleClassify('m1', s, ai({ stop: 'end_turn', parsed: okResult }), new Date('2026-12-04T15:30:00Z'))
  assertEquals(day, '2026-12-05')
})

Deno.test('거절 응답이면 502', async () => {
  const res = await handleClassify('m1', store(), ai({ stop: 'refusal', parsed: null }), NOW)
  assertEquals(res.status, 502)
})

Deno.test('형식에 안 맞는 응답(parsed null)이면 502', async () => {
  const res = await handleClassify('m1', store(), ai({ stop: 'end_turn', parsed: null }), NOW)
  assertEquals(res.status, 502)
})

Deno.test('AI 호출이 던지면 502', async () => {
  const bad: AI = { async classify() { throw new Error('network') } }
  const res = await handleClassify('m1', store(), bad, NOW)
  assertEquals(res.status, 502)
})
