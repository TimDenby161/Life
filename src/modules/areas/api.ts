import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { unwrap } from '@/lib/utils'
import { useUserId } from '@/modules/auth/AuthProvider'
import { householdKeys } from '@/modules/household/HouseholdProvider'

const areaKeys = { all: ['areas'] as const }

/** The areas I picked, most important first; null when I never have. */
export const useMyAreas = () => {
  const userId = useUserId()
  return useQuery({
    queryKey: [...areaKeys.all, userId],
    queryFn: async () => unwrap(await supabase.from('user_preferences').select('areas').eq('user_id', userId).maybeSingle())?.areas ?? null,
    staleTime: 5 * 60_000,
  })
}

/** Saves the order; the menu moves straight away. */
export const useSetMyAreas = () => {
  const userId = useUserId()
  const qc = useQueryClient()
  const key = [...areaKeys.all, userId]
  return useMutation({
    // One at a time, so quick taps are saved in the order they were made.
    scope: { id: 'my-areas' },
    mutationFn: async (areas: string[] | null) => unwrap(await supabase.from('user_preferences').update({ areas }).eq('user_id', userId)),
    onMutate: async (areas) => {
      await qc.cancelQueries({ queryKey: key })
      qc.setQueryData(key, areas)
    },
    onError: () => qc.invalidateQueries({ queryKey: key }),
  })
}

/** The last step of signing up: opens my own household with my areas, and the app loads. */
export const useCreateHousehold = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (areas: string[]) => unwrap(await supabase.rpc('create_my_household', { p_areas: areas })),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: areaKeys.all })
      await qc.invalidateQueries({ queryKey: householdKeys.all })
    },
  })
}
