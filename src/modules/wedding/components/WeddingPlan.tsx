import { CheckCircle2, ExternalLink, Plus, Sparkles, X } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { ErrorState, ListSkeleton } from '@/components/states'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input, NativeSelect } from '@/components/ui/input'
import { Checkbox } from '@/components/ui/misc'
import { formatDay, todayISO } from '@/lib/dates'
import { parseMoney, toMoneyInput } from '@/lib/money'
import { getErrorMessage } from '@/lib/errors'
import { cn } from '@/lib/utils'
import { useHousehold } from '@/modules/household/HouseholdProvider'
import { ClaudeAnswer } from '@/modules/tasks/components/ClaudeWork'
import { TaskDetailDialog } from '@/modules/tasks/components/TaskDetail'
import { parseAiResult } from '../../../../supabase/functions/_shared/agents/work.ts'
import {
  type Venue,
  useAddChecklistTasks,
  useAddVenue,
  useDeleteVenue,
  useToggleChecklistTask,
  useUpdateVenue,
  useVenues,
  useWeddingChecklist,
  useWeddingSettings,
} from '../api'
import { money } from '../lib/money'
import { MAX_AREA_CHARS, venueSearchTitle, waitingAreas } from '../lib/venueSearch'
import { VENUE_STAGES, estimateText, sortByStage } from '../lib/venueStage'

const onError = (e: unknown) => toast.error(getErrorMessage(e))

/** "www.example.com/x" or "https://…" as a web link we can store; null when it isn't one. */
export function asLink(text: string): string | null {
  const t = text.trim()
  if (!t) return null
  const withScheme = /^https?:\/\//i.test(t) ? t : /^[\w-]+(\.[\w-]+)+(\/|$)/.test(t) ? `https://${t}` : null
  if (!withScheme) return null
  try {
    const url = new URL(withScheme)
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.toString() : null
  } catch {
    return null
  }
}

/** A name from a link when none was typed: "examplehall.co.uk" from https://www.examplehall.co.uk/weddings. */
export function nameFromLink(link: string): string {
  return new URL(link).hostname.replace(/^www\./, '')
}

/**
 * The jobs still to do for the wedding, soonest due first. They are the
 * wedding checklist (ordinary joint tasks), so they are on the Tasks page too.
 * A question from Claude is answered here rather than ticked; a job Claude has
 * worked on says what it did, and opens to show all of it.
 */
function Jobs() {
  const settings = useWeddingSettings()
  const tasks = useWeddingChecklist(settings.data?.task_category_id)
  const add = useAddChecklistTasks()
  const toggle = useToggleChecklistTask()
  const [title, setTitle] = useState('')
  const [openTaskId, setOpenTaskId] = useState<string | null>(null)
  const today = todayISO()

  if (settings.error ?? tasks.error) return <ErrorState error={settings.error ?? tasks.error} onRetry={() => void tasks.refetch()} />
  const open = (tasks.data ?? []).filter((t) => !t.done)
  const done = (tasks.data ?? []).length - open.length

  return (
    <Card>
      <CardHeader className="p-3 pb-1 sm:p-3 sm:pb-1">
        <CardTitle>Jobs</CardTitle>
        {done ? <span className="text-xs text-muted-foreground">{done} done</span> : null}
      </CardHeader>
      <CardContent className="grid gap-1 px-3 pb-3 pt-1 sm:px-3">
        <form
          className="flex gap-1.5"
          onSubmit={(e) => {
            e.preventDefault()
            if (!title.trim()) return
            add.mutate([{ title: title.trim(), due_date: null }], { onSuccess: () => setTitle(''), onError })
          }}
        >
          <Input aria-label="A wedding job" placeholder="Add a job…" maxLength={200} enterKeyHint="done" className="h-9" value={title} onChange={(e) => setTitle(e.target.value)} />
          <Button type="submit" size="icon" variant="outline" aria-label="Add job" disabled={!title.trim() || add.isPending}>
            <Plus />
          </Button>
        </form>
        {settings.isPending || tasks.isPending ? (
          <ListSkeleton rows={3} />
        ) : open.length ? (
          <ul className="divide-y">
            {open.map((t) => {
              const overdue = t.due_date && t.due_date < today
              const result = parseAiResult(t.ai_result)
              if (t.ai_asks_task_id) {
                return (
                  <li key={t.id} className="grid gap-1.5 py-2 text-sm">
                    <span className="flex items-start gap-3">
                      <Sparkles className="mt-0.5 size-4 shrink-0 text-primary" aria-label="Claude asks" />
                      <span className="min-w-0 flex-1 break-words">{t.title}</span>
                    </span>
                    <ClaudeAnswer taskId={t.id} question={t.title} />
                  </li>
                )
              }
              return (
                <li key={t.id} className="flex items-center gap-3 py-2 text-sm">
                  <Checkbox checked={false} aria-label={`Done: ${t.title}`} disabled={toggle.isPending} onCheckedChange={() => toggle.mutate(t, { onError })} />
                  <span className="min-w-0 flex-1">
                    <span className="block break-words">{t.title}</span>
                    {result ? (
                      <button type="button" className="flex max-w-full items-center gap-1 text-left text-xs text-primary hover:underline" onClick={() => setOpenTaskId(t.id)}>
                        <Sparkles className="size-3 shrink-0" aria-hidden />
                        <span className="sr-only">Claude: </span>
                        <span className="truncate">{result.summary}</span>
                      </button>
                    ) : null}
                  </span>
                  {t.due_date ? <span className={cn('shrink-0 text-xs', overdue ? 'text-destructive' : 'text-muted-foreground')}>{formatDay(t.due_date)}</span> : null}
                </li>
              )
            })}
          </ul>
        ) : (
          <p className="flex items-center gap-2 py-2 text-sm text-muted-foreground">
            <CheckCircle2 className="size-4 text-success" /> Nothing to do right now.
          </p>
        )}
      </CardContent>
      <TaskDetailDialog taskId={openTaskId} onClose={() => setOpenTaskId(null)} />
    </Card>
  )
}

/**
 * Venues either of you is looking at, or Claude found: a name and a link, who
 * found it, what it costs (a "~" guess until the real price is typed) and how
 * far along you are with it. Adding one shows in the feed. "Find more"
 * asks Claude to search an area (a wedding job its morning run picks up).
 * Stacks on a phone: name and note wrap rather than cut off.
 */
export function Venues() {
  const { me, member } = useHousehold()
  const venues = useVenues()
  const add = useAddVenue()
  const update = useUpdateVenue()
  const del = useDeleteVenue()
  const settings = useWeddingSettings()
  const jobs = useWeddingChecklist(settings.data?.task_category_id)
  const addJob = useAddChecklistTasks()
  const [name, setName] = useState('')
  const [link, setLink] = useState('')
  const [area, setArea] = useState('')
  const url = asLink(link)
  const badLink = Boolean(link.trim()) && !url
  const ready = (Boolean(name.trim()) || Boolean(url)) && !badLink
  const searchTitle = venueSearchTitle(area)
  const waiting = waitingAreas(jobs.data ?? [])

  if (venues.error) return <ErrorState error={venues.error} onRetry={() => void venues.refetch()} />

  return (
    <Card>
      <CardHeader className="p-3 pb-1 sm:p-3 sm:pb-1">
        <CardTitle>Venues</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-2 px-3 pb-3 pt-1 sm:px-3">
        <form
          className="grid grid-cols-[minmax(0,1fr)_auto] gap-1.5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]"
          onSubmit={(e) => {
            e.preventDefault()
            if (!ready) return
            add.mutate(
              { name: name.trim() || nameFromLink(url!), url },
              {
                onSuccess: () => {
                  setName('')
                  setLink('')
                },
                onError,
              },
            )
          }}
        >
          <Input aria-label="Venue name" placeholder="Venue" maxLength={120} className="col-span-2 h-10 sm:col-span-1 sm:h-9" value={name} onChange={(e) => setName(e.target.value)} />
          <Input
            aria-label="Link to the venue"
            aria-invalid={badLink || undefined}
            placeholder="Link"
            inputMode="url"
            autoCapitalize="off"
            maxLength={500}
            className={cn('h-10 sm:h-9', badLink && 'border-destructive')}
            value={link}
            onChange={(e) => setLink(e.target.value)}
          />
          <Button type="submit" size="icon" variant="outline" className="sm:size-9" aria-label="Add venue" disabled={!ready || add.isPending}>
            <Plus />
          </Button>
        </form>
        <form
          className="grid grid-cols-[minmax(0,1fr)_auto] gap-1.5"
          onSubmit={(e) => {
            e.preventDefault()
            if (!searchTitle) return
            addJob.mutate([{ title: searchTitle, due_date: null }], {
              onSuccess: () => {
                setArea('')
                toast.success('Claude searches there tomorrow morning')
              },
              onError,
            })
          }}
        >
          <Input
            aria-label="Area for Claude to search"
            placeholder="Area, e.g. Derby"
            maxLength={MAX_AREA_CHARS}
            enterKeyHint="search"
            className="h-10 sm:h-9"
            value={area}
            onChange={(e) => setArea(e.target.value)}
          />
          <Button type="submit" variant="outline" className="h-10 gap-1.5 px-3 sm:h-9" disabled={!searchTitle || addJob.isPending}>
            <Sparkles className="size-4 text-primary" aria-hidden /> Find more
          </Button>
        </form>
        {waiting.length ? (
          <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
            <Sparkles className="mt-0.5 size-3 shrink-0 text-primary" aria-hidden />
            <span className="min-w-0 break-words">Tomorrow: {waiting.join(', ')}</span>
          </p>
        ) : null}
        {venues.isPending ? (
          <ListSkeleton rows={2} />
        ) : venues.data.length ? (
          <>
          {venues.data.some((v) => v.price_minor == null && v.estimate_minor != null) ? (
            <p className="text-xs text-muted-foreground">~ is a guess (80 day, 100 evening, midweek, all-in), not a quote. Tap it to put in the real price.</p>
          ) : null}
          <ul className="divide-y">
            {sortByStage(venues.data).map((v) => (
              <VenueRow
                key={v.id}
                venue={v}
                by={v.created_by === me.id ? null : v.created_by ? (member(v.created_by)?.display_name ?? null) : 'Claude'}
                onStage={(stage) => update.mutate({ id: v.id, patch: { stage } }, { onError })}
                onPrice={(price_minor) => update.mutate({ id: v.id, patch: { price_minor } }, { onError })}
                onDelete={() => del.mutate(v.id, { onError })}
              />
            ))}
          </ul>
          </>
        ) : (
          <p className="py-2 text-sm text-muted-foreground">Add venues you like, with a link. The other person sees them straight away.</p>
        )}
      </CardContent>
    </Card>
  )
}

function VenueRow({
  venue: v,
  by,
  onStage,
  onPrice,
  onDelete,
}: {
  venue: Venue
  by: string | null
  onStage: (stage: string) => void
  onPrice: (minor: number | null) => void
  onDelete: () => void
}) {
  const out = v.stage === 'ruled_out'
  return (
    <li className={cn('flex items-start gap-1 py-2 text-sm', out && 'opacity-60')}>
      <span className="min-w-0 flex-1 py-1">
        <span className="block break-words">
          {v.url ? (
            <a href={v.url} target="_blank" rel="noreferrer noopener" className="font-medium hover:underline">
              {v.name}
              <ExternalLink className="ml-1 inline size-3 align-baseline text-muted-foreground" aria-hidden />
            </a>
          ) : (
            <span className="font-medium">{v.name}</span>
          )}
          {by ? <span className="text-xs text-muted-foreground"> · {by}</span> : null}
        </span>
        {v.note ? <span className="mt-0.5 block break-words text-xs text-muted-foreground">{v.note}</span> : null}
        <NativeSelect
          aria-label={`Stage with ${v.name}`}
          className={cn('mt-1 h-8 w-auto py-0 pl-2 text-xs', v.stage === 'todo' ? 'text-muted-foreground' : v.stage === 'booked' ? 'text-success' : 'font-medium')}
          value={v.stage}
          onChange={(e) => onStage(e.target.value)}
        >
          {VENUE_STAGES.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </NativeSelect>
      </span>
      <VenuePrice name={v.name} price={v.price_minor ?? null} estimate={v.estimate_minor ?? null} onSave={onPrice} />
      <Button size="icon" variant="ghost" className="size-9 shrink-0 text-muted-foreground sm:size-8" aria-label={`Remove ${v.name}`} onClick={onDelete}>
        <X />
      </Button>
    </li>
  )
}

/**
 * What a venue costs, in whole pounds: tap to type it, saved on leaving the
 * box (or Enter); emptied clears it. Until someone puts one in it shows the
 * guess, muted with a "~", or "£?" when there's no guess either.
 */
function VenuePrice({ name, price, estimate, onSave }: { name: string; price: number | null; estimate: number | null; onSave: (minor: number | null) => void }) {
  const [text, setText] = useState<string | null>(null)
  const save = () => {
    if (text === null) return
    const t = text.trim()
    const minor = t ? parseMoney(t) : null
    setText(null)
    if (t && (minor === null || minor < 0)) return void toast.error('Type the price in pounds, e.g. 12500')
    if (minor !== price) onSave(minor)
  }
  if (text !== null) {
    return (
      <Input
        autoFocus
        aria-label={`Price of ${name}`}
        inputMode="decimal"
        enterKeyHint="done"
        placeholder="£"
        className="h-9 w-24 shrink-0 text-right tabular sm:h-8"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur()
          if (e.key === 'Escape') setText(null)
        }}
      />
    )
  }
  return (
    <Button
      size="sm"
      variant="ghost"
      className={cn('h-9 shrink-0 px-2 text-xs tabular sm:h-8', price == null ? 'text-muted-foreground' : 'font-medium')}
      aria-label={
        price != null ? `Price of ${name}: ${money(price)}` : estimate != null ? `Guess for ${name}: ${money(estimate)}. Add the real price` : `Add the price of ${name}`
      }
      onClick={() => setText(price == null ? '' : toMoneyInput(price).replace(/\.00$/, ''))}
    >
      {price != null ? money(price) : estimate != null ? <span className="italic">{estimateText(estimate)}</span> : '£?'}
    </Button>
  )
}

/** The Wedding page's first view: the jobs to do. Venues are their own tab; budget, guests and the rest are under Details. */
export function WeddingPlan() {
  return (
    <div className="grid grid-cols-1 gap-3 md:max-w-2xl">
      <Jobs />
    </div>
  )
}
