import { describe, expect, it } from 'vitest'
import { progressOf, sleepProgress, type Target, targetText } from '../../../supabase/functions/_shared/agents/targets.ts'

const t = (o: Partial<Target>): Target => ({ measure: 'number', start_value: 0, target_value: 100, current_value: null, unit: null, start_on: '2027-01-01', due_on: '2027-04-11', ...o })

describe('progressOf', () => {
  it('follows a straight line, with a week to spare', () => {
    expect(progressOf(t({}), 50, '2027-02-20').status).toBe('on_track')
    expect(progressOf(t({}), 43, '2027-02-20').status).toBe('on_track')
    expect(progressOf(t({}), 42, '2027-02-20').status).toBe('behind')
  })
  it('says what each week needs from here', () => {
    expect(progressOf(t({}), 50, '2027-02-20').perWeek).toBeCloseTo(7)
    expect(progressOf(t({}), 0, '2026-12-01')).toEqual({ status: 'soon', share: 0, perWeek: 7 })
  })
  it('is done at the target, late after the date, and never 100% before', () => {
    expect(progressOf(t({}), 100, '2027-02-20')).toEqual({ status: 'done', share: 100, perWeek: null })
    expect(progressOf(t({}), 99.9, '2027-04-12')).toEqual({ status: 'missed', share: 99, perWeek: null })
  })
  it('counts weight downwards, holds it, and asks when nothing is logged', () => {
    const w = t({ measure: 'weight', start_value: 80, target_value: 70 })
    expect(progressOf(w, 75, '2027-02-20')).toMatchObject({ status: 'on_track', share: 50 })
    expect(progressOf(w, 81, '2027-02-20')).toMatchObject({ status: 'behind', share: 0 })
    expect(progressOf(w, 69, '2027-06-01').status).toBe('done')
    expect(progressOf(w, null, '2027-02-20').status).toBe('log')
  })
  it('has things to do by a date', () => {
    const d = t({ measure: 'done', target_value: null })
    expect([progressOf(d, null, '2027-04-11').status, progressOf(d, null, '2027-04-12').status, progressOf(d, 1, '2027-05-01').status]).toEqual(['open', 'missed', 'done'])
  })
})

describe('sleepProgress', () => {
  it('needs most of the logged nights', () => {
    expect(sleepProgress([8, 8.5, 6], 8)).toMatchObject({ status: 'on_track', good: 2 })
    expect(sleepProgress([8, 6], 8).status).toBe('behind')
    expect(sleepProgress([], 8).status).toBe('log')
  })
})

describe('targetText', () => {
  it('tells Claude the count, the date and the pace', () => {
    expect(targetText(t({ unit: 'kites sold' }), 10, '2027-02-20')).toBe('100 kites sold by 2027-04-11: 10 now, behind')
    expect(targetText(t({ measure: 'done', target_value: null }), 0, '2027-02-20')).toBe('to be done by 2027-04-11')
  })
  it('never tells it about health, savings or what is finished', () => {
    for (const measure of ['weight', 'sleep', 'savings', null]) expect(targetText(t({ measure }), 10, '2027-02-20')).toBeNull()
    expect(targetText(t({}), 100, '2027-02-20')).toBeNull()
  })
})
