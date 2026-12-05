import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
const localOnly = import.meta.env.VITE_LOCAL_ONLY === '1'

/** 서버 설정이 없거나 시험 모드(VITE_LOCAL_ONLY=1)면 null → 앱은 이 기기 안에서만 동작 */
export const supabase: SupabaseClient | null =
  !localOnly && url && key
    ? createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' } })
    : null
