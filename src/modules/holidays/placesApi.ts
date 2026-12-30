import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { getErrorMessage } from '@/lib/errors'
import { supabase, type Tables } from '@/lib/supabase'
import { fetchAllPages, unwrap } from '@/lib/utils'
import { useHousehold } from '@/modules/household/HouseholdProvider'

export type PlaceRow = Tables<'places'>
export const placeKeys = { all: ['places'] as const }

export const usePlaces = () =>
  useQuery({ queryKey: placeKeys.all, queryFn: () => fetchAllPages<PlaceRow>((a, b) => supabase.from('places').select('*').order('sort_order').order('name').order('id').range(a, b)) })

/** Tick, star, rename or move a place: shown at once, put back if it doesn't save. */
export function useUpdatePlace() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, ...patch }: { id: string } & Partial<Pick<PlaceRow, 'name' | 'area' | 'year' | 'done'>>) => unwrap(await supabase.from('places').update(patch).eq('id', id)),
    onMutate: async ({ id, ...patch }) => {
      await qc.cancelQueries({ queryKey: placeKeys.all })
      const previous = qc.getQueryData<PlaceRow[]>(placeKeys.all)
      qc.setQueryData<PlaceRow[]>(placeKeys.all, (old) => old?.map((p) => (p.id === id ? { ...p, ...patch } : p)))
      return { previous }
    },
    onError: (e, _v, ctx) => {
      if (ctx?.previous) qc.setQueryData(placeKeys.all, ctx.previous)
      toast.error(getErrorMessage(e))
    },
    onSettled: () => qc.invalidateQueries({ queryKey: placeKeys.all }),
  })
}

export function useAddPlace() {
  const { household } = useHousehold()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (place: Pick<PlaceRow, 'name' | 'area' | 'year'>) => unwrap(await supabase.from('places').insert({ ...place, household_id: household.id, sort_order: 1000 })),
    onSuccess: () => qc.invalidateQueries({ queryKey: placeKeys.all }),
    onError: (e) => toast.error(getErrorMessage(e)),
  })
}

export function useDeletePlace() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => unwrap(await supabase.from('places').delete().eq('id', id)),
    onSuccess: () => qc.invalidateQueries({ queryKey: placeKeys.all }),
    onError: (e) => toast.error(getErrorMessage(e)),
  })
}
