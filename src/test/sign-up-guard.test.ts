// Someone can open their own household by signing up. What is shared with, or paid
// for by, the people who run Life must stay with trusted households only.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const read = (p: string) => readFileSync(join(__dirname, '../../supabase', p), 'utf8')

it('the morning Claude routine only ever loads trusted households', () => {
  const lookups = read('functions/agents/routine.ts').split('\n').filter((l) => l.includes("from('households')"))
  expect(lookups.length).toBeGreaterThan(0)
  for (const l of lookups) expect(l).toContain(".eq('trusted', true)")
})

it('meal plans check the household is trusted before any call to Claude', () => {
  const fn = read('functions/shopping-list/index.ts')
  const check = fn.indexOf('if (!mine?.trusted) return')
  expect(check).toBeGreaterThan(0)
  expect(check).toBeLessThan(fn.indexOf("Deno.env.get('MEALS_ANTHROPIC_API_KEY')"))
})
