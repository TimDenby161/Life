// How a goal with a target reads on the page. Pure: the counts come from useTargets.
import { type ISODate, formatDayInline } from '@/lib/dates'
import { formatMoney } from '@/lib/money'
import { jobProgress, progressOf, sleepProgress, type TargetProgress, type TargetStatus, UNITS } from '../../../supabase/functions/_shared/agents/targets.ts'
import { fundPot, type PotItem } from '@/modules/finances/lib/pots'
import type { GoalRow } from './api'

export type TargetView = { status: TargetStatus; share: number; detail: string }

/** What's logged that targets count, already narrowed to the goal's owner. */
export type Counts = {
  /** Null when there's nothing recent. */
  now: number | null
  nights?: number[]
  /** The days in the last seven a repeating job was ticked. */
  days?: ISODate[]
  pot?: { items: (PotItem & { target_date: ISODate | null })[]; balance: number; id: string }
}

const n = (value: number) => new Intl.NumberFormat('en-GB', { maximumFractionDigits: 1 }).format(value)
const pace = (p: TargetProgress, weight: boolean) => {
  if (p.perWeek === null) return null
  if (weight) return `${n(p.perWeek)} kg a week to go`
  if (p.perWeek < 1) return `about ${Math.max(1, Math.ceil(p.perWeek * (52 / 12)))} a month needed`
  return `${Math.ceil(p.perWeek)} a week needed`
}

/** What each month needs so an item, and everything the pot fills before it, is covered by its date. */
export function savingsView({ items, balance, id }: NonNullable<Counts['pot']>, today: ISODate): TargetView | null {
  const at = items.findIndex((i) => i.id === id)
  if (at < 0) return null
  const funded = fundPot(balance, items.slice(0, at + 1))
  const item = funded.items[at]
  const money = (minor: number) => formatMoney(minor, 'GBP', { hidePence: true })
  const share = Math.min(item.funded >= item.target_minor ? 100 : 99, Math.floor((item.funded / item.target_minor) * 100))
  const months = item.target_date ? Math.max(1, (Date.parse(item.target_date) - Date.parse(today)) / (86_400_000 * 30.44)) : null
  const parts = [`${money(item.funded)} of ${money(item.target_minor)}`]
  if (funded.shortfall && months) parts.push(`${money(Math.ceil(funded.shortfall / months / 100) * 100)} a month needed`)
  if (item.target_date) parts.push(`by ${formatDayInline(item.target_date)}`)
  const waiting = funded.items.slice(0, at).some((i) => i.status !== 'funded')
  const status = item.status === 'funded' ? 'done' : item.target_date && item.target_date < today ? 'missed' : waiting ? 'waiting' : 'open'
  return { status, share, detail: parts.join(' · ') }
}

export function targetView(goal: GoalRow, counts: Counts, today: ISODate): TargetView | null {
  if (!goal.measure) return null
  if (goal.measure === 'savings') return counts.pot ? savingsView(counts.pot, today) : null
  if (goal.measure === 'sleep') {
    const nights = counts.nights ?? []
    const p = sleepProgress(nights, goal.target_value!)
    return { ...p, detail: nights.length ? `${n(goal.target_value!)} hours on ${p.good} of the last ${nights.length} nights logged` : 'No nights logged this week' }
  }
  if (goal.measure === 'job') {
    if (!goal.task_id) return { status: 'log', share: 0, detail: 'Its job has gone. Choose another' }
    const p = jobProgress(counts.days ?? [], goal.target_value!, goal.start_on, today)
    return { ...p, detail: `${p.ticked} of the last 7 days, aiming for ${n(goal.target_value!)}` }
  }
  const p = progressOf(goal, counts.now, today)
  const by = goal.due_on ? `${p.status === 'missed' ? 'was due' : 'by'} ${formatDayInline(goal.due_on)}` : null
  if (goal.measure === 'done') return { ...p, detail: by ?? '' }
  const weight = goal.measure === 'weight'
  const unit = UNITS[goal.measure] ?? goal.unit ?? ''
  const count = counts.now === null ? `${weight ? 'No weigh-in this week, aiming' : 'Aiming'} for ${n(goal.target_value!)} ${unit}` : weight ? `${n(counts.now)} kg, aiming for ${n(goal.target_value!)}` : `${n(counts.now)} of ${n(goal.target_value!)} ${unit}`
  return { ...p, detail: [count.trim(), pace(p, weight), by].filter(Boolean).join(' · ') }
}

export const STATUS: Record<TargetStatus, { label: string; tone: 'neutral' | 'success' | 'warning' | 'danger' }> = {
  done: { label: 'Done', tone: 'success' },
  on_track: { label: 'On track', tone: 'success' },
  behind: { label: 'Behind', tone: 'warning' },
  missed: { label: 'Late', tone: 'danger' },
  log: { label: 'Log it', tone: 'warning' },
  open: { label: 'To do', tone: 'neutral' },
  soon: { label: 'Not started', tone: 'neutral' },
  waiting: { label: 'Later', tone: 'neutral' },
}
