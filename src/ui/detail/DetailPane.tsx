export function DetailPane({ mode }: { mode: 'column' | 'slide' | 'full' }) {
  return mode === 'column' ? <aside class="detail detail-empty" aria-label="상세"><p>할 일을 고르면 여기에 자세히 보여요</p></aside> : null
}
