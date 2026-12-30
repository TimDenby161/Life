import { pageView } from '@/modules/agents/pageAgents'
import type { OccurrenceWithTask } from '@/modules/tasks/api'
import type { StepRow } from '../api'
import { choresToday, shown, speakingStep, stepsFor } from './home'

const TODAY = '2026-12-29'
const step = (id: string, over: Partial<StepRow> = {}) =>
  ({ id, owner_id: 'rob', day: TODAY, status: 'open', sort_order: 0, title: 'Title', minutes: 15, shorter: false, shorter_title: null, shorter_minutes: null, ...over }) as StepRow

describe('steps on Home', () => {
  it('shows mine and the ones for both, in order, without the ones put off', () => {
    const rows = [step('b', { sort_order: 2, owner_id: null }), step('a', { sort_order: 1, status: 'done' }), step('c', { status: 'skipped' }), step('d', { owner_id: 'nina' })]
    expect(stepsFor(rows, 'rob', TODAY).steps.map((s) => s.id)).toEqual(['a', 'b'])
  })
  it('keeps what was left from the last day until today’s come', () => {
    const rows = [step('x', { day: '2026-12-28' }), step('y', { day: '2026-12-28', status: 'done' }), step('z', { day: '2026-12-27' })]
    expect(stepsFor(rows, 'rob', TODAY)).toMatchObject({ day: '2026-12-28', steps: [{ id: 'x' }], cleared: false })
    expect(stepsFor([...rows, step('n')], 'rob', TODAY).steps.map((s) => s.id)).toEqual(['n'])
  })
  it('knows the difference between everything put off and nothing yet', () => {
    expect(stepsFor([step('a', { status: 'skipped' })], 'rob', TODAY).cleared).toBe(true)
    expect(stepsFor([], 'rob', TODAY).cleared).toBe(false)
  })
  it('knows which language a step is for', () => {
    expect(speakingStep({ area: 'languages', title: 'Do today’s Mandarin speaking practice' })).toBe('zh')
    expect(speakingStep({ area: 'languages', title: 'Do today’s Spanish speaking practice' })).toBe('es')
    expect(speakingStep({ area: 'holidays', title: 'Pick a Chinese city' })).toBeNull()
  })
  it('swaps in the shorter version once chosen', () => {
    const s = step('a', { shorter_title: 'Easy', shorter_minutes: 5 })
    expect(shown(s)).toEqual({ title: 'Title', minutes: 15 })
    expect(shown({ ...s, shorter: true })).toEqual({ title: 'Easy', minutes: 5 })
  })
})

describe('around the house', () => {
  const job = (id: string, over: Record<string, unknown> = {}, task: Record<string, unknown> = {}) =>
    ({ id, task_id: id, due_date: '2026-12-01', completed_at: null, ...over, task: { title: id, recurrence: { freq: 'monthly' }, needs_both: false, room_id: 'kitchen', category_id: null, ...task } }) as unknown as OccurrenceWithTask
  const open = [
    job('oven'), job('sides', { due_date: '2026-12-20' }, { recurrence: { freq: 'daily' } }), job('hall', {}, { recurrence: { freq: 'weekly' } }), job('fridge', { due_date: '2026-12-02' }),
    job('later', { due_date: '2027-01-02' }), job('one-off', {}, { recurrence: null }), job('squats', {}, { room_id: null }),
  ]
  it('is three due repeating jobs, the most frequent first', () => {
    expect(choresToday(open, [], new Set(), TODAY).map((c) => c.id)).toEqual(['sides', 'hall', 'oven'])
  })
  it('puts the job a goal is kept by first, and keeps its place until it is done', () => {
    expect(choresToday(open, [], new Set(), TODAY, new Set(['oven']))[0]).toMatchObject({ id: 'oven', done: false })
    const done = ['a', 'b', 'c'].map((id) => job(id, { completed_at: `${TODAY}T10:00:00Z` }, { recurrence: { freq: 'daily' } }))
    expect(choresToday(open, done, new Set(), TODAY, new Set(['oven'])).map((c) => c.id)).toEqual(['a', 'b', 'oven'])
  })
  it('never brings in another when one is done', () => {
    const done = job('sides', { completed_at: `${TODAY}T10:00:00Z` }, { recurrence: { freq: 'daily' } })
    expect(choresToday(open.filter((o) => o.id !== 'sides'), [done], new Set(), TODAY).map((c) => [c.id, c.done])).toEqual([['sides', true], ['hall', false], ['oven', false]])
  })
})

it('keeps a tick link from the email on Home', () => {
  expect(pageView('/', '/', new URLSearchParams('done=abc'))).toBe('agent')
  expect(pageView('/languages', '/languages', new URLSearchParams('done=abc'))).toBe('details')
})
