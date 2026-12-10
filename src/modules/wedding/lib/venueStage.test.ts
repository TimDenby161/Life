import { describe, expect, it } from 'vitest'
import { estimateText, sortByStage, stageLabel } from './venueStage'

describe('venue stages', () => {
  it('labels each stage, and passes an unknown one through', () => {
    expect(stageLabel('todo')).toBe('To contact')
    expect(stageLabel('quoted')).toBe('Quote in')
    expect(stageLabel('mystery')).toBe('mystery')
  })

  it('puts the furthest along first and ruled-out venues last, keeping order otherwise', () => {
    const rows = [
      { id: 'a', stage: 'todo' },
      { id: 'b', stage: 'ruled_out' },
      { id: 'c', stage: 'emailed' },
      { id: 'd', stage: 'todo' },
      { id: 'e', stage: 'booked' },
    ]
    expect(sortByStage(rows).map((r) => r.id)).toEqual(['e', 'c', 'a', 'd', 'b'])
  })
})

describe('estimateText', () => {
  it('rounds to the nearest hundred pounds in thousands, marked as a guess', () => {
    expect(estimateText(1_700_000)).toBe('~£17k')
    expect(estimateText(1_150_000)).toBe('~£11.5k')
    expect(estimateText(80_000)).toBe('~£800')
  })
})
