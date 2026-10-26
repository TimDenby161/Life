import { accountBalances, cellToMinor, parseMonthReport, reconcile, serialToISODate } from '../../../../supabase/functions/_shared/month-report.ts'

// Same shape as the household's MonthReport sheet (made-up amounts), as the
// Sheets API returns it with UNFORMATTED_VALUE + SERIAL_NUMBER dates.
// 46217 = 14 Jul 2026, 46250 = 16 Aug 2026.
const SHEET: unknown[][] = [
  [],
  ['', 'Date', '', 46217, 46250],
  ['', 'Combined Net Worth', '', 1500.5, 1600],
  ['', 'House', '', 400000, 400000],
  ['', 'Mortgage', '', -200000, -199000],
  [],
  ['', 'Rob', 'Positive', 300.5, 350],
  ['', 'Examplebank', 'Current Account', 100.25, 150],
  ['', 'Revolut', 'Saving', 200.25, 200],
  ['', 'Examplebank', 'Edge Saver', '', 0],
  [],
  ['', 'Rob', 'Negative', 76.11, 0],
  ['', 'Amex', 'BA', 76.11, 0],
  [],
  ['', 'Nina', 'Positive', 600, 700],
  ['', 'Examplebank', 'Current Account', 100, 150],
  ['', 'Examplebank', 'Total Saver', 1500, 1550],
  ['', 'Examplebank', 'Not Shares', 1000, 1000],
  ['', 'Examplebank', 'Shares', 500, 550],
  [],
  ['', 'Long Term', '', -199900, -198850],
  ['', 'Examplelife', 'Nina Pension', 100, 150],
  ['', 'Homebank', 'Mortgage', -200000, -199000],
]

describe('cellToMinor', () => {
  it.each([
    [123456.07, 12345607],
    [-98765.43, -9876543],
    [0, 0],
    [0.1 + 0.2, 30],
    ['£1,234.56', 123456],
    ['-£20', -2000],
    ['(15.50)', -1550],
    ['', null],
    ['n/a', null],
    [null, null],
  ])('%s -> %s', (input, expected) => {
    expect(cellToMinor(input)).toBe(expected)
  })
})

describe('parseMonthReport', () => {
  const report = parseMonthReport(SHEET)

  it('reads the date columns', () => {
    expect(serialToISODate(46217)).toBe('2026-07-14')
    expect(report.dates).toEqual(['2026-07-14', '2026-08-16'])
  })

  it('finds each group by its header row', () => {
    expect(report.sections.map((s) => [s.label, s.owner, s.kind])).toEqual([
      ['Rob Positive', 'Rob', 'positive'],
      ['Rob Negative', 'Rob', 'negative'],
      ['Nina Positive', 'Nina', 'positive'],
      ['Long Term', null, 'other'],
    ])
  })

  it('keeps summary rows separate and keys rows by section and labels', () => {
    const house = report.rows.find((r) => r.name === 'House')!
    expect(house).toMatchObject({ key: 'summary||house', sectionKind: 'summary', values: [40000000, 40000000], sheetRow: 4 })
    const keys = report.rows.map((r) => r.key)
    expect(keys).toContain('rob positive|examplebank|current account')
    expect(keys).toContain('nina positive|examplebank|current account')
    expect(new Set(keys).size).toBe(keys.length)
  })

  it('stores money owed as negative balances and empty cells as missing', () => {
    expect(report.rows.find((r) => r.name === 'BA')!.values).toEqual([-7611, 0])
    expect(report.rows.find((r) => r.name === 'Edge Saver')!.values).toEqual([null, 0])
    expect(report.rows.find((r) => r.institution === 'Homebank')!.values).toEqual([-20000000, -19900000])
  })

  it('does not depend on row positions', () => {
    const shifted = parseMonthReport([[], [], ...SHEET.slice(0, 9), ['', 'Monzo', 'Main', 5, 6], ...SHEET.slice(9)])
    expect(shifted.rows.find((r) => r.key === 'rob negative|amex|ba')!.values).toEqual([-7611, 0])
    expect(shifted.rows.find((r) => r.key === 'rob positive|monzo|main')!.values).toEqual([500, 600])
  })

  it('rejects a sheet without a Date row', () => {
    expect(() => parseMonthReport([['', 'Totals', '', 1]])).toThrow(/Date/)
  })
})

describe('reconcile', () => {
  const { skip, matches } = reconcile(parseMonthReport(SHEET))

  it('skips a row that is the sum of the rows below it, and a row the subtotal leaves out', () => {
    expect([...skip].sort()).toEqual(['nina positive|examplebank|not shares', 'nina positive|examplebank|total saver'])
  })

  it('confirms every section then adds up to the sheet subtotal', () => {
    expect(Object.fromEntries(matches)).toEqual({ 'Rob Positive': true, 'Rob Negative': true, 'Nina Positive': true, 'Long Term': true })
  })
})

describe('accountBalances', () => {
  const report = parseMonthReport(SHEET)

  it('sums several rows into one account per date, keeping the parts', () => {
    const links = new Map([
      ['rob positive|examplebank|current account', 'acc-1'],
      ['rob positive|revolut|saving', 'acc-1'],
      ['rob negative|amex|ba', 'acc-2'],
    ])
    expect(accountBalances(report, links)).toEqual([
      {
        account_id: 'acc-1',
        as_of: '2026-07-14',
        balance_minor: 30050,
        breakdown: [
          { label: 'Examplebank · Current Account', balance_minor: 10025 },
          { label: 'Revolut · Saving', balance_minor: 20025 },
        ],
      },
      {
        account_id: 'acc-1',
        as_of: '2026-08-16',
        balance_minor: 35000,
        breakdown: [
          { label: 'Examplebank · Current Account', balance_minor: 15000 },
          { label: 'Revolut · Saving', balance_minor: 20000 },
        ],
      },
      { account_id: 'acc-2', as_of: '2026-07-14', balance_minor: -7611, breakdown: [{ label: 'Amex · BA', balance_minor: -7611 }] },
      { account_id: 'acc-2', as_of: '2026-08-16', balance_minor: 0, breakdown: [{ label: 'Amex · BA', balance_minor: 0 }] },
    ])
  })

  it('uses a row\'s display label in the breakdown', () => {
    const links = new Map([['rob positive|examplebank|current account', 'acc-1'], ['rob positive|revolut|saving', 'acc-1']])
    const [first] = accountBalances(report, links, new Map([['rob positive|revolut|saving', 'Revolut']]))
    expect(first.breakdown.map((p) => p.label)).toEqual(['Examplebank · Current Account', 'Revolut'])
  })

  it('skips empty cells, and dates where every row is empty', () => {
    const links = new Map([['rob positive|examplebank|edge saver', 'acc-3']])
    expect(accountBalances(report, links).map((b) => [b.as_of, b.balance_minor])).toEqual([['2026-08-16', 0]])
    const both = new Map([...links, ['rob positive|revolut|saving', 'acc-3']])
    expect(accountBalances(report, both).map((b) => [b.as_of, b.balance_minor, b.breakdown.length])).toEqual([
      ['2026-07-14', 20025, 1],
      ['2026-08-16', 20000, 2],
    ])
  })
})
