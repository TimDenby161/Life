import type { ISODate } from '@/lib/dates'

export const PLACE_AREAS = [
  { key: 'london', label: 'London' },
  { key: 'uk', label: 'UK and Ireland' },
  { key: 'grounds', label: 'Football grounds' },
  { key: 'europe', label: 'Europe' },
  { key: 'africa', label: 'Africa' },
  { key: 'asia', label: 'Asia and Middle East' },
  { key: 'north_america', label: 'North and Central America' },
  { key: 'south_america', label: 'South America' },
  { key: 'oceania', label: 'Oceania' },
  { key: 'antarctica', label: 'Antarctica' },
] as const

export type PlaceLike = { name: string; area: string; year: number | null; done: boolean }

/** The year a star means: this one, or from November the next. */
export const planYear = (today: ISODate) => Number(today.slice(0, 4)) + (Number(today.slice(5, 7)) >= 11 ? 1 : 0)

/** The rows for a filter ('year' = starred for that year, or an area), still to do first, and how many are done. */
export function placeList<T extends PlaceLike>(places: readonly T[], filter: string, year: number, search = ''): { rows: T[]; done: number } {
  const text = search.trim().toLowerCase()
  const rows = places.filter((p) => (text ? p.name.toLowerCase().includes(text) : filter === 'year' ? p.year === year : p.area === filter))
  return { rows: rows.toSorted((a, b) => Number(a.done) - Number(b.done)), done: rows.filter((p) => p.done).length }
}
