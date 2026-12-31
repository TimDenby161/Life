import { format } from 'date-fns'
import { Briefcase, Check, ExternalLink, Gem, HeartPulse, Languages, type LucideIcon, Plane, ShoppingBag, Sparkles, Trophy, Users, UtensilsCrossed, Wallet } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { ErrorState, ListSkeleton } from '@/components/states'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { formatDayInline, toISODate } from '@/lib/dates'
import { cn } from '@/lib/utils'
import { useTrips } from '@/modules/agents/api'
import { RemindersButton } from '@/modules/agents/components/RemindersButton'
import { MorningRunSummary } from '@/modules/agents/components/MorningRunSummary'
import { upcomingToday } from '@/modules/agents/lib/upcomingToday'
import { inBrowser, nextTrip, tripCountdown } from '@/modules/agents/lib/tripPlan'
import { useCalendarEvents, useCalendarIntegrations } from '@/modules/calendar/api'
import { AddTask } from '@/modules/dashboard/DashboardPage'
import { useGoals } from '@/modules/goals/api'
import { useHousehold } from '@/modules/household/HouseholdProvider'
import { useCompleteOccurrence, useOpenOccurrences, useRecentlyDone, useReopenOccurrence, useTaskCategories } from '@/modules/tasks/hooks'
import { type StepRow, useReadingTopic, useSetReadingTopic, useSetStep, useSteps } from '../api'
import { choresToday, greeting, shown, speakingStep, stepsFor } from '../lib/home'

/** Each area's icon and colour, and the page a step there starts on. */
const AREA: Record<string, { icon: LucideIcon; colour: string; path?: string }> = {
  reading: { icon: Sparkles, colour: 'bg-area-indigo' },
  finance: { icon: Wallet, colour: 'bg-area-green', path: '/finances' },
  wedding: { icon: Gem, colour: 'bg-area-pink', path: '/wedding' },
  meals: { icon: UtensilsCrossed, colour: 'bg-area-amber', path: '/meals' },
  holidays: { icon: Plane, colour: 'bg-area-blue', path: '/holidays' },
  shopping: { icon: ShoppingBag, colour: 'bg-area-purple', path: '/shopping' },
  health: { icon: HeartPulse, colour: 'bg-area-teal', path: '/health' },
  table_tennis: { icon: Trophy, colour: 'bg-area-blue', path: '/table-tennis' },
  side_hustles: { icon: Briefcase, colour: 'bg-area-amber', path: '/hustles' },
  people: { icon: Users, colour: 'bg-area-purple', path: '/people' },
  languages: { icon: Languages, colour: 'bg-area-red', path: '/languages' },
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
 * Home, on one phone screen: the next trip, how each of you is getting on, a next
 * step for each of a few goals (yours, then the ones for you both), and three
 * jobs around the house. Everything is one tap to tick.
 */
export function Home() {
  const { me, partner } = useHousehold()
  const now = useNow()
  const today = toISODate(now)
  const [who, setWho] = useState(me.id)
  const [adding, setAdding] = useState(false)
  useTickFromLink(today)
  const people = partner ? [me, partner] : [me]
  const person = people.find((p) => p.id === who) ?? me

  return (
    <div className="-mt-1.5 grid max-w-2xl grid-cols-1 gap-2.5 short:-mt-3 short:gap-[5px]">
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <p className="shrink-0 font-semibold">{format(now, 'EEEE d MMMM')}</p>
        <Diary person={who} now={now} />
      </div>
      <Trip person={who} name={person.display_name} now={now} />
      {partner ? (
        <div role="group" aria-label="Whose day" className="grid grid-cols-2 gap-2">
          {people.map((p) => <Face key={p.id} id={p.id} name={p.display_name} today={today} on={who === p.id} onPick={() => setWho(p.id)} />)}
        </div>
      ) : null}
      <RemindersButton />
      <NextSteps person={who} name={person.display_name} today={today} />
      {who === me.id ? <Topic /> : null}
      <Chores today={today} />
      {adding ? <AddTask onAdded={() => setAdding(false)} /> : null}
      <div className="flex items-center justify-between gap-3 text-sm font-medium text-primary">
        <Link to="/tasks" className="py-1 short:py-0">All tasks</Link>
        <button type="button" aria-expanded={adding} onClick={() => setAdding(!adding)} className="shrink-0 py-1 short:py-0">{adding ? 'Close' : 'Add a task'}</button>
      </div>
      <MorningRunSummary />
    </div>
  )
}

/** The next trip and how long until it, opening its plan; a greeting when there's none. */
function Trip({ person, name, now }: { person: string; name: string; now: Date }) {
  const trips = useTrips()
  const today = toISODate(now)
  const trip = nextTrip(trips.data ?? [], person, today)
  const box = 'relative block h-[88px] overflow-hidden rounded-2xl bg-scene-sky text-scene-ink short:h-16'
  const inside = (
    <>
      <svg aria-hidden viewBox="0 0 360 110" preserveAspectRatio="xMaxYMax meet" className="absolute inset-0 size-full">
        <circle cx="318" cy="34" r="17" className="fill-scene-sun" />
        <path d="M120 92 186 40l34 28 34-34 50 40 24-14 32 22v40H120Z" className="fill-scene-far" />
        <path d="M70 110q60-22 130-16t160-14v30Z" className="fill-scene-near" />
      </svg>
      <span className="absolute inset-y-0 left-4 grid max-w-[55%] content-center">
        {trips.isPending ? null : trip ? (
          <>
            <span className="text-[13px] font-semibold short:sr-only">Next trip</span>
            <span className="truncate text-2xl font-bold leading-tight tracking-tight short:text-xl">{trip.name}</span>
            <span className="text-[15px] font-semibold short:text-sm">{tripCountdown(trip.starts_on, today)}</span>
          </>
        ) : (
          <span className="text-2xl font-bold leading-tight tracking-tight short:text-xl">{greeting(now.getHours())}, {name}</span>
        )}
      </span>
    </>
  )
  if (!trip) return <div className={box}>{inside}</div>
  return trip.plan_url
    ? <a href={inBrowser(trip.plan_url)} target="_blank" rel="noreferrer noopener" className={box}>{inside}</a>
    : <Link to="/holidays" className={box}>{inside}</Link>
}

/** One of you, with a ring that fills as the day's steps are ticked. A tap shows that person's day. */
function Face({ id, name, today, on, onPick }: { id: string; name: string; today: string; on: boolean; onPick: () => void }) {
  const { steps } = stepsFor(useSteps(today).data ?? [], id, today)
  const done = steps.filter((s) => s.status === 'done').length
  const part = steps.length ? (done / steps.length) * 100 : 0
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onPick}
      className={cn('flex min-w-0 items-center gap-2.5 rounded-2xl border-2 px-2.5 py-1 text-left short:py-0', on ? 'bg-card' : 'border-transparent')}
    >
      <span aria-hidden className="relative grid size-11 shrink-0 place-items-center text-sm font-bold short:size-9">
        <svg viewBox="0 0 44 44" className="absolute inset-0 -rotate-90 fill-none [stroke-width:5]">
          <circle cx="22" cy="22" r="19" className="stroke-input" />
          {part ? <circle cx="22" cy="22" r="19" pathLength={100} strokeDasharray={`${part} 100`} strokeLinecap="round" className="stroke-success transition-[stroke-dasharray] duration-500" /> : null}
        </svg>
        {name.charAt(0)}
      </span>
      <span className="grid min-w-0">
        <span className="truncate font-semibold leading-tight">{name}</span>
        <span className="truncate text-[13px] leading-tight text-muted-foreground">{!steps.length ? 'No steps yet' : done === steps.length ? 'All done' : `${done} of ${steps.length} done`}</span>
      </span>
    </button>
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
          : 'Nothing else in the diary'
  return <Link to="/calendar" className="min-w-0 truncate text-muted-foreground">{text}</Link>
}

/** That person's steps, then the ones for you both. */
function NextSteps({ person, name, today }: { person: string; name: string; today: string }) {
  const query = useSteps(today)
  const [openId, setOpenId] = useState<string | null>(null)
  const { day, steps, cleared } = stepsFor(query.data ?? [], person, today)
  if (query.error) return <Card className="px-3.5 py-3"><ErrorState error={query.error} onRetry={() => query.refetch()} /></Card>
  if (query.isPending) return <Card className="px-3.5 py-3"><ListSkeleton rows={4} /></Card>
  if (!steps.length)
    return (
      <Card className="px-3.5 py-3 text-sm text-muted-foreground">
        {cleared ? 'Nothing more today. New steps come tomorrow morning.' : <>New steps come each morning, from your <Link to="/goals" className="font-medium text-primary">goals</Link>.</>}
      </Card>
    )
  const done = steps.every((s) => s.status === 'done')
  const lists = [
    { title: `For ${name}`, steps: steps.filter((s) => s.owner_id !== null) },
    { title: 'Together', steps: steps.filter((s) => s.owner_id === null) },
  ].filter((l) => l.steps.length)
  return lists.map((l, i) => (
    <section key={l.title}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className={heading}>{l.title}</h2>
        {i === 0 ? <span aria-live="polite" className="text-[13px] text-muted-foreground">{day !== today ? `Left from ${formatDayInline(day)}` : done ? 'All done today. Nice work!' : ''}</span> : null}
      </div>
      <Card className="mt-1 overflow-hidden rounded-2xl short:mt-0.5">
        <ul className="divide-y">
          {l.steps.map((s) => (
            <Step key={s.id} step={s} today={today} open={openId === s.id} onToggle={() => setOpenId(openId === s.id ? null : s.id)} />
          ))}
        </ul>
      </Card>
    </section>
  ))
}

const heading = 'text-[15px] font-semibold tracking-tight short:text-sm'
const pill = 'h-9 rounded-full px-3 text-[13px]'

function Step({ step, today, open, onToggle }: { step: StepRow; today: string; open: boolean; onToggle: () => void }) {
  const set = useSetStep(today)
  const { icon: Icon, colour, path: page } = AREA[step.area] ?? { icon: Sparkles, colour: 'bg-area-indigo', path: undefined }
  const { title, minutes } = shown(step)
  // A language starts on its speaking practice, which ticks the step when it's finished.
  const language = speakingStep(step)
  const path = language ? `/languages?view=agent&speak=${language}` : page
  const done = step.status === 'done'
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_48px] items-center">
      <button type="button" aria-expanded={open} onClick={onToggle} className="flex min-w-0 items-center gap-3 py-[5px] pl-2.5 text-left short:gap-2.5 short:py-[3px] short:pl-2">
        <span aria-hidden className={cn('grid size-[38px] shrink-0 place-items-center rounded-xl text-white short:size-[30px]', colour)}>
          <Icon className="size-[21px] short:size-[18px]" />
        </span>
        <span className="grid min-w-0 flex-1 gap-px short:gap-0">
          <span className={cn('text-pretty text-[15px] font-medium leading-tight short:text-[13.5px]', !open && 'line-clamp-2', done && 'text-muted-foreground line-through')}>
            {step.area === 'reading' ? `Read: ${title}` : title}
          </span>
          <span className="truncate text-xs text-muted-foreground tabular">{step.label} · {minutes} min</span>
        </span>
      </button>
      <button
        type="button"
        aria-pressed={done}
        aria-label={`Done: ${title}`}
        onClick={() => set.mutate({ id: step.id, status: done ? 'open' : 'done' })}
        className="grid size-12 place-items-center justify-self-end short:h-10"
      >
        <Tick on={done} className="size-[30px] border-2 [&>svg]:size-4 short:size-[26px]" />
      </button>
      {open ? (
        <div className="col-span-2 flex flex-wrap gap-1.5 pb-3 pl-[60px] pr-3 short:pl-12">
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
    <section>
      <h2 className={heading}>Around the house</h2>
      <div className="mt-1 grid auto-cols-fr grid-flow-col gap-2 short:mt-0.5 short:gap-1.5">
        {chores.map((c) => (
          <button
            key={c.id}
            type="button"
            aria-pressed={c.done}
            disabled={complete.isPending || reopen.isPending}
            onClick={() => (c.done ? reopen.mutate(c.id) : complete.mutate({ occurrenceId: c.id, completedBy: me.id }))}
            className={cn('flex min-h-11 min-w-0 items-center gap-1.5 rounded-xl border bg-card px-2 py-1 text-left text-[13px] font-medium leading-[1.15] short:min-h-9 short:py-0.5 short:text-xs', c.done && 'text-muted-foreground line-through')}
          >
            <Tick on={c.done} className="size-5 border-2 [&>svg]:size-3" />
            <span className="line-clamp-3">{c.title}</span>
          </button>
        ))}
      </div>
    </section>
  )
}
