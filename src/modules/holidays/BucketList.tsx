import { Check, Plus, Star, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { ErrorState, ListSkeleton } from '@/components/states'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Dialog, DialogContent, DialogFooter } from '@/components/ui/dialog'
import { Field, Input, NativeSelect } from '@/components/ui/input'
import { Progress } from '@/components/ui/misc'
import { todayISO } from '@/lib/dates'
import { cn } from '@/lib/utils'
import { PLACE_AREAS, placeList, planYear } from './lib/places'
import { type PlaceRow, useAddPlace, useDeletePlace, usePlaces, useUpdatePlace } from './placesApi'

/** Places to see in a lifetime: tick the ones you've been to, star the ones for the year ahead. */
export function BucketList() {
  const places = usePlaces()
  const update = useUpdatePlace()
  const year = planYear(todayISO())
  const [filter, setFilter] = useState<string>('year')
  const [search, setSearch] = useState('')
  const [editing, setEditing] = useState<Partial<PlaceRow> | null>(null)

  if (places.error) return <ErrorState error={places.error} onRetry={() => void places.refetch()} />
  if (places.isPending) return <ListSkeleton rows={6} />
  const { rows, done } = placeList(places.data, filter, year, search)

  return (
    <div className="grid gap-3">
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] gap-2">
        <NativeSelect aria-label="Which places" value={filter} onChange={(e) => { setFilter(e.target.value); setSearch('') }}>
          <option value="year">{year}</option>
          {PLACE_AREAS.map((a) => <option key={a.key} value={a.key}>{a.label}</option>)}
        </NativeSelect>
        <Input type="search" aria-label="Search all places" placeholder="Search" value={search} onChange={(e) => setSearch(e.target.value)} />
        <Button size="icon" aria-label="Add a place" onClick={() => setEditing({ area: filter === 'year' ? 'london' : filter, year: filter === 'year' ? year : null })}><Plus /></Button>
      </div>
      {rows.length ? (
        <>
          <div className="flex items-center gap-3 text-xs text-muted-foreground tabular">
            <Progress value={(done / rows.length) * 100} className="h-1.5" />
            <span className="shrink-0">{done} of {rows.length} done</span>
          </div>
          <Card className="p-1.5">
            <ul className="divide-y">
              {rows.map((p) => (
                <li key={p.id} className="flex items-center gap-1 text-sm">
                  <button
                    type="button"
                    aria-pressed={p.done}
                    aria-label={`Been to ${p.name}`}
                    onClick={() => update.mutate({ id: p.id, done: !p.done })}
                    className="grid size-11 shrink-0 place-items-center"
                  >
                    <span className={cn('grid size-6 place-items-center rounded-full border-2', p.done && 'border-success bg-success text-white')}>{p.done ? <Check className="size-4" /> : null}</span>
                  </button>
                  <button type="button" onClick={() => setEditing(p)} className={cn('min-w-0 flex-1 break-words py-2.5 text-left', p.done && 'text-muted-foreground line-through')}>{p.name}</button>
                  <button
                    type="button"
                    aria-pressed={p.year === year}
                    aria-label={`${p.name} in ${year}`}
                    onClick={() => update.mutate({ id: p.id, year: p.year === year ? null : year })}
                    className="grid size-11 shrink-0 place-items-center text-muted-foreground"
                  >
                    <Star className={cn('size-5', p.year === year && 'fill-primary text-primary')} />
                  </button>
                </li>
              ))}
            </ul>
          </Card>
        </>
      ) : (
        <Card className="p-4 text-sm text-muted-foreground">{search ? 'No places match.' : filter === 'year' ? `Star a place to put it on ${year}’s list.` : 'No places here yet.'}</Card>
      )}
      {editing ? <PlaceDialog place={editing} onClose={() => setEditing(null)} /> : null}
    </div>
  )
}

function PlaceDialog({ place, onClose }: { place: Partial<PlaceRow>; onClose: () => void }) {
  const add = useAddPlace()
  const update = useUpdatePlace()
  const del = useDeletePlace()
  const [name, setName] = useState(place.name ?? '')
  const [area, setArea] = useState(place.area ?? 'london')
  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose() }}>
      <DialogContent title={place.id ? 'Place' : 'New place'}>
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault()
            const fields = { name: name.trim(), area }
            if (place.id) update.mutate({ id: place.id, ...fields }, { onSuccess: onClose })
            else add.mutate({ ...fields, year: place.year ?? null }, { onSuccess: onClose })
          }}
        >
          <Field label="Name" htmlFor="place-name"><Input id="place-name" required maxLength={120} value={name} onChange={(e) => setName(e.target.value)} /></Field>
          <Field label="Where" htmlFor="place-area">
            <NativeSelect id="place-area" value={area} onChange={(e) => setArea(e.target.value)}>
              {PLACE_AREAS.map((a) => <option key={a.key} value={a.key}>{a.label}</option>)}
            </NativeSelect>
          </Field>
          <DialogFooter>
            {place.id ? (
              <Button variant="ghost" type="button" className="text-destructive sm:mr-auto" disabled={del.isPending} onClick={() => del.mutate(place.id!, { onSuccess: onClose })}><Trash2 /> Remove</Button>
            ) : null}
            <Button variant="ghost" type="button" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={!name.trim() || add.isPending || update.isPending}>Save</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
