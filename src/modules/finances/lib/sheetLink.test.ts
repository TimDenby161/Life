import { planLinks, skipByDefault, suggestAccount } from './sheetLink'

const members = [
  { id: 'rob', display_name: 'Rob' },
  { id: 'nina', display_name: 'Nina' },
]
const row = (owner: string | null, institution: string, name: string, sectionKind: 'positive' | 'negative' | 'summary' | 'other' = 'positive') => ({
  owner,
  institution,
  name,
  sectionKind,
})

describe('suggestAccount', () => {
  it.each([
    [row('Rob', 'Examplebank', 'Current Account'), 'current', 'rob'],
    [row('Rob', 'Trading212', 'Personal'), 'investment', 'rob'],
    [row('Rob', 'Revolut', 'Saving'), 'savings', 'rob'],
    [row('Rob', 'Amex', 'BA', 'negative'), 'credit_card', 'rob'],
    [row('Nina', 'FreeTrade', 'Stocks & Shares ISA'), 'investment', 'nina'],
    [row('Joint', 'Revolut', 'Holiday'), 'savings', null],
    [row(null, 'Examplelife', 'Nina Pension', 'other'), 'pension', 'nina'],
    [row(null, 'NINA', 'LISA', 'other'), 'investment', 'nina'],
    [row(null, 'Homebank', 'Mortgage', 'other'), 'mortgage', null],
    [row(null, '', 'House', 'summary'), 'property', null],
    [row('Joint', 'Ford', 'Car'), 'vehicle', null],
  ])('%o', (r, type, owner) => {
    const s = suggestAccount(r, members)
    expect(s.account_type).toBe(type)
    expect(s.owner_id).toBe(owner)
    expect(s.ownership).toBe(owner ? 'personal' : 'joint')
  })

  it('names accounts after institution and account', () => {
    expect(suggestAccount(row('Rob', 'Monzo', 'Main'), members)).toMatchObject({ name: 'Monzo Main', institution: 'Monzo' })
    expect(suggestAccount(row(null, '', 'House', 'summary'), members)).toMatchObject({ name: 'House', institution: null })
  })
})

describe('skipByDefault', () => {
  it('skips summary totals but not the house', () => {
    expect(skipByDefault({ key: 'summary||rob total', name: 'Rob Total', sectionKind: 'summary' }, [])).toBe(true)
    expect(skipByDefault({ key: 'summary||house', name: 'House', sectionKind: 'summary' }, [])).toBe(false)
  })

  it('follows the sheet arithmetic for account rows', () => {
    expect(skipByDefault({ key: 'a', name: 'Total Saver', sectionKind: 'positive' }, ['a'])).toBe(true)
    expect(skipByDefault({ key: 'b', name: 'Shares', sectionKind: 'positive' }, ['a'])).toBe(false)
  })
})

describe('planLinks', () => {
  const rows = [
    { key: 'revolut joint', accountId: 'acc-rj' },
    { key: 'edge explorer', accountId: 'acc-ee' },
    { key: 'holiday', accountId: null },
    { key: 'service', accountId: null },
  ]

  it('combines rows into one new account', () => {
    const plan = planLinks(rows, { 'revolut joint': 'create', 'edge explorer': 'new:revolut joint', holiday: 'skip', service: 'skip' })
    expect(plan.creates).toEqual(['revolut joint'])
    expect(plan.targets.get('edge explorer')).toEqual({ newFrom: 'revolut joint' })
    expect(plan.orphaned.sort()).toEqual(['acc-ee', 'acc-rj'])
  })

  it('combines rows into an existing account and archives the one left empty', () => {
    const plan = planLinks(rows, { 'revolut joint': 'acc-rj', 'edge explorer': 'acc-rj', holiday: 'acc-rj', service: 'skip' })
    expect(plan.creates).toEqual([])
    expect(plan.targets.get('holiday')).toEqual({ accountId: 'acc-rj' })
    expect(plan.targets.get('service')).toBeNull()
    expect(plan.orphaned).toEqual(['acc-ee'])
  })

  it('makes its own account when the row it pointed at no longer creates one', () => {
    const plan = planLinks(rows, { 'revolut joint': 'skip', 'edge explorer': 'new:revolut joint', holiday: 'skip', service: 'skip' })
    expect(plan.creates).toEqual(['edge explorer'])
    expect(plan.targets.get('edge explorer')).toEqual({ newFrom: 'edge explorer' })
  })
})
