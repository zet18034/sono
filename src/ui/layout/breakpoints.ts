import { signal } from '@preact/signals'

/** 화면 폭 기준값 — 이 값만 쓴다(계획 Global Constraints). */
export const BP = { tablet: 768, wide: 1200 } as const

export type Layout = 'phone' | 'tablet' | 'wide'

export function layoutFor(width: number): Layout {
  if (width >= BP.wide) return 'wide'
  if (width >= BP.tablet) return 'tablet'
  return 'phone'
}

export const layout = signal<Layout>(typeof window === 'undefined' ? 'phone' : layoutFor(window.innerWidth))

if (typeof window !== 'undefined') {
  window.addEventListener('resize', () => {
    const next = layoutFor(window.innerWidth)
    if (next !== layout.value) layout.value = next
  })
}
