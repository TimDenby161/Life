/**
 * On iPhone a claude.ai link opens the Claude app, where artifacts don't fit the
 * screen; x-safari-https:// sends it to Safari instead (iOS 17+). Elsewhere the
 * link is left alone.
 */
export function inBrowser(href: string, userAgent = navigator.userAgent): string {
  const ios = /iPhone|iPad|iPod/.test(userAgent)
  return ios && href.startsWith('https://') ? `x-safari-${href}` : href
}

/** The next trip you're going on that has a plan page: linked from the foot of Home. */
export function nextTripPlan<T extends { ends_on: string; starts_on: string; confirmed: boolean; plan_url: string | null }>(trips: readonly T[], today: string): T | undefined {
  return trips.filter((t) => t.confirmed && t.plan_url && t.ends_on >= today).sort((a, b) => a.starts_on.localeCompare(b.starts_on))[0]
}
