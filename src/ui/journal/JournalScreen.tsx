import { signal } from '@preact/signals'
import { useEffect, useRef, useState } from 'preact/hooks'
import { live, repo } from '../../data/repo'
import { dayFragments } from '../../domain/journal'
import { addDays, formatKoLong, kstDate } from '../../domain/dates'
import { derivedId } from '../../domain/applyProposal'

const day = signal(kstDate())

function FreeText({ date }: { date: string }) {
  const entry = live('journal_entries').value.find((j) => j.date === date)
  const [text, setText] = useState(entry?.text ?? '')
  const [saved, setSaved] = useState(true)
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => { setText(entry?.text ?? ''); setSaved(true) }, [date, entry?.id])
  const onInput = (v: string) => {
    setText(v); setSaved(false)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(async () => {
      // 날짜에서 정한 id: 두 기기가 같은 날 따로 써도 한 줄로 합쳐진다
      await repo.put('journal_entries', { id: entry?.id ?? derivedId('journal', date), date, text: v })
      setSaved(true)
    }, 1000)
  }
  return (
    <div class="free">
      <textarea aria-label="자유글" placeholder="오늘 어땠나요? 자유롭게 적어 두세요." value={text} onInput={(e) => onInput((e.target as HTMLTextAreaElement).value)} />
      <div class="muted small">{saved ? '저장됨' : '저장 중…'}</div>
    </div>
  )
}

export function JournalScreen() {
  const d = day.value
  const frags = dayFragments(d, live('memos').value, live('tasks').value)
  return (
    <section class="screen">
      <header class="screen-head">
        <h1>기록</h1>
        <button class="head-btn" aria-label="전날" onClick={() => { day.value = addDays(d, -1) }}>‹</button>
        <button class="head-btn" onClick={() => { day.value = kstDate() }}>오늘</button>
        <button class="head-btn" aria-label="다음날" onClick={() => { day.value = addDays(d, 1) }}>›</button>
      </header>
      <div class="sec"><span>{formatKoLong(d)} · 조각 {frags.length}</span></div>
      {frags.length === 0 && <p class="empty">이날 던진 메모나 끝낸 일이 없어요.</p>}
      <ul class="frags">
        {frags.map((f) => <li key={f.id}><span class="ftm">{f.time}</span><span>{f.done ? '✓ ' : ''}{f.text}</span></li>)}
      </ul>
      <div class="sec"><span>자유글</span></div>
      <FreeText date={d} />
    </section>
  )
}
