import { useState } from 'preact/hooks'
import { exportAll } from '../../data/exportJson'
import { seedDemo } from '../../data/demo'
import { authState, session, signOut, syncNow, syncState } from '../../data/session'

const SYNC_LABEL = { idle: '동기화됨', syncing: '동기화 중…', offline: '오프라인 — 연결되면 올려요', error: '동기화 실패 — 잠시 뒤 다시 시도' } as const

export function MoreScreen() {
  const [msg, setMsg] = useState('')
  const signedIn = authState.value === 'signed-in'
  const download = async () => {
    const blob = await exportAll()
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `sono-backup-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(a.href)
  }
  return (
    <section class="screen">
      <header class="screen-head"><h1>더보기</h1></header>
      <div class="more-list">
        {signedIn ? (
          <>
            <div class="more-row"><b>계정</b><span class="muted">{session.value?.user.email}</span></div>
            <button class="more-row" onClick={() => syncNow()}><b>동기화</b><span class="muted"><span class={`sync-dot ${syncState.value}`} />{SYNC_LABEL[syncState.value]}</span></button>
          </>
        ) : (
          <div class="more-row"><b>서버 연결</b><span class="muted">없음 — 이 기기 안에만 저장돼요</span></div>
        )}
        <button class="more-row" onClick={download}><b>백업 내려받기</b><span class="muted">JSON 파일</span></button>
        {!signedIn && (
          <button class="more-row" onClick={async () => { const n = await seedDemo(); setMsg(n ? `예시 ${n}개를 넣었어요` : '이미 데이터가 있어 넣지 않았어요') }}>
            <b>예시 데이터 넣기</b><span class="muted">비어 있을 때만 · 화면 둘러보기용</span>
          </button>
        )}
        {msg && <p class="muted small">{msg}</p>}
        <div class="more-row"><b>단축키 (PC)</b><span class="muted">N 새 메모 · Esc 상세 닫기</span></div>
        <div class="more-row"><b>버전</b><span class="muted">Sono 1판 개발 중</span></div>
        {signedIn && <button class="more-row danger-row" onClick={() => signOut()}><b>로그아웃</b><span class="muted">이 기기의 데이터는 지워지고 서버에는 남아요</span></button>}
      </div>
    </section>
  )
}
