import hsk from '../data/hsk.json'
import { PHRASES_ES } from '../data/phrases-es'
import { PHRASES_ZH } from '../data/phrases-zh'
import { daysSpoken, heardForm, matchHeard, MAX_REVIEWS, NEW_A_DAY, type Phrase, speakingToday } from './speaking'

const today = '2027-01-10'
const phrases: Phrase[] = Array.from({ length: 30 }, (_, i) => ({ text: `p${i}`, reading: '', meaning: '' }))
const row = (item: string, learned_on: string, due_on: string, kind = 'phrase') => ({ item, kind, learned_on, due_on, last_reviewed_on: null as string | null })

describe('Mandarin phrases', () => {
  it('are each there once, short enough to store, with a syllable of pinyin for every character', () => {
    expect(new Set(PHRASES_ZH.map(([t]) => t)).size).toBe(PHRASES_ZH.length)
    for (const [text, reading, meaning] of PHRASES_ZH) {
      expect(text.length).toBeLessThanOrEqual(80)
      expect(meaning).toBeTruthy()
      expect([text, reading.split(' ').filter((s) => s !== '…').length]).toEqual([text, [...text.replace(/[^\p{Script=Han}]/gu, '')].length])
    }
  })

  it('has pinyin that agrees with the word list, tones aside', () => {
    const plain = (s: string) => s.normalize('NFD').replace(/[\u0300\u0301\u0304\u030c]/g, '').toLowerCase()
    const known = new Map<string, Set<string>>()
    const add = (c: string, r: string) => known.set(c, (known.get(c) ?? new Set()).add(plain(r)))
    for (const [text, reading] of [...hsk.words, ...hsk.characters] as [string, string][]) {
      const syllables = reading.split(/[\s,/]+/)
      const chars = [...text]
      if (syllables.length === chars.length) chars.forEach((c, i) => add(c, syllables[i]))
    }
    const wrong = PHRASES_ZH.flatMap(([text, reading]) => {
      const syllables = reading.replace(/[,…]/g, '').trim().split(/\s+/)
      return [...text.replace(/[^\p{Script=Han}]/gu, '')].flatMap((c, i) => (known.has(c) && !known.get(c)!.has(plain(syllables[i])) ? [`${text} ${c} ${syllables[i]} (${[...known.get(c)!]})`] : []))
    })
    expect(wrong).toEqual([])
  })
})

describe('Spanish phrases', () => {
  it('are each there once, short enough to store, and heard as themselves', () => {
    expect(new Set(PHRASES_ES.map(([t]) => t)).size).toBe(PHRASES_ES.length)
    for (const [text, meaning] of PHRASES_ES) {
      expect(text.length).toBeLessThanOrEqual(80)
      expect(meaning).toBeTruthy()
      expect(matchHeard(text, [text.toLowerCase().replace(/[¿?¡!,]/g, '')]).result).toBe('yes')
    }
  })
})

describe('speakingToday', () => {
  it('starts with the first new phrases', () => {
    expect(speakingToday(phrases, [], today)).toEqual({ again: [], fresh: phrases.slice(0, NEW_A_DAY) })
  })

  it('brings back what is due, then new ones up to the daily number', () => {
    const rows = [row('p0', '2027-01-08', '2027-01-09'), row('p1', '2027-01-08', '2027-01-20'), row('p2', today, '2027-01-11'), row('p3', '2027-01-08', '2027-01-09', 'word')]
    const s = speakingToday(phrases, rows, today)
    expect(s.again.map((a) => a.phrase.text)).toEqual(['p0'])
    expect(s.fresh.map((p) => p.text)).toEqual(['p3', 'p4'])
  })

  it('leaves new ones out, and caps the session, when many are due', () => {
    const s = speakingToday(phrases, phrases.slice(0, 20).map((p) => row(p.text, '2027-01-01', '2027-01-05')), today)
    expect(s.again).toHaveLength(MAX_REVIEWS)
    expect(s.fresh).toEqual([])
  })
})

it('counts the days spoken in the last seven', () => {
  const rows = [row('a', today, today), { ...row('b', '2027-01-04', today), last_reviewed_on: '2027-01-06' }, row('c', '2027-01-03', today), row('d', '2027-01-08', today, 'word')]
  expect(daysSpoken(rows, today)).toBe(3)
})

describe('matchHeard', () => {
  it('accepts the phrase however the phone writes it', () => {
    expect(heardForm('她要2个。')).toEqual(['他', '要', '两', '个'])
    expect(matchHeard('我要两个', ['我要2个。']).result).toBe('yes')
    expect(matchHeard('不用了，谢谢', ['不用了谢谢']).result).toBe('yes')
  })

  it('takes the best guess, and tells nearly from not', () => {
    expect(matchHeard('我要这个', ['我要那个', '我要这个'])).toEqual({ result: 'yes', text: '我要这个' })
    expect(matchHeard('我要这个', ['我要那个']).result).toBe('nearly')
    expect(matchHeard('我要这个', ['天气很好']).result).toBe('no')
    expect(matchHeard('我要这个', []).result).toBe('no')
  })

  it('compares Spanish by its words, without accents or capitals', () => {
    expect(matchHeard('Una mesa para dos, por favor', ['una mesa para 2 por favor']).result).toBe('yes')
    expect(matchHeard('¿Dónde está el baño?', ['donde esta el baño']).result).toBe('yes')
    expect(matchHeard('¿Cuál es la clave del wifi?', ['cuál es la clave del Wi-Fi']).result).toBe('yes')
    expect(matchHeard('¿Dónde está el baño?', ['dónde está el año']).result).toBe('nearly')
    expect(matchHeard('¿Dónde está el baño?', ['me llamo Rob']).result).toBe('no')
    expect(matchHeard('Me llamo …', ['me llamo Rob']).result).toBe('yes')
  })

  it('does not mind which name is said', () => {
    expect(matchHeard('我叫……', ['我叫罗布']).result).toBe('yes')
  })
})
