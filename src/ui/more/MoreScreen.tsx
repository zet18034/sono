import { useState } from 'preact/hooks'
import { exportAll } from '../../data/exportJson'
import { seedDemo } from '../../data/demo'
import { hasClassifier } from '../../data/actions'

export function MoreScreen() {
  const [msg, setMsg] = useState('')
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
        <div class="more-row"><b>서버 연결</b><span class="muted">{hasClassifier() ? '연결됨' : '아직 없음 — 이 기기 안에만 저장돼요'}</span></div>
        <button class="more-row" onClick={download}><b>백업 내려받기</b><span class="muted">JSON 파일</span></button>
        <button class="more-row" onClick={async () => { const n = await seedDemo(); setMsg(n ? `예시 ${n}개를 넣었어요` : '이미 데이터가 있어 넣지 않았어요') }}>
          <b>예시 데이터 넣기</b><span class="muted">비어 있을 때만 · 화면 둘러보기용</span>
        </button>
        {msg && <p class="muted small">{msg}</p>}
        <div class="more-row"><b>단축키 (PC)</b><span class="muted">N 새 메모</span></div>
        <div class="more-row"><b>버전</b><span class="muted">Sono 1판 개발 중</span></div>
      </div>
    </section>
  )
}
