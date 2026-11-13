import type { CalendarEvent } from '@/modules/calendar/lib/grid'
import { isAway, type CalEvent } from '../../../../supabase/functions/_shared/agents/calendar.ts'
import { awayToday, freeMinutesToday, withoutWork, workMinutesToday } from './away'

const TODAY = '2026-11-07'
const calendars = [{ id: 'rob', owner_id: 'rob' }, { id: 'nina', owner_id: 'nina' }, { id: 'shared', owner_id: null }]
const ev = (calendarId: string, start: string, end: string, allDay = false) => ({ id: start, calendarId, title: 'x', start, end, allDay }) as CalendarEvent

describe('away today (app)', () => {
  it('counts an all-day event or one of four hours or more in my own calendar', () => {
    expect(awayToday([ev('rob', '2026-11-07T09:00:00Z', '2026-11-07T17:00:00Z')], calendars, 'rob', TODAY)).toBe(true) // SBL
    expect(awayToday([ev('nina', '2026-11-05', '2026-11-12', true)], calendars, 'nina', TODAY)).toBe(true) // America
    expect(awayToday([ev('rob', '2026-11-07T10:00:00Z', '2026-11-07T11:00:00Z')], calendars, 'rob', TODAY)).toBe(false)
  })

  it('ignores shared calendars and the other person’s', () => {
    expect(awayToday([ev('shared', '2026-11-07', '2026-11-08', true)], calendars, 'rob', TODAY)).toBe(false)
    expect(awayToday([ev('nina', '2026-11-07', '2026-11-08', true)], calendars, 'rob', TODAY)).toBe(false)
  })

  it('ignores an all-day event that has ended', () => {
    expect(awayToday([ev('rob', '2026-11-05', '2026-11-07', true)], calendars, 'rob', TODAY)).toBe(false)
  })
})

describe('away today (agents)', () => {
  const cal = (owner_id: string | null, start: string, end: string, allDay = false): CalEvent => ({ owner_id, title: 'x', start, end, allDay })
  it('uses the same rule', () => {
    expect(isAway([cal('rob', '2026-11-07T09:00:00Z', '2026-11-07T17:00:00Z')], 'rob', TODAY, 'Europe/London')).toBe(true)
    expect(isAway([cal('rob', '2026-11-07T09:00:00Z', '2026-11-07T10:00:00Z')], 'rob', TODAY, 'Europe/London')).toBe(false)
    expect(isAway([cal(null, '2026-11-07', '2026-11-08', true)], 'rob', TODAY, 'Europe/London')).toBe(false)
    expect(isAway([cal('rob', '2026-11-07', '2026-11-08', true)], 'rob', TODAY, 'Europe/London')).toBe(true)
  })
})

describe('free time today (app)', () => {
  const at = (hhmm: string) => new Date(`${TODAY}T${hhmm}:00`)
  const work = { ...ev('rob', at('09:00').toISOString(), at('17:30').toISOString()), title: 'Work' } as CalendarEvent

  it('is the time to 10pm less my own and shared events, and work never means away', () => {
    const shared = ev('shared', at('19:00').toISOString(), at('20:00').toISOString())
    expect(freeMinutesToday([work, shared], calendars, ['rob'], TODAY, at('06:00'))).toBe(15 * 60 - 510 - 60)
    expect(freeMinutesToday([work], calendars, ['nina'], TODAY, at('20:00'))).toBe(120)
    expect(awayToday([work], calendars, 'rob', TODAY)).toBe(false)
  })

  it('needs both free for Together', () => {
    const nina = ev('nina', at('18:00').toISOString(), at('21:00').toISOString())
    expect(freeMinutesToday([work, nina], calendars, ['rob', 'nina'], TODAY, at('17:00'))).toBe(30 + 60)
  })
})

describe('travel time (app)', () => {
  it('blocks the journey both sides of my own matching events', () => {
    const at = (hhmm: string) => new Date(`${TODAY}T${hhmm}:00`)
    const padel = { ...ev('rob', at('19:00').toISOString(), at('20:30').toISOString()), title: 'Padel' } as CalendarEvent
    const rules = (p: string) => (p === 'rob' ? [{ word: 'padel', minutes: 60 }] : [])
    expect(freeMinutesToday([padel], calendars, ['rob'], TODAY, at('17:00'), rules)).toBe(60 + 30)
  })
})

describe('hidden events (app)', () => {
  it('count as busy and work time but never as away', () => {
    const at = (hhmm: string) => new Date(`${TODAY}T${hhmm}:00`)
    const work = { ...ev('rob', at('09:00').toISOString(), at('17:30').toISOString()), title: 'Work', hidden: true } as CalendarEvent
    const dayOut = { ...ev('rob', at('08:00').toISOString(), at('18:00').toISOString()), title: 'Private', hidden: true } as CalendarEvent
    expect(workMinutesToday([work], calendars, 'rob', TODAY, at('14:00'))).toBe(210)
    expect(freeMinutesToday([work], calendars, ['rob'], TODAY, at('14:00'))).toBe(8 * 60 - 210)
    expect(awayToday([dayOut], calendars, 'rob', TODAY)).toBe(false)
  })
})

describe('off work today', () => {
  const at = (hhmm: string) => new Date(`${TODAY}T${hhmm}:00`)
  const timed = (calendarId: string, title: string) => ({ ...ev(calendarId, at('09:00').toISOString(), at('17:00').toISOString()), title }) as CalendarEvent

  it('frees my work hours but keeps everything else, and Nina’s work', () => {
    const mine = timed('rob', 'Work')
    const dentist = { ...timed('rob', 'Dentist'), id: 'dentist' } as CalendarEvent
    const hers = timed('nina', 'Work')
    const events = [mine, dentist, hers]
    expect(withoutWork(events, calendars, 'rob')).toEqual([dentist, hers])
    const noon = at('12:00')
    expect(freeMinutesToday(withoutWork([mine], calendars, 'rob'), calendars, ['rob'], TODAY, noon)).toBe(freeMinutesToday([], calendars, ['rob'], TODAY, noon))
    expect(workMinutesToday(withoutWork([mine], calendars, 'rob'), calendars, 'rob', TODAY, noon)).toBe(0)
  })
})
