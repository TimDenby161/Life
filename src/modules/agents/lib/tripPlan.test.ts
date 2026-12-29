import { inBrowser, nextTripPlan } from './tripPlan'

describe('opening pinned links in the browser', () => {
  const url = 'https://claude.ai/artifact/example'
  it('sends iPhone links to Safari rather than the Claude app', () => {
    expect(inBrowser(url, 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)')).toBe(`x-safari-${url}`)
  })
  it('leaves other devices alone', () => {
    expect(inBrowser(url, 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)')).toBe(url)
  })
})

describe('the trip linked from Home', () => {
  const trip = (name: string, starts_on: string, ends_on: string, over = {}) => ({ name, starts_on, ends_on, confirmed: true, plan_url: 'https://example.com', ...over })
  it('is the next confirmed trip with a plan, kept until it ends', () => {
    const trips = [
      trip('Later', '2027-05-01', '2027-05-08'),
      trip('Now', '2027-03-01', '2027-03-10'),
      trip('Past', '2027-01-01', '2027-01-05'),
      trip('Idea', '2027-03-02', '2027-03-09', { confirmed: false }),
      trip('No plan', '2027-03-02', '2027-03-09', { plan_url: null }),
    ]
    expect(nextTripPlan(trips, '2027-03-10')?.name).toBe('Now')
    expect(nextTripPlan(trips, '2027-03-11')?.name).toBe('Later')
    expect(nextTripPlan([], '2027-03-11')).toBeUndefined()
  })
})
