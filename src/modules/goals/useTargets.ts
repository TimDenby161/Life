import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { addDaysISO, type ISODate, toISODate } from '@/lib/dates'
import { supabase } from '@/lib/supabase'
import { fetchAllPages } from '@/lib/utils'
import { WEIGHT_FRESH_DAYS } from '../../../supabase/functions/_shared/agents/targets.ts'
import { useBalances, usePots } from '@/modules/finances/hooks'
import { useMeasurements, useMetricDefinitions } from '@/modules/health/api'
import { useProgress } from '@/modules/languages/api'
import { stepKeys } from '@/modules/steps/api'
import type { GoalRow } from './api'
import type { Counts } from './view'

/** Every article ticked on Home: whose, and the day it was for. */
const useArticlesRead = () =>
  useQuery({
    queryKey: [...stepKeys.all, 'articles'],
    queryFn: () =>
      fetchAllPages<{ owner_id: string | null; day: ISODate }>((a, b) =>
        supabase.from('next_steps').select('owner_id, day').eq('area', 'reading').eq('status', 'done').order('day').order('id').range(a, b),
      ),
  })

/** Counts what a goal's target measures, from what's logged across Life; null until it has all loaded. */
export function useTargets(today: ISODate): { counts: ((goal: GoalRow) => Counts) | null; error: Error | null; refetch: () => void } {
  const articles = useArticlesRead()
  const words = useProgress()
  const measurements = useMeasurements()
  const metrics = useMetricDefinitions()
  const pots = usePots()
  const balances = useBalances()
  const all = [articles, words, measurements, metrics, pots, balances]

  const counts = useMemo(() => {
    if (!articles.data || !words.data || !measurements.data || !metrics.data || !pots.data || !balances.data) return null
    const readings = (owner: string | null, key: string, days: number) => {
      const ids = new Set(metrics.data.filter((m) => m.key === key).map((m) => m.id))
      const from = addDaysISO(today, -days)
      return measurements.data.filter((m) => m.user_id === owner && ids.has(m.metric_id) && toISODate(new Date(m.measured_at)) > from).map((m) => Number(m.value))
    }
    return (g: GoalRow): Counts => {
      switch (g.measure) {
        case 'articles':
          return { now: articles.data.filter((a) => a.owner_id === g.owner_id && (!g.start_on || a.day >= g.start_on) && (!g.due_on || a.day <= g.due_on)).length }
        case 'words_zh':
        case 'words_es':
          return { now: words.data.filter((w) => w.user_id === g.owner_id && w.kind === 'word' && `words_${w.language}` === g.measure).length }
        case 'weight':
          return { now: readings(g.owner_id, 'weight', WEIGHT_FRESH_DAYS).at(-1) ?? null }
        case 'sleep':
          return { now: null, nights: readings(g.owner_id, 'sleep_duration', 7) }
        case 'savings': {
          const item = pots.data.items.find((i) => i.id === g.savings_goal_id)
          const pot = pots.data.pots.find((p) => p.id === item?.pot_id)
          if (!item || !pot) return { now: null }
          return { now: null, pot: { id: item.id, items: pots.data.items.filter((i) => i.pot_id === pot.id), balance: pot.account_id ? (balances.data.get(pot.account_id) ?? 0) : 0 } }
        }
        default:
          return { now: g.current_value ?? 0 }
      }
    }
  }, [articles.data, words.data, measurements.data, metrics.data, pots.data, balances.data, today])

  return { counts, error: all.find((q) => q.error)?.error ?? null, refetch: () => all.forEach((q) => { if (q.error) void q.refetch() }) }
}
