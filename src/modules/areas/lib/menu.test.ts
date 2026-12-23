import { menuModules } from '@/modules/registry'
import { AREAS, toggleArea } from './areas'
import { menuFor } from './menu'

const ids = (areas: string[] | null) => {
  const m = menuFor(menuModules, areas)
  return { primary: m.primary.map((x) => x.id), interests: m.interests.map((x) => x.id), appPages: m.appPages.map((x) => x.id) }
}

describe('menuFor', () => {
  it('keeps the usual order until someone picks', () => {
    expect(ids(null).primary).toEqual(['home', 'meals', 'finances', 'wedding'])
    expect(ids([])).toEqual(ids(null))
  })

  it('puts the first three on the bar and the rest next, in their order', () => {
    const m = ids(['health', 'tasks', 'languages', 'people', 'calendar'])
    expect(m.primary).toEqual(['home', 'health', 'tasks', 'languages'])
    expect(m.interests.slice(0, 2)).toEqual(['people', 'calendar'])
  })

  it('fills the bar with the most popular when fewer than three are picked', () => {
    expect(ids(['wedding']).primary).toEqual(['home', 'wedding', 'tasks', 'calendar'])
  })

  it('shows every page exactly once, whatever is picked', () => {
    for (const picked of [null, ['wedding'], AREAS.map((a) => a.id), ['table-tennis', 'goals', 'jobs', 'gone']]) {
      const m = ids(picked)
      expect([...m.primary, ...m.interests, ...m.appPages].sort()).toEqual(menuModules.map((x) => x.id).sort())
    }
  })

  it('only offers areas that have a page', () => {
    for (const a of AREAS) expect(menuModules.some((m) => m.id === a.id), a.id).toBe(true)
  })
})

it('toggleArea adds at the end and closes the gap when one is taken out', () => {
  expect(toggleArea(['a', 'b'], 'c')).toEqual(['a', 'b', 'c'])
  expect(toggleArea(['a', 'b', 'c'], 'a')).toEqual(['b', 'c'])
})
