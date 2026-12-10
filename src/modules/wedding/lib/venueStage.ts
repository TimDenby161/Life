import { formatMoney } from '@/lib/money'

/** How far along you are with a venue, in order. Matches the check on wedding_venues.stage. */
export const VENUE_STAGES = [
  { value: 'todo', label: 'To contact' },
  { value: 'emailed', label: 'Emailed' },
  { value: 'replied', label: 'Replied' },
  { value: 'quoted', label: 'Quote in' },
  { value: 'visit_booked', label: 'Visit booked' },
  { value: 'visited', label: 'Visited' },
  { value: 'shortlisted', label: 'Shortlisted' },
  { value: 'booked', label: 'Booked' },
  { value: 'ruled_out', label: 'Ruled out' },
] as const

export type VenueStage = (typeof VENUE_STAGES)[number]['value']

export const stageLabel = (stage: string) => VENUE_STAGES.find((s) => s.value === stage)?.label ?? stage

/** Booked and shortlisted first, then the furthest along, ruled-out last; ties keep their order. */
export function sortByStage<T extends { stage: string }>(venues: readonly T[]): T[] {
  const rank = (s: string) => {
    if (s === 'ruled_out') return -1
    const i = VENUE_STAGES.findIndex((x) => x.value === s)
    return i < 0 ? 0 : i
  }
  return venues.toSorted((a, b) => rank(b.stage) - rank(a.stage))
}

/** A guessed cost, short and marked as a guess: "~£17k", "~£11.5k", "~£800". */
export function estimateText(minor: number): string {
  const pounds = minor / 100
  if (pounds < 1000) return `~${formatMoney(minor, 'GBP', { hidePence: true })}`
  const k = Math.round(pounds / 100) / 10
  return `~£${Number.isInteger(k) ? k : k.toFixed(1)}k`
}
