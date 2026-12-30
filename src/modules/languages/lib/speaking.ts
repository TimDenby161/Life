// Speaking practice: which phrases to say today, and whether what the phone
// heard is what was meant. Pure: no data fetching, no browser.
import { addDaysISO, type ISODate } from '@/lib/dates'
import { dueForReview, type ProgressRow } from './vocab'

export type Phrase = { text: string; reading: string; meaning: string }

export const NEW_A_DAY = 3
/** More than this in one go stops being ten minutes; the rest wait for tomorrow. */
export const MAX_REVIEWS = 12

const isPhrase = (r: { kind: string }) => r.kind === 'phrase'

/** Today's session: phrases to say again (most overdue first), then new ones, unless there's already plenty to say again. */
export function speakingToday<T extends ProgressRow>(phrases: readonly Phrase[], rows: readonly T[], today: ISODate): { again: { phrase: Phrase; row: T }[]; fresh: Phrase[] } {
  const mine = rows.filter(isPhrase)
  const byText = new Map(phrases.map((p) => [p.text, p]))
  const due = dueForReview(mine, today).flatMap((row) => {
    const phrase = byText.get(row.item)
    return phrase ? [{ phrase, row }] : []
  })
  const known = new Set(mine.map((r) => r.item))
  const left = due.length > MAX_REVIEWS ? 0 : Math.max(0, NEW_A_DAY - mine.filter((r) => r.learned_on === today).length)
  return { again: due.slice(0, MAX_REVIEWS), fresh: phrases.filter((p) => !known.has(p.text)).slice(0, left) }
}

/** Days in the last seven with a phrase said, today included. */
export function daysSpoken(rows: readonly { kind: string; learned_on: ISODate; last_reviewed_on: ISODate | null }[], today: ISODate): number {
  const from = addDaysISO(today, -6)
  const days = rows.filter(isPhrase).flatMap((r) => [r.learned_on, r.last_reviewed_on])
  return new Set(days.filter((d) => d !== null && d >= from && d <= today)).size
}

const DIGITS_ZH = '零一两三四五六七八九'
const DIGITS_ES = ['cero', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve']

/**
 * Only what can be heard, in the pieces it's compared by. Mandarin: characters,
 * with digits written out and he/she/it (all tā) as one. Otherwise words,
 * without accents, capitals or punctuation.
 */
export function heardForm(text: string): string[] {
  if (/\p{Script=Han}/u.test(text)) {
    return [
      ...text
        .replace(/[0-9]/g, (d) => DIGITS_ZH[Number(d)])
        .replace(/二/g, '两')
        .replace(/[她它]/g, '他')
        .replace(/[^\p{Script=Han}]/gu, ''),
    ]
  }
  const words = text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().match(/[a-z]+|[0-9]+/g) ?? []
  return words.map((w) => (w === 'wi' ? 'wifi' : (DIGITS_ES[Number(w)] ?? w))).filter((w, i, all) => !(w === 'fi' && all[i - 1] === 'wifi'))
}

export type Heard = 'yes' | 'nearly' | 'no'

/** How much of the phrase came through in order, in the best of the phone's guesses. */
export function matchHeard(target: string, guesses: readonly string[]): { result: Heard; text: string } {
  const want = heardForm(target)
  // "My name is …": what follows is up to the speaker.
  const open = target.endsWith('…')
  let best = { score: 0, text: guesses[0] ?? '' }
  for (const text of guesses) {
    const got = heardForm(text)
    if (!got.length || !want.length) continue
    const score = commonInOrder(want, got) / (open ? want.length : Math.max(want.length, got.length))
    if (score > best.score) best = { score, text }
  }
  return { result: best.score === 1 ? 'yes' : best.score >= 0.6 ? 'nearly' : 'no', text: best.text }
}

function commonInOrder(a: string[], b: string[]): number {
  let row = new Array<number>(b.length + 1).fill(0)
  for (const x of a) {
    const next = [0]
    b.forEach((y, j) => next.push(x === y ? row[j] + 1 : Math.max(row[j + 1], next[j])))
    row = next
  }
  return row[b.length]
}
