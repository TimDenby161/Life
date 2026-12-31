import { type ISODate, toISODate } from '@/lib/dates'
import { type Language, LANGUAGE_IDS, LANGUAGES } from '@/modules/languages/lib/languages'
import type { OccurrenceWithTask } from '@/modules/tasks/api'
import type { StepRow } from '../api'

/**
 * One person's steps: theirs and the ones for you both, for today. Before this
 * morning's have come, what was left from the last day that had any.
 */
export function stepsFor(rows: readonly StepRow[], person: string, today: ISODate): { day: ISODate; steps: StepRow[]; cleared: boolean } {
  const mine = rows.filter((s) => (s.owner_id === null || s.owner_id === person) && s.day <= today)
  const day = mine.reduce((latest, s) => (s.day > latest ? s.day : latest), '')
  const steps = mine
    .filter((s) => s.day === day && (day === today ? s.status !== 'skipped' : s.status === 'open'))
    .sort((a, b) => a.sort_order - b.sort_order)
  // Cleared: today had steps, and every one was put off.
  return { day: day || today, steps, cleared: day === today && !steps.length }
}

/** The step as it's shown: the easier version once that's been chosen. */
export const shown = (s: StepRow) =>
  s.shorter && s.shorter_title ? { title: s.shorter_title, minutes: s.shorter_minutes ?? s.minutes } : { title: s.title, minutes: s.minutes }

/** The language of a languages step: it starts on that speaking practice, and finishing it ticks the step. */
export const speakingStep = (s: Pick<StepRow, 'area' | 'title'>): Language | null =>
  s.area === 'languages' ? (LANGUAGE_IDS.find((l) => LANGUAGES[l].jobPattern.test(s.title)) ?? null) : null

/** What to say when there's no trip to look forward to. */
export const greeting = (hour: number) => (hour < 12 ? 'Morning' : hour < 18 ? 'Afternoon' : 'Evening')

export const CHORES_A_DAY = 3

/**
 * Around the house: three repeating jobs a day that either of you could do, the
 * ones that come round most often first, then the longest due. Ones done today
 * stay (ticked) and count, so finishing one never brings in another. The jobs a
 * goal is kept by (first) come before all of them.
 */
export function choresToday(open: readonly OccurrenceWithTask[], done: readonly OccurrenceWithTask[], homeCategories: ReadonlySet<string>, today: ISODate, first: ReadonlySet<string> = new Set()): { id: string; title: string; done: boolean }[] {
  const household = (o: OccurrenceWithTask) =>
    o.task.recurrence !== null && !o.task.needs_both && (o.task.room_id !== null || (o.task.category_id !== null && homeCategories.has(o.task.category_id)))
  const goalFirst = (a: OccurrenceWithTask, b: OccurrenceWithTask) => Number(first.has(b.task_id)) - Number(first.has(a.task_id))
  const finished = done
    .filter((o) => household(o) && o.completed_at && toISODate(new Date(o.completed_at)) === today)
    .sort(goalFirst)
    // A goal's job keeps its place until it's done, however many others are.
    .slice(0, Math.max(0, CHORES_A_DAY - open.filter((o) => household(o) && first.has(o.task_id) && o.due_date !== null && o.due_date <= today).length))
  const due = open
    .filter((o) => household(o) && o.due_date !== null && o.due_date <= today)
    .sort((a, b) => goalFirst(a, b) || everyDays(a.task.recurrence) - everyDays(b.task.recurrence) || a.due_date!.localeCompare(b.due_date!) || a.task.title.localeCompare(b.task.title))
    .slice(0, CHORES_A_DAY - finished.length)
  return [...finished.map((o) => ({ id: o.id, title: o.task.title, done: true })), ...due.map((o) => ({ id: o.id, title: o.task.title, done: false }))]
}

const DAYS: Record<string, number> = { daily: 1, weekly: 7, monthly: 30, yearly: 365 }
/** Roughly how many days apart a repeating job comes round. */
function everyDays(recurrence: unknown): number {
  const r = (recurrence ?? {}) as { freq?: string; interval?: number }
  return (DAYS[r.freq ?? ''] ?? 30) * (r.interval ?? 1)
}
