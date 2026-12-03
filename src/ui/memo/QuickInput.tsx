export function QuickInput() {
  return <form class="quick" onSubmit={(e) => e.preventDefault()}>
    <input aria-label="메모 입력" placeholder="＋ 생각나는 걸 던지세요 — Claude가 일정·할 일로 나눠 드려요" />
  </form>
}
