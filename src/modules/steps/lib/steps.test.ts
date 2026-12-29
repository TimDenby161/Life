import { type AreaInput, TOGETHER } from '../../../../supabase/functions/_shared/agents/ideas.ts'
import { cleanSteps, goalAreas, MAX_OWN, missingSteps, safeArticleUrl, stepPlans, stepsEmail, toLog } from '../../../../supabase/functions/_shared/agents/steps.ts'

const ROB = 'rob'
const NINA = 'nina'
const plan = (who: string) => ({ for: who, who, goals: [], facts: ['A fact'], open_jobs: ['An open job'], open_tasks_you_added: [] })
const offered: AreaInput[] = [
  { area: 'wedding', label: 'Wedding', plans: [plan(ROB), plan(NINA), plan(TOGETHER)] },
  { area: 'people', label: 'People', plans: [plan(ROB), plan(TOGETHER)] },
  { area: 'side_hustles', label: 'Side hustles', plans: [plan(ROB)] },
  { area: 'languages', label: 'Languages', plans: [plan(ROB)] },
]
const goals = [
  { owner_id: ROB, area: 'people', goal: 'Keep up with friends', top: false },
  { owner_id: ROB, area: 'side_hustles', goal: 'Sell a kite', top: true },
  { owner_id: ROB, area: 'languages', goal: 'Basic French', top: false },
  { owner_id: null, area: 'wedding', goal: 'Plan a small wedding', top: true },
]
const people = [
  { id: ROB, name: 'Rob', topic: 'Birds', freeMinutes: 90 },
  { id: NINA, name: 'Nina', topic: null },
]
const past = [
  { owner_id: ROB, day: '2026-12-28', area: 'reading', title: 'About owls', extra_title: 'About wrens', status: 'done' },
  { owner_id: ROB, day: '2026-12-28', area: 'people', title: 'Ring Sam', extra_title: null, status: 'open' },
]
const plans = stepPlans(offered, people, goals, past)
const read = (over = {}) => ({ for: ROB, area: 'reading', title: 'How birds sing', url: 'https://example.com/birds', minutes: 20, ...over })

describe('next steps: what Claude is offered', () => {
  it('gives each plan only the areas it has a goal in, and leaves out a plan with nothing to go on', () => {
    expect(plans.map((p) => [p.for, p.areas.map((a) => a.area)])).toEqual([[ROB, ['people', 'side_hustles', 'languages']], [TOGETHER, ['wedding']]])
    expect(goalAreas(goals, null)).toEqual(['wedding'])
  })
  it('says what happened to earlier steps, and which articles were sent', () => {
    expect(plans[0].articles_sent).toEqual(['About owls', 'About wrens'])
    expect(plans[0].recent_steps).toEqual([{ day: '2026-12-28', area: 'people', title: 'Ring Sam', status: 'left' }])
  })
})

describe('next steps: Claude’s answer', () => {
  it('orders the article, then top goals, then top goals for both, then the rest', () => {
    const steps = cleanSteps(
      [
        { for: ROB, area: 'people', title: 'Message Sam 🎉', minutes: 10, shorter_title: 'Send Sam a photo', shorter_minutes: 2 },
        { for: TOGETHER, area: 'wedding', title: 'Pick three songs', minutes: 15 },
        { for: ROB, area: 'side_hustles', title: 'Photograph one kite', minutes: 500 },
        read({ extra: { title: 'Owl news', url: 'https://example.com/owls' } }),
      ],
      plans,
    )
    expect(steps.map((s) => [s.sort_order, s.label, s.title, s.owner_id])).toEqual([
      [0, 'Birds', 'How birds sing', ROB],
      [1, 'Side hustles', 'Photograph one kite', ROB],
      [2, 'Wedding', 'Pick three songs', null],
      [3, 'People', 'Message Sam', ROB],
    ])
    expect(steps[0]).toMatchObject({ extra_title: 'Owl news', extra_minutes: 5 })
    expect(steps[1].minutes).toBe(45)
    expect(steps[3]).toMatchObject({ shorter_title: 'Send Sam a photo', shorter_minutes: 2 })
  })
  it('drops unknown plans and areas, a second step in an area, and anything over the most', () => {
    const steps = cleanSteps(
      [
        { for: 'stranger', area: 'people', title: 'Not a plan' },
        { for: ROB, area: 'finance', title: 'No goal there' },
        { for: ROB, area: 'people', title: 'First of two' },
        { for: ROB, area: 'people', title: 'Second of two' },
        { for: ROB, area: 'languages', title: 'Say ten words' },
        { for: ROB, area: 'side_hustles', title: 'Name a kite' },
        read(),
        null,
      ],
      plans,
    )
    expect(steps).toHaveLength(MAX_OWN)
    expect(steps.map((s) => s.title)).not.toContain('Second of two')
    expect(cleanSteps('nope', plans)).toEqual([])
  })
  it('gives the article and top goals their places first, and says when one is missing', () => {
    const own = [{ for: ROB, area: 'people', title: 'Ring Sam' }, { for: ROB, area: 'languages', title: 'Say ten words' }]
    const kite = { for: ROB, area: 'side_hustles', title: 'Name a kite' }
    const all = cleanSteps([...own, kite, read()], plans)
    expect(all.map((s) => s.area)).toEqual(['reading', 'side_hustles', 'people'])
    expect(missingSteps(all, plans)).toEqual([{ for: TOGETHER, area: 'wedding' }])
    expect(missingSteps(cleanSteps(own, plans), plans).map((m) => m.area)).toEqual(['reading', 'side_hustles', 'wedding'])
  })
  it('keeps an article only for someone with a topic, and only with a safe link', () => {
    expect(cleanSteps([read({ for: TOGETHER })], plans)).toEqual([])
    expect(cleanSteps([read({ url: 'http://example.com' })], plans)).toEqual([])
    expect(cleanSteps([read({ extra: { title: 'Bad link', url: 'https://10.0.0.1/' } })], plans)[0].extra_url).toBeNull()
  })
  it('drops a shorter version that isn’t shorter', () => {
    expect(cleanSteps([{ for: ROB, area: 'people', title: 'Ring Sam', minutes: 5, shorter_title: 'Text Sam', shorter_minutes: 5 }], plans)[0].shorter_title).toBeNull()
  })
})

describe('article links', () => {
  it.each(['https://example.com/a?b=c', 'https://news.example.co.uk/'])('allows %s', (u) => expect(safeArticleUrl(u)).toBe(u))
  it.each([
    'http://example.com', 'javascript:alert(1)', 'https://localhost/', 'https://127.0.0.1/', 'https://2130706433/', 'https://[::1]/', 'https://example.com:8443/',
    'https://me:pw@example.com/', 'https://db.internal/', 'https://intranet/', 'not a link', `https://example.com/${'a'.repeat(600)}`, 7,
  ])('refuses %s', (u) => expect(safeArticleUrl(u)).toBeNull())
})

describe('the morning email', () => {
  const step = { id: 'abc', owner_id: ROB, label: 'Birds', title: 'Owls <b>& "wrens"</b>', minutes: 20, url: 'https://example.com/owls', extra_title: null, extra_url: null, extra_minutes: null }
  const mail = stepsEmail([step, { ...step, id: 'def', owner_id: null, label: 'Wedding', url: null }], '2026-12-29', 'https://example.org/Life')
  it('has a link that ticks each step, and says which are for both', () => {
    expect(mail.subject).toBe('Your day, Tue 29 Dec')
    expect(mail.html).toContain('href="https://example.org/Life/?done=abc"')
    expect(mail.text).toContain('Wedding, both of you')
  })
  it('shows titles as text, never as HTML', () => {
    expect(mail.html).not.toContain('<b>')
    expect(mail.html).toContain('Owls &lt;b&gt;&amp; &quot;wrens&quot;')
  })
  it('asks for what is not logged, only for a goal that needs it, and never on its own', () => {
    expect(toLog(['weight', 'sleep'], { weight: null, sleep: '2026-12-28' }, '2026-12-29')).toBe('Log last night’s sleep and your weight')
    expect(toLog(['weight', 'sleep'], { weight: '2026-12-25', sleep: '2026-12-29' }, '2026-12-29')).toBeNull()
    expect(toLog([], { weight: null, sleep: null }, '2026-12-29')).toBeNull()
    expect(mail.html).not.toContain('/health')
    expect(stepsEmail([step], '2026-12-29', 'https://example.org/Life', 'Log your weight').html).toContain('href="https://example.org/Life/health"')
  })
})
