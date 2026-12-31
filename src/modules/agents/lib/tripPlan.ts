import { daysBetween } from '@/lib/dates'

/**
 * On iPhone a claude.ai link opens the Claude app, where artifacts don't fit the
 * screen; x-safari-https:// sends it to Safari instead (iOS 17+). Elsewhere the
 * link is left alone.
 */
export function inBrowser(href: string, userAgent = navigator.userAgent): string {
  const ios = /iPhone|iPad|iPod/.test(userAgent)
  return ios && href.startsWith('https://') ? `x-safari-${href}` : href
}

/** The next trip that's going ahead, for this person or both: the picture at the top of Home. Kept until it ends. */
export function nextTrip<T extends { ends_on: string; starts_on: string; confirmed: boolean; owner_id: string | null }>(trips: readonly T[], person: string, today: string): T | undefined {
  return trips
    .filter((t) => t.confirmed && t.ends_on >= today && (t.owner_id === null || t.owner_id === person))
    .sort((a, b) => a.starts_on.localeCompare(b.starts_on))[0]
}

/** How long until it starts, in words. */
export function tripCountdown(startsOn: string, today: string): string {
  const days = daysBetween(today, startsOn)
  return days <= 0 ? 'On now' : days === 1 ? 'Tomorrow' : `in ${days} days`
}
