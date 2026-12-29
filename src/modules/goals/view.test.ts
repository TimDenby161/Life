import { describe, expect, it } from 'vitest'
import type { GoalRow } from './api'
import { savingsView, targetView } from './view'

const items = [
  { id: 'a', target_minor: 100_00, target_date: '2027-03-01' },
  { id: 'b', target_minor: 500_00, target_date: '2027-07-01' },
]
const goal = (o: Partial<GoalRow>) => ({ measure: 'articles', start_value: 0, target_value: 104, current_value: null, unit: null, start_on: '2027-01-01', due_on: '2027-12-31', ...o }) as GoalRow

describe('savingsView', () => {
  it('needs what the pot fills first as well', () => {
    expect(savingsView({ items, balance: 40_00, id: 'a' }, '2027-01-01')).toMatchObject({ status: 'open', share: 40 })
    const b = savingsView({ items, balance: 40_00, id: 'b' }, '2027-01-01')
    expect(b).toMatchObject({ status: 'waiting', share: 0 })
    expect(b?.detail).toContain('£0 of £500 · £95 a month needed')
  })
  it('is done when covered, and nothing when it has gone from the pot', () => {
    expect(savingsView({ items, balance: 600_00, id: 'b' }, '2027-01-01')).toMatchObject({ status: 'done', share: 100 })
    expect(savingsView({ items, balance: 0, id: 'x' }, '2027-01-01')).toBeNull()
  })
})

describe('targetView', () => {
  it('says how many and what each week needs', () => {
    expect(targetView(goal({}), { now: 0 }, '2027-01-01')?.detail).toMatch(/^0 of 104 articles · 2 a week needed · by /)
  })
  it('asks for a reading when nothing is logged', () => {
    expect(targetView(goal({ measure: 'sleep', target_value: 7 }), { now: null, nights: [] }, '2027-01-01')).toMatchObject({ status: 'log', detail: 'No nights logged this week' })
    expect(targetView(goal({ measure: 'weight', target_value: 70 }), { now: null }, '2027-01-01')?.detail).toMatch(/^No weigh-in this week, aiming for 70 kg/)
  })
})
