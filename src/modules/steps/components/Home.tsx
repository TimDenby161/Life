import { format } from 'date-fns'
import { Briefcase, Check, ExternalLink, Gem, HeartPulse, Languages, type LucideIcon, Plane, ShoppingBag, Sparkles, Trophy, Users, UtensilsCrossed, Wallet } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { ErrorState, ListSkeleton } from '@/components/states'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Segmented } from '@/components/ui/misc'
import { formatDayInline, toISODate } from '@/lib/dates'
import { cn } from '@/lib/utils'
import { useTrips } from '@/modules/agents/api'
import { RemindersButton } from '@/modules/agents/components/RemindersButton'
import { MorningRunSummary } from '@/modules/agents/components/MorningRunSummary'
import { upcomingToday } from '@/modules/agents/lib/upcomingToday'
import { inBrowser, nextTripPlan } from '@/modules/agents/lib/tripPlan'
import { useCalendarEvents, useCalendarIntegrations } from '@/modules/calendar/api'
import { AddTask } from '@/modules/dashboard/DashboardPage'
import { useGoals } from '@/modules/goals/api'
import { useHousehold } from '@/modules/household/HouseholdProvider'
import { useCompleteOccurrence, useOpenOccurrences, useRecentlyDone, useReopenOccurrence, useTaskCategories } from '@/modules/tasks/hooks'
import { type StepRow, useReadingTopic, useSetReadingTopic, useSetStep, useSteps } from '../api'
import { choresToday, shown, speakingStep, stepsFor } from '../lib/home'

/** Each area's icon, and the page a step there starts on. */
const AREA: Record<string, { icon: LucideIcon; path?: string }> = {
  reading: { icon: Sparkles },
  finance: { icon: Wallet, path: '/finances' },
  wedding: { icon: Gem, path: '/wedding' },
  meals: { icon: UtensilsCrossed, path: '/meals' },
  holidays: { icon: Plane, path: '/holidays' },
  shopping: { icon: ShoppingBag, path: '/shopping' },
  health: { icon: HeartPulse, path: '/health' },
  table_tennis: { icon: Trophy, path: '/table-tennis' },
  side_hustles: { icon: Briefcase, path: '/hustles' },
  people: { icon: Users, path: '/people' },
  languages: { icon: Languages, path: '/languages' },
}

/** Today, turning over at midnight while Home is left open. */
function useNow() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60_000)
    return () => clearInterval(t)
  }, [])
  return now
}

/**
 * Home, on one phone screen: the date and what's on, a next step for each of a
 * few goals, and three jobs around the house. Everything is one tap to tick.
 */
export function Home() {
  const { me, partner } = useHousehold()
  const now = useNow()
  const today = toISODate(now)
  const [who, setWho] = useState(me.id)
  const [adding, setAdding] = useState(false)
  const trips = useTrips()
  const trip = nextTripPlan(trips.data ?? [], today)
  useTickFromLink(today)

  return (
    <div className="grid grid-cols-1 gap-3 short:-mt-2 short:gap-2">
      <div>
        <div className="flex items-center justify-between gap-3">
          <p className="text-xl font-semibold tracking-tight">{format(now, 'EEE d MMMM')}</p>
          {partner ? (
            <Segmented
              aria-label="Whose day"
              size="sm"
              itemClassName="h-9 px-3.5 text-[13px]"
              value={who}
              onChange={setWho}
              options={[me, partner].map((m) => ({ value: m.id, label: m.display_name }))}
            />
          ) : null}
        </div>
        <Diary person={who} now={now} />
      </div>
      <RemindersButton />
      <NextSteps person={who} today={today} />
      {who === me.id ? <Topic /> : null}
      <Chores today={today} />
      {adding ? <AddTask onAdded={() => setAdding(false)} /> : null}
      <div className="flex items-center justify-between gap-3 text-sm font-medium text-primary">
        <Link to="/tasks" className="py-2 short:py-1">All tasks</Link>
        {trip?.plan_url ? (
          <a href={inBrowser(trip.plan_url)} target="_blank" rel="noreferrer noopener" className="min-w-0 truncate py-2 short:py-1">{trip.name}</a>
        ) : null}
        <button type="button" aria-expanded={adding} onClick={() => setAdding(!adding)} className="shrink-0 py-2 short:py-1">{adding ? 'Close' : 'Add a task'}</button>
      </div>
      <MorningRunSummary />
    </div>
  )
}

/** The email's Done button opens Home with ?done=<step>: tick it, then tidy the address. */
function useTickFromLink(today: string) {
  const [params, setParams] = useSearchParams()
  const steps = useSteps(today)
  const set = useSetStep(today)
  const id = params.get('done')
  const loaded = steps.data
  const { mutate } = set
  useEffect(() => {
    if (!id || !loaded) return
    const step = loaded.find((s) => s.id === id)
    if (!step) toast('That step is from another day')
    else if (step.status !== 'done') mutate({ id, status: 'done' }, { onSuccess: () => toast.success(`Done: ${shown(step).title}`) })
    setParams((p) => { p.delete('done'); return p }, { replace: true })
  }, [id, loaded, mutate, setParams])
}

/** What's left in the calendar today, on one line. */
function Diary({ person, now }: { person: string; now: Date }) {
  const today = toISODate(now)
  const integrations = useCalendarIntegrations()
  const events = useCalendarEvents(today, today)
  const result = events.data
  const items = result?.status === 'ok' ? upcomingToday(result.events.filter((e) => !e.hidden), integrations.data ?? [], person, now) : []
  const next = items.find((e) => !e.allDay) ?? items[0]
  const text = events.isPending || integrations.isPending
    ? '\u00a0'
    : events.error || integrations.error
      ? 'Couldn’t load the calendar'
      : result?.status !== 'ok'
        ? (result?.message ?? '\u00a0')
        : next
          ? `${next.title}${next.allDay ? ' today' : ` at ${format(new Date(next.start), 'HH:mm')}`}${items.length > 1 ? `, and ${items.length - 1} more` : ''}`
          : 'Nothing else in the diary today'
  return <Link to="/calendar" className="block truncate text-sm text-muted-foreground">{text}</Link>
}

function NextSteps({ person, today }: { person: string; today: string }) {
  const query = useSteps(today)
  const [openId, setOpenId] = useState<string | null>(null)
  const { day, steps, cleared } = stepsFor(query.data ?? [], person, today)
  const done = steps.filter((s) => s.status === 'done').length
  return (
    <Card className="px-3.5 py-3 short:py-2">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-[15px] font-semibold tracking-tight">Next steps</h2>
        <span aria-live="polite" className="text-[13px] text-muted-foreground">
          {!steps.length ? '' : day !== today ? `Left from ${formatDayInline(day)}` : done === steps.length ? 'All done today' : `${done} of ${steps.length} done`}
        </span>
      </div>
      {query.error ? (
        <ErrorState error={query.error} onRetry={() => query.refetch()} />
      ) : query.isPending ? (
        <ListSkeleton rows={4} className="mt-2" />
      ) : steps.length ? (
        <ul className="-mb-1.5 divide-y">
          {steps.map((s) => (
            <Step key={s.id} step={s} today={today} open={openId === s.id} onToggle={() => setOpenId(openId === s.id ? null : s.id)} />
          ))}
        </ul>
      ) : (
        <p className="mt-1.5 text-sm text-muted-foreground">
          {cleared ? 'Nothing more today. New steps come tomorrow morning.' : <>New steps come each morning, from your <Link to="/goals" className="font-medium text-primary">goals</Link>.</>}
        </p>
      )}
    </Card>
  )
}

const pill = 'h-9 rounded-full px-3 text-[13px]'

function Step({ step, today, open, onToggle }: { step: StepRow; today: string; open: boolean; onToggle: () => void }) {
  const set = useSetStep(today)
  const { icon: Icon, path: page } = AREA[step.area] ?? { icon: Sparkles }
  const { title, minutes } = shown(step)
  // A language starts on its speaking practice, which ticks the step when it's finished.
  const language = speakingStep(step)
  const path = language ? `/languages?view=agent&speak=${language}` : page
  const done = step.status === 'done'
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_48px] items-center">
      <button type="button" aria-expanded={open} onClick={onToggle} className="flex min-w-0 items-center gap-3 py-2.5 text-left short:py-[3px]">
        <Icon aria-hidden className={cn('size-[22px] shrink-0', done ? 'text-muted-foreground' : 'text-primary')} />
        <span className="grid min-w-0 flex-1 gap-px">
          <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <span className="truncate">{step.label}</span>
            {step.owner_id === null ? <span className="rounded-full bg-accent px-1.5 text-[11px] font-medium text-accent-foreground">Both</span> : null}
          </span>
          <span className={cn('text-pretty text-[15px] leading-snug', !open && 'line-clamp-2 short:line-clamp-1', done && 'text-muted-foreground line-through')}>
            {step.area === 'reading' ? `Read: ${title}` : title}
          </span>
        </span>
        <span className="shrink-0 text-xs text-muted-foreground tabular">{minutes}m</span>
      </button>
      <button
        type="button"
        aria-pressed={done}
        aria-label={`Done: ${title}`}
        onClick={() => set.mutate({ id: step.id, status: done ? 'open' : 'done' })}
        className="-mr-2 grid size-12 place-items-center justify-self-end"
      >
        <Tick on={done} className="size-[30px] border-2 [&>svg]:size-4" />
      </button>
      {open ? (
        <div className="col-span-2 flex flex-wrap gap-1.5 pb-3 pl-[34px]">
          {step.extra_url && step.extra_title ? (
            <p className="w-full text-[13px] text-muted-foreground">
              Also today, {step.extra_minutes ?? 5} minutes:{' '}
              <a href={step.extra_url} target="_blank" rel="noreferrer noopener" className="font-medium text-primary">{step.extra_title}</a>
            </p>
          ) : null}
          {step.url ? (
            <Button asChild size="sm" className={pill}><a href={step.url} target="_blank" rel="noreferrer noopener"><ExternalLink /> Open article</a></Button>
          ) : path ? (
            <Button asChild size="sm" className={pill}><Link to={path}>Start</Link></Button>
          ) : null}
          {step.shorter_title && !done ? (
            <Button size="sm" variant="outline" className={pill} onClick={() => set.mutate({ id: step.id, shorter: !step.shorter })}>{step.shorter ? 'Full version' : 'Shorter'}</Button>
          ) : null}
          {!done ? <Button size="sm" variant="outline" className={pill} onClick={() => set.mutate({ id: step.id, status: 'skipped' })}>Not today</Button> : null}
        </div>
      ) : null}
    </li>
  )
}

function Tick({ on, className }: { on: boolean; className?: string }) {
  return (
    <span aria-hidden className={cn('grid shrink-0 place-items-center rounded-full border-input', on && 'border-success bg-success text-white', className)}>
      {on ? <Check strokeWidth={3} /> : null}
    </span>
  )
}

/** Asked once: what I'd like an article about each day. Changed later in Settings. */
function Topic() {
  const topic = useReadingTopic()
  const save = useSetReadingTopic()
  const [text, setText] = useState('')
  const [justSaved, setJustSaved] = useState(false)
  if (topic.isPending || topic.error || (topic.data && !justSaved)) return null
  return (
    <Card className="px-3.5 py-3 short:py-2">
      <h2 className="text-[15px] font-semibold tracking-tight">{topic.data ? `Your topic: ${topic.data}` : 'What would you like to become an expert in?'}</h2>
      {topic.data ? (
        <p className="mt-1 text-[13px] text-muted-foreground">Your first article comes tomorrow morning.</p>
      ) : (
        <>
          <form
            className="mt-2 flex gap-2 short:mt-1.5"
            onSubmit={(e) => {
              e.preventDefault()
              if (text.trim()) save.mutate(text, { onSuccess: () => setJustSaved(true) })
            }}
          >
            <Input aria-label="Your topic" placeholder="Any topic you like" maxLength={80} value={text} onChange={(e) => setText(e.target.value)} className="h-10 min-w-0 flex-1 rounded-full" />
            <Button type="submit" className="h-10 rounded-full" disabled={!text.trim() || save.isPending}>Save</Button>
          </form>
          <p className="mt-1.5 text-[13px] text-muted-foreground short:hidden">From tomorrow you’ll get an article about it every day.</p>
        </>
      )}
    </Card>
  )
}

const HOME_CATEGORY = /^(cleaning|household|home)$/i

/** Three household jobs a day, whoever gets to them first. */
function Chores({ today }: { today: string }) {
  const { me } = useHousehold()
  const open = useOpenOccurrences()
  const recent = useRecentlyDone(1)
  const categories = useTaskCategories()
  const goals = useGoals()
  const complete = useCompleteOccurrence()
  const reopen = useReopenOccurrence()
  if (!open.data || !recent.data || !categories.data || goals.isPending) return null
  const home = new Set(categories.data.filter((c) => c.owner_id === null && HOME_CATEGORY.test(c.name.trim())).map((c) => c.id))
  const chores = choresToday(open.data, recent.data, home, today, new Set((goals.data ?? []).flatMap((g) => (g.measure === 'job' && g.task_id ? [g.task_id] : []))))
  if (!chores.length) return null
  return (
    <Card className="px-3.5 py-3 short:py-2">
      <h2 className="text-[15px] font-semibold tracking-tight">Around the house</h2>
      <div className="mt-2 flex flex-wrap gap-2 short:mt-1.5 short:gap-1.5">
        {chores.map((c) => (
          <button
            key={c.id}
            type="button"
            aria-pressed={c.done}
            disabled={complete.isPending || reopen.isPending}
            onClick={() => (c.done ? reopen.mutate(c.id) : complete.mutate({ occurrenceId: c.id, completedBy: me.id }))}
            className={cn('flex h-10 min-w-0 max-w-full items-center gap-1.5 rounded-full border border-input pl-2 pr-3.5 text-sm short:h-9', c.done && 'text-muted-foreground line-through')}
          >
            <Tick on={c.done} className="size-5 border-[1.5px] [&>svg]:size-3" />
            <span className="truncate">{c.title}</span>
          </button>
        ))}
      </div>
    </Card>
  )
}
