// Supabase Edge Function: POST /functions/v1/classify  { memo_id }
// 사용자 로그인 토큰 필요. 메모를 읽어 Claude Haiku로 분류하고, 재검사한 제안을 돌려준다(DB에 넣지 않음 — 앱이 저장·동기화).
import Anthropic from 'npm:@anthropic-ai/sdk'
import { zodOutputFormat } from 'npm:@anthropic-ai/sdk/helpers/zod'
import { createClient } from 'npm:@supabase/supabase-js@2'
import { ClassifyResultSchema } from '../_shared/classifySchema.ts'
import { handleClassify, type AI, type Store } from './handler.ts'

const ORIGINS = ['https://zet18034.github.io', 'http://localhost:5173']
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const anthropic = new Anthropic({ apiKey: Deno.env.get('ANTHROPIC_API_KEY') })

const ai: AI = {
  async classify(system, user) {
    const r = await anthropic.messages.parse({
      model: 'claude-haiku-5-5',
      max_tokens: 4000,
      system,
      messages: [{ role: 'user', content: user }],
      output_config: { effort: 'low', format: zodOutputFormat(ClassifyResultSchema) },
    })
    return { stop: r.stop_reason ?? '', parsed: r.parsed_output ?? null }
  },
}

Deno.serve(async (req) => {
  const origin = req.headers.get('Origin') ?? ''
  const cors = {
    'Access-Control-Allow-Origin': ORIGINS.includes(origin) ? origin : ORIGINS[0],
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  }
  const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json(405, { error: 'method' })

  const auth = req.headers.get('Authorization')
  if (!auth?.startsWith('Bearer ')) return json(401, { error: 'unauthorized' })

  const url = Deno.env.get('SUPABASE_URL')!
  const anon = Deno.env.get('SUPABASE_ANON_KEY') ?? Deno.env.get('SUPABASE_PUBLISHABLE_KEY')!
  const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  const userClient = createClient(url, anon, { global: { headers: { Authorization: auth } }, auth: { persistSession: false } })
  const { data: userData } = await userClient.auth.getUser(auth.slice(7))
  const user = userData?.user
  if (!user) return json(401, { error: 'unauthorized' })

  const body = await req.json().catch(() => null) as { memo_id?: unknown } | null
  const memoId = typeof body?.memo_id === 'string' && UUID_RE.test(body.memo_id) ? body.memo_id : null
  if (!memoId) return json(400, { error: 'bad_request' })

  const admin = createClient(url, service, { auth: { persistSession: false } })
  const store: Store = {
    async getMemo(id) {
      const { data } = await userClient.from('memos').select('id, text').eq('id', id).is('deleted_at', null).maybeSingle()
      return data
    },
    async projectNames() {
      const { data } = await userClient.from('projects').select('name').is('deleted_at', null).order('sort')
      return (data ?? []).map((p: { name: string }) => p.name)
    },
    async bumpUsage(day) {
      const { data, error } = await admin.rpc('bump_classify_usage', { p_user: user.id, p_day: day })
      if (error) throw error
      return data as number
    },
  }

  const res = await handleClassify(memoId, store, ai)
  return json(res.status, res.body)
})
