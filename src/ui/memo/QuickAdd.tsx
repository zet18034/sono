import { signal } from '@preact/signals'
export const quickAddOpen = signal(false)
export function openQuickAdd() { quickAddOpen.value = true }
export function QuickAdd() {
  return quickAddOpen.value ? <div class="sheet-dim" onClick={() => (quickAddOpen.value = false)} /> : null
}
