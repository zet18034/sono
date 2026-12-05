import { signal } from '@preact/signals'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import { runSync } from './sync'
import { supabaseRemote } from './supabaseRemote'
import { onLocalWrite } from './repo'
import { setClassifier, classifyMemo } from './actions'
import { db } from './localdb'
import { resetDb } from './localdb'
import type { SuggestionPayload } from '../domain/types'

export type AuthState = 'local' | 'loading' | 'signed-out' | 'signed-in'
export const authState = signal<AuthState>(supabase ? 'loading' : 'local')
export const session = signal<Session | null>(null)
export const authError = signal<string | null>(null)
export const syncState = signal<'idle' | 'syncing' | 'offline' | 'error'>('idle')

const LAST_USER = 'sono.lastUser'

export async function syncNow(): Promise<void> {
  if (!supabase || authState.value !== 'signed-in') return
  if (typeof navigator !== 'undefined' && !navigator.onLine) { syncState.value = 'offline'; return }
  syncState.value = 'syncing'
  try {
    await runSync(supabaseRemote(supabase))
    syncState.value = 'idle'
  } catch (e) {
    console.warn('sync failed', e)
    syncState.value = navigator.onLine ? 'error' : 'offline'
  }
}

let timer: number | undefined
function scheduleSync(ms = 1000) {
  window.clearTimeout(timer)
  timer = window.setTimeout(() => void syncNow(), ms)
}

async function onSignedIn(s: Session) {
  // 다른 계정으로 바뀌었으면 이 기기의 이전 데이터를 지운다(남의 데이터가 섞이지 않게)
  const prev = localStorage.getItem(LAST_USER)
  if (prev && prev !== s.user.id) await resetDb()
  localStorage.setItem(LAST_USER, s.user.id)
  session.value = s
  authState.value = 'signed-in'
  setClassifier({
    async classify(memo) {
      await syncNow() // 서버가 메모 주인을 확인하므로 먼저 올린다
      const { data, error } = await supabase!.functions.invoke('classify', { body: { memo_id: memo.id } })
      if (error) throw error
      return (data as { items: SuggestionPayload[] }).items
    },
  })
  await syncNow()
  await classifyPending()
}

/** 오프라인이거나 로그인 전에 던져 둔 메모를 차례로 분류 */
let pendingRun = false
export async function classifyPending() {
  if (pendingRun || authState.value !== 'signed-in' || !navigator.onLine) return
  pendingRun = true
  try {
    const memos = await db.memos.filter((m) => m.deleted_at === null && m.status === 'unclassified').toArray()
    for (const m of memos) await classifyMemo(m.id)
  } finally { pendingRun = false }
}

export function initSession() {
  if (!supabase) return
  // 허용 목록에 없는 계정 등으로 돌아온 오류
  const params = new URLSearchParams(location.search + '&' + location.hash.replace(/^#\/?[^?]*\??/, ''))
  const err = params.get('error_description')
  if (err) authError.value = /saving new user|초대/i.test(err) ? '초대된 계정만 쓸 수 있어요.' : `로그인 실패: ${err}`

  supabase.auth.onAuthStateChange((_event, s) => {
    if (s) void onSignedIn(s)
    else { session.value = null; authState.value = 'signed-out'; setClassifier(null) }
  })
  onLocalWrite(() => scheduleSync())
  window.addEventListener('online', () => { scheduleSync(0); void classifyPending() })
  window.setInterval(() => { if (document.visibilityState === 'visible') void syncNow() }, 30_000)
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') scheduleSync(0) })
}

export async function signInWithGoogle() {
  authError.value = null
  await supabase?.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + import.meta.env.BASE_URL } })
}

export async function signOut() {
  await syncNow()
  await supabase?.auth.signOut()
  await resetDb()
  localStorage.removeItem(LAST_USER)
}
