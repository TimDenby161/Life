/**
 * Everything someone can pick when they sign up (and in Settings), by module id,
 * with what each is for. In the order we think most people would want them: our
 * guess, not measured. Keep the ids in step with the check on user_preferences.areas.
 */
export const AREAS: { id: string; blurb: string }[] = [
  { id: 'tasks', blurb: 'Everything that needs doing' },
  { id: 'calendar', blurb: 'Both diaries in one place' },
  { id: 'meals', blurb: 'Plans, recipes and the shopping list' },
  { id: 'shopping', blurb: 'Things we want to buy' },
  { id: 'finances', blurb: 'Accounts, cashflow and savings goals' },
  { id: 'health', blurb: 'Exercise, sleep and how we feel' },
  { id: 'jobs', blurb: 'Chores that come round again' },
  { id: 'holidays', blurb: 'Trips planned and what’s left to book' },
  { id: 'goals', blurb: 'What we’re working towards' },
  { id: 'people', blurb: 'Friends and family to keep up with' },
  { id: 'investments', blurb: 'What we hold and how it’s doing' },
  { id: 'languages', blurb: 'Words and phrases to practise each day' },
  { id: 'hustles', blurb: 'Side projects and what they earn' },
  { id: 'wedding', blurb: 'Venues, guests, suppliers and budget' },
  { id: 'table-tennis', blurb: 'Matches, league tables and coaching' },
]

/** Adds an area at the end of the order, or takes it out (the ones after it move up). */
export const toggleArea = (picked: string[], id: string) => (picked.includes(id) ? picked.filter((a) => a !== id) : [...picked, id])
