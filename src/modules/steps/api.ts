import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { addDaysISO, type ISODate } from '@/lib/dates'
import { getErrorMessage } from '@/lib/errors'
import { supabase, type Tables } from '@/lib/supabase'
import { unwrap } from '@/lib/utils'
import { useUserId } from '@/modules/auth/AuthProvider'

export type StepRow = Tables<'next_steps'>
export const stepKeys = { all: ['steps'] as const, topic: ['steps', 'topic'] as const, day: (day: ISODate) => ['steps', 'day', day] as const }

/** Today's next steps, and the last few days' in case this morning's haven't come. */
export const useSteps = (today: ISODate) =>
  useQuery({
    queryKey: stepKeys.day(today),
    queryFn: async () =>
      unwrap(await supabase.from('next_steps').select('*').gte('day', addDaysISO(today, -3)).lte('day', today).order('day', { ascending: false }).order('sort_order')),
  })

export type StepChange = { id: string; status?: 'open' | 'done' | 'skipped'; shorter?: boolean }

/** Tick, untick, "not today" or the shorter version: shown at once, put back if it doesn't save. */
export function useSetStep(today: ISODate) {
  const qc = useQueryClient()
  const key = stepKeys.day(today)
  return useMutation({
    mutationFn: async ({ id, status, shorter }: StepChange) => {
      const { error } = await supabase.rpc('set_next_step', { p_id: id, p_status: status, p_shorter: shorter })
      if (error) throw error
    },
    onMutate: async ({ id, status, shorter }) => {
      await qc.cancelQueries({ queryKey: key })
      const previous = qc.getQueryData<StepRow[]>(key)
      qc.setQueryData<StepRow[]>(key, (old) => old?.map((s) => (s.id === id ? { ...s, status: status ?? s.status, shorter: shorter ?? s.shorter } : s)))
      return { previous }
    },
    onError: (e, _v, ctx) => {
      if (ctx?.previous) qc.setQueryData(key, ctx.previous)
      toast.error(getErrorMessage(e))
    },
    onSettled: () => qc.invalidateQueries({ queryKey: key }),
  })
}

/** What I want to become an expert in; null until I've said. Only I can see it. */
export const useReadingTopic = () => {
  const userId = useUserId()
  return useQuery({
    queryKey: [...stepKeys.topic, userId],
    queryFn: async () => unwrap(await supabase.from('user_preferences').select('reading_topic').eq('user_id', userId)).at(0)?.reading_topic ?? null,
  })
}

export const useSetReadingTopic = () => {
  const userId = useUserId()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (topic: string) => unwrap(await supabase.from('user_preferences').update({ reading_topic: topic.trim() || null }).eq('user_id', userId).select('user_id')),
    onSuccess: () => qc.invalidateQueries({ queryKey: stepKeys.topic }),
    onError: (e) => toast.error(getErrorMessage(e)),
  })
}
