import { useEffect, useRef, useState } from 'preact/hooks'
import { addMemo } from '../../data/actions'

/** 넓은 화면: 목록 맨 위 입력줄. 단축키 N으로 포커스. */
export function QuickInput() {
  const [text, setText] = useState('')
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName
      if (e.key.toLowerCase() === 'n' && !e.ctrlKey && !e.metaKey && !e.altKey && tag !== 'INPUT' && tag !== 'TEXTAREA') {
        e.preventDefault()
        ref.current?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  return (
    <form class="quick" onSubmit={async (e) => { e.preventDefault(); if (await addMemo(text)) setText('') }}>
      <input
        ref={ref}
        aria-label="메모 입력"
        placeholder="＋ 생각나는 걸 던지세요 — Claude가 일정·할 일로 나눠 드려요  (N)"
        value={text}
        onInput={(e) => setText((e.target as HTMLInputElement).value)}
      />
    </form>
  )
}
