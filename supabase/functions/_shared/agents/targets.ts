// Goals with a target (life_goals.measure): how far along each is, and whether
// that is quick enough. Pure, and shared by the Goals page and the morning steps.
import { daysBetween, type ISODate } from './dates.ts'

export type Measure = 'done' | 'number' | 'articles' | 'words_zh' | 'words_es' | 'weight' | 'sleep' | 'savings' | 'job'
export type Target = {
  measure: string | null
  start_value: number | null
  target_value: number | null
  current_value: number | null
  unit: string | null
  start_on: ISODate | null
  due_on: ISODate | null
}

/** open: a thing to do, not due yet. log: nothing recent to go on. waiting: the pot fills something else first. */
export type TargetStatus = 'done' | 'on_track' | 'behind' | 'open' | 'missed' | 'log' | 'soon' | 'waiting'
export type TargetProgress = {
  status: TargetStatus
  /** How much of the way, 0 to 100, rounded down so 100 only means done. */
  share: number
  /** What's needed each week from now to get there in time; null when done, late or not that sort. */
  perWeek: number | null
}

/** What each measure counts, as shown after a number. */
export const UNITS: Record<string, string> = { articles: 'articles', words_zh: 'Mandarin words', words_es: 'Spanish words', weight: 'kg' }

/** A few days behind the straight line is still on track. */
const GRACE_DAYS = 7
/** A weight older than this says nothing about now. */
export const WEIGHT_FRESH_DAYS = 7

/** Where a target stands. `now` is the count today: null when there's nothing recent to go on. */
export function progressOf(t: Target, now: number | null, today: ISODate): TargetProgress {
  if (t.measure === 'done') {
    if ((now ?? 0) >= 1) return { status: 'done', share: 100, perWeek: null }
    return { status: t.due_on && t.due_on < today ? 'missed' : 'open', share: 0, perWeek: null }
  }
  if (now === null || t.target_value === null) return { status: 'log', share: 0, perWeek: null }
  const target = t.target_value
  const start = t.start_value ?? (t.measure === 'weight' ? now : 0)
  // Weight goes down to its target; everything else goes up.
  const down = t.measure === 'weight' && start >= target
  if (down ? now <= target : now >= target) return { status: 'done', share: 100, perWeek: null }
  const part = target === start ? 0 : (now - start) / (target - start)
  const share = Math.min(99, Math.max(0, Math.floor(part * 100)))
  if (!t.start_on || !t.due_on) return { status: 'open', share, perWeek: null }
  if (today > t.due_on) return { status: 'missed', share, perWeek: null }
  const perWeek = (Math.abs(target - now) / Math.max(1, daysBetween(today < t.start_on ? t.start_on : today, t.due_on))) * 7
  if (today < t.start_on) return { status: 'soon', share, perWeek }
  const elapsed = (daysBetween(t.start_on, today) - GRACE_DAYS) / daysBetween(t.start_on, t.due_on)
  return { status: part >= elapsed ? 'on_track' : 'behind', share, perWeek }
}

/** Sleep: on track when more than half the last week's logged nights reached the hours. */
export function sleepProgress(nights: readonly number[], hours: number): TargetProgress & { good: number } {
  const good = nights.filter((n) => n >= hours).length
  if (!nights.length) return { status: 'log', share: 0, perWeek: null, good }
  return { status: good * 2 > nights.length ? 'on_track' : 'behind', share: Math.floor((good / nights.length) * 100), perWeek: null, good }
}

/**
 * A repeating job kept so many days a week: `days` are the days it was ticked in
 * the last seven, today included. Today only ever helps, as it isn't over; a
 * goal set this week is judged on the days it has had.
 */
export function jobProgress(days: readonly ISODate[], aWeek: number, startOn: ISODate | null, today: ISODate): TargetProgress & { ticked: number } {
  const ticked = new Set(days).size
  const share = Math.min(100, Math.floor((ticked / aWeek) * 100))
  if (startOn && startOn > today) return { status: 'soon', share, perWeek: null, ticked }
  const past = Math.min(6, startOn ? daysBetween(startOn, today) : 6)
  if (!past && !ticked) return { status: 'open', share, perWeek: null, ticked }
  return { status: ticked >= Math.floor((aWeek * past) / 7) ? 'on_track' : 'behind', share, perWeek: null, ticked }
}

/** Measures Claude may be told about: never health readings or account balances. */
const TOLD = ['done', 'number', 'words_zh', 'words_es']

/** A target in words for the morning steps; null for none, one already met, or one Claude isn't told about. */
export function targetText(t: Target, now: number | null, today: ISODate): string | null {
  if (!t.measure || !TOLD.includes(t.measure) || !t.due_on) return null
  const { status } = progressOf(t, now, today)
  if (status === 'done') return null
  if (t.measure === 'done') return `to be done by ${t.due_on}${status === 'missed' ? ', now late' : ''}`
  const word = status === 'missed' ? 'late' : status === 'behind' ? 'behind' : status === 'soon' ? `starts ${t.start_on}` : 'on track'
  return `${t.target_value} ${UNITS[t.measure] ?? t.unit ?? ''}`.trim() + ` by ${t.due_on}: ${now ?? 0} now, ${word}`
}
