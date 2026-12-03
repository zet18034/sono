import type { CalEvent } from '../../domain/types'

export function EventRow({ event }: { event: CalEvent }) {
  return (
    <div class="ev">
      <span class="ev-bar" aria-hidden="true" />
      <span class="ev-tm">{event.all_day || !event.start_time ? '종일' : event.start_time}</span>
      <span class="ev-tt">{event.title}</span>
      {event.needs_confirmation && <span class="warn">⚠</span>}
    </div>
  )
}
