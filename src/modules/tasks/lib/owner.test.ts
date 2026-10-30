import { describe, expect, it } from 'vitest'
import { inView, ownerOf, TOGETHER } from './owner'

const lists = [
  { id: 'joint', kind: 'joint' as const, owner_id: null },
  { id: 'rob-list', kind: 'personal' as const, owner_id: 'rob' },
]
const categories = [
  { id: 'c4', owner_id: 'rob' },
  { id: 'spanish', owner_id: null },
]

describe('ownerOf', () => {
  it('gives an owned category to its owner, whatever the list', () => {
    expect(ownerOf({ category_id: 'c4', list_id: 'joint' }, categories, lists)).toBe('rob')
  })
  it('gives a personal-list task to the list owner', () => {
    expect(ownerOf({ category_id: 'spanish', list_id: 'rob-list' }, categories, lists)).toBe('rob')
  })
  it('treats a joint-list task in a shared category as joint', () => {
    expect(ownerOf({ category_id: 'spanish', list_id: 'joint' }, categories, lists)).toBeNull()
    expect(ownerOf({ category_id: null, list_id: 'joint' }, categories, lists)).toBeNull()
  })
})

describe('inView', () => {
  const see = (task: { category_id: string | null; list_id: string; needs_both?: boolean }) =>
    ['rob', 'nina', TOGETHER].filter((view) => inView(task, view, categories, lists))

  it('shows a task only one of us does to that person', () => {
    expect(see({ category_id: 'c4', list_id: 'joint' })).toEqual(['rob'])
    expect(see({ category_id: null, list_id: 'rob-list' })).toEqual(['rob'])
  })
  it('shows a shared task to whichever of us could do it', () => {
    expect(see({ category_id: 'spanish', list_id: 'joint' })).toEqual(['rob', 'nina'])
  })
  it('keeps a task that takes both of us on Together alone', () => {
    expect(see({ category_id: 'spanish', list_id: 'joint', needs_both: true })).toEqual([TOGETHER])
  })
})
