import { todayISO } from '@/lib/dates'
import type { CalendarIntegration } from '@/modules/calendar/api'
import type { CalendarEvent } from '@/modules/calendar/lib/grid'

/**
 * What's left of today in my calendar: my calendars and shared ones that the
 * agents plan around (so not Birthdays), live, without anything already over.
 */
export function upcomingToday(events: CalendarEvent[], integrations: CalendarIntegration[], me: string, now: Date): CalendarEvent[] {
  const mine = new Set(integrations.filter((i) => i.use_for_agents && (i.owner_id === null || i.owner_id === me)).map((i) => i.id))
  const today = todayISO(now)
  return events
    .filter((e) => mine.has(e.calendarId) && (e.allDay ? e.start <= today && today < e.end : new Date(e.end) > now))
    .sort((a, b) => Number(b.allDay) - Number(a.allDay) || a.start.localeCompare(b.start))
}
