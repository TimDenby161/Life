import { inBrowser, nextTrip, tripCountdown } from './tripPlan'

describe('opening pinned links in the browser', () => {
  const url = 'https://claude.ai/artifact/example'
  it('sends iPhone links to Safari rather than the Claude app', () => {
    expect(inBrowser(url, 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)')).toBe(`x-safari-${url}`)
  })
  it('leaves other devices alone', () => {
    expect(inBrowser(url, 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)')).toBe(url)
  })
})

describe('the trip at the top of Home', () => {
  const trip = (name: string, starts_on: string, ends_on: string, over = {}) => ({ name, starts_on, ends_on, confirmed: true, owner_id: null as string | null, ...over })
  const trips = [
    trip('Later', '2027-05-01', '2027-05-08'),
    trip('Now', '2027-03-01', '2027-03-10'),
    trip('Past', '2027-01-01', '2027-01-05'),
    trip('Idea', '2027-03-02', '2027-03-09', { confirmed: false }),
    trip('Hers', '2027-04-02', '2027-04-09', { owner_id: 'nina' }),
  ]
  it('is the next confirmed one, kept until it ends', () => {
    expect(nextTrip(trips, 'rob', '2027-03-10')?.name).toBe('Now')
    expect(nextTrip(trips, 'rob', '2027-03-11')?.name).toBe('Later')
    expect(nextTrip([], 'rob', '2027-03-11')).toBeUndefined()
  })
  it('leaves out one that is only the other person’s', () => {
    expect(nextTrip(trips, 'nina', '2027-03-11')?.name).toBe('Hers')
  })
  it('says how long until it starts', () => {
    expect(['2027-03-08', '2027-02-28', '2027-02-27', '2027-02-01'].map((d) => tripCountdown('2027-03-01', d))).toEqual(['On now', 'Tomorrow', 'in 2 days', 'in 28 days'])
  })
})
