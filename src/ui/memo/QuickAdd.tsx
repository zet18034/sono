import { signal } from '@preact/signals'
import { useEffect, useRef, useState } from 'preact/hooks'
import { addMemo } from '../../data/actions'

export const quickAddOpen = signal(false)
export function openQuickAdd() { quickAddOpen.value = true }
function close() {
  quickAddOpen.value = false
  if (location.hash.includes('new=1')) history.replaceState(null, '', location.hash.replace(/[?&]new=1/, ''))
}

/** 폰·태블릿: 아래에서 올라오는 메모 입력창 */
export function QuickAdd() {
  const [text, setText] = useState('')
  const ref = useRef<HTMLTextAreaElement>(null)
  useEffect(() => { if (quickAddOpen.value) ref.current?.focus() }, [quickAddOpen.value])
  if (!quickAddOpen.value) return null
  const send = async () => {
    if (!text.trim()) return
    await addMemo(text)
    setText('')
    close()
  }
  return (
    <>
      <div class="sheet-dim" onClick={close} />
      <form class="sheet" aria-label="새 메모" onSubmit={(e) => { e.preventDefault(); void send() }}>
        <textarea
          ref={ref}
          aria-label="메모 입력"
          rows={3}
          placeholder="생각나는 걸 던지세요"
          value={text}
          onInput={(e) => setText((e.target as HTMLTextAreaElement).value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); void send() } }}
        />
        <div class="sheet-tools">
          <span class="muted">Claude가 일정·할 일로 나눠 드려요</span>
          <button class="send" type="submit" aria-label="보내기" disabled={!text.trim()}>↑</button>
        </div>
      </form>
    </>
  )
}
