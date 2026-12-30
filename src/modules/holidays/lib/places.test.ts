import { describe, expect, it } from 'vitest'
import { placeList, planYear } from './places'

const p = (name: string, area: string, year: number | null = null, done = false) => ({ name, area, year, done })
const all = [p('Moon', 'europe', 2027, true), p('Big hill', 'uk'), p('Old castle', 'uk', 2027), p('Pier', 'uk', 2026)]

describe('the bucket list', () => {
  it('stars for next year from November', () => {
    expect([planYear('2026-10-31'), planYear('2026-11-01'), planYear('2027-01-01')]).toEqual([2026, 2027, 2027])
  })
  it('shows a year or an area, still to do first', () => {
    expect(placeList(all, 'year', 2027)).toMatchObject({ rows: [{ name: 'Old castle' }, { name: 'Moon' }], done: 1 })
    expect(placeList(all, 'uk', 2027).rows).toHaveLength(3)
  })
  it('searches everywhere', () => {
    expect(placeList(all, 'uk', 2027, ' moo ').rows.map((x) => x.name)).toEqual(['Moon'])
  })
})
