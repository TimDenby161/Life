import { CalendarDays, Check, ChevronDown, CookingPot, Dumbbell, Zap } from 'lucide-react'
import type { ReactNode } from 'react'
import { Avatar } from '@/components/Avatar'
import { signupsOpen } from '@/lib/env'
import { cn } from '@/lib/utils'
import { AREAS } from '@/modules/areas/lib/areas'
import { menuModules } from '@/modules/registry'

/** The app icon's two toothbrushes in one cup, without its tile, standing on the hero's bottom edge. */
function Cup({ className }: { className?: string }) {
  return (
    <svg viewBox="42 28 116 158" className={className} aria-hidden>
      <g transform="translate(92,172) rotate(-14)">
        <rect x="-5" y="-136" width="10" height="136" rx="5" fill="#e11d48" />
        <rect x="5" y="-132" width="9" height="26" rx="2" fill="#fff" />
      </g>
      <g transform="translate(108,172) rotate(14)">
        <rect x="-5" y="-136" width="10" height="136" rx="5" fill="#ffc93c" />
        <rect x="-14" y="-132" width="9" height="26" rx="2" fill="#fff" />
      </g>
      <path d="M66,106 h68 l-7,72 a8,8 0 0 1 -8,7 h-38 a8,8 0 0 1 -8,-7z" fill="#bfe3ff" opacity=".92" />
      <path d="M66,106 h68" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
      <path transform="translate(100,144) scale(1.3)" d="M0,8 C-14,-2 -12,-12 -5,-12 C-2,-12 0,-10 0,-8 C0,-10 2,-12 5,-12 C12,-12 14,-2 0,8Z" fill="#e11d48" />
    </svg>
  )
}

const Rob = ({ out = false }: { out?: boolean }) => <Avatar name="Rob" color="indigo" size="sm" className={cn(out && 'opacity-25 grayscale')} />
const Nina = ({ out = false }: { out?: boolean }) => <Avatar name="Nina" color="rose" size="sm" className={cn(out && 'opacity-25 grayscale')} />

function Rows({ children }: { children: ReactNode }) {
  return <ul className="divide-y rounded-xl border bg-card px-4 text-sm">{children}</ul>
}

function Row({ children }: { children: ReactNode }) {
  return <li className="flex min-h-11 items-center gap-3 py-2">{children}</li>
}

function WhoIsIn() {
  return (
    <Rows>
      <Row><span className="flex-1">Thursday dinner</span><Rob /><Nina /></Row>
      <Row>
        <span className="flex-1">Friday dinner</span>
        <span className="flex items-center gap-1 text-xs text-muted-foreground"><CalendarDays className="size-3.5" aria-hidden /> Nina is out</span>
        <Rob /><Nina out />
      </Row>
      <Row><span className="flex-1">Saturday lunch</span><Rob /><Nina /></Row>
    </Rows>
  )
}

function TodaysJobs() {
  const jobs = [
    { title: 'Renew the car insurance', time: '20 min', who: <Rob />, done: true },
    { title: 'Reply to the florist', time: '10 min', who: <Nina />, done: false },
    { title: 'Choose the hotel for May', time: '30 min', who: <><Rob /><Nina /></>, done: false },
  ]
  return (
    <Rows>
      {jobs.map((j) => (
        <Row key={j.title}>
          <span className={cn('grid size-5 shrink-0 place-items-center rounded-full border', j.done && 'border-primary bg-primary text-primary-foreground')}>
            {j.done ? <Check className="size-3" aria-hidden /> : null}
          </span>
          <span className={cn('min-w-0 flex-1', j.done && 'text-muted-foreground line-through')}>{j.title}</span>
          <span className="text-xs tabular-nums text-muted-foreground">{j.time}</span>
          <span className="flex gap-1">{j.who}</span>
        </Row>
      ))}
    </Rows>
  )
}

function MealsAndList() {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Rows>
        <Row><Zap className="size-4 text-primary" aria-hidden /><span className="flex-1">Prawn noodles</span><span className="text-xs text-muted-foreground">Thu</span></Row>
        <Row><CookingPot className="size-4 text-primary" aria-hidden /><span className="flex-1">Chicken pie</span><span className="text-xs text-muted-foreground">Sat</span></Row>
      </Rows>
      <Rows>
        <Row><span className="flex-1">Prawns</span><span className="text-muted-foreground">300 g</span></Row>
        <Row><span className="flex-1">Leeks</span><span className="text-muted-foreground">2</span></Row>
      </Rows>
    </div>
  )
}

function ExerciseWeek() {
  const days = [
    { day: 'Mon', what: 'Rest' },
    { day: 'Tue', what: 'Run', at: '18:30' },
    { day: 'Wed', what: 'Busy' },
    { day: 'Thu', what: 'Gym', at: '19:00' },
    { day: 'Fri', what: 'Rest' },
  ]
  return (
    <ul className="grid grid-cols-5 divide-x overflow-hidden rounded-xl border bg-card text-center text-sm">
      {days.map((d) => (
        <li key={d.day} className={cn('grid content-start justify-items-center gap-1 px-1 py-3', d.at ? 'bg-accent text-accent-foreground' : 'text-muted-foreground')}>
          <span className="text-xs">{d.day}</span>
          <span className="font-medium">{d.what}</span>
          {d.at ? <span className="flex items-center gap-1 text-xs tabular-nums"><Dumbbell className="hidden size-3 sm:block" aria-hidden />{d.at}</span> : null}
        </li>
      ))}
    </ul>
  )
}

function SavingsGoals() {
  const goals = [
    { name: 'Wedding', saved: '£6,000', of: '£10,000', pct: 60 },
    { name: 'Holiday', saved: '£900', of: '£1,200', pct: 75 },
  ]
  return (
    <Rows>
      {goals.map((g) => (
        <li key={g.name} className="grid gap-2 py-3">
          <span className="flex justify-between gap-3">
            <span>{g.name}</span>
            <span className="tabular-nums text-muted-foreground">{g.saved} of {g.of}</span>
          </span>
          <span className="h-1.5 overflow-hidden rounded-full bg-muted">
            <span className="block h-full rounded-full bg-primary" style={{ width: `${g.pct}%` }} />
          </span>
        </li>
      ))}
    </Rows>
  )
}

const DAY: { when: string; title: string; text: string; example: ReactNode }[] = [
  { when: 'Overnight', title: 'It reads the calendar', text: 'Life sees who is home for lunch and dinner over the next few days, so nobody has to ask.', example: <WhoIsIn /> },
  { when: 'Each morning', title: 'It picks the day’s jobs', text: 'A short list for each of us, and one for the jobs that need us both.', example: <TodaysJobs /> },
  { when: 'Before the shop', title: 'It plans the meals', text: 'Say what’s in the fridge and what we fancy. It suggests meals, then writes the recipes and the shopping list.', example: <MealsAndList /> },
  { when: 'After work', title: 'It finds time to exercise', text: 'Workouts go in the free hours around everything else in the calendar.', example: <ExerciseWeek /> },
  { when: 'Any time', title: 'It shows where the money is', text: 'What comes in, what goes out, and how close each savings goal is.', example: <SavingsGoals /> },
]

/** What someone signed out sees: what Life is, with the sign-in form in the first screen, then a day in it and what's inside. */
export function Landing({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-background">
      <main>
        {/* Fills the screen at every size. On a phone the cup stands on the form and takes up whatever height is spare. */}
        <section className="flex min-h-dvh flex-col bg-[#312e81] bg-[repeating-linear-gradient(to_bottom,transparent_0_56px,rgb(0_0_0/0.1)_56px_112px)] text-white">
          <div className="mx-auto flex w-full max-w-md flex-1 flex-col px-5 pt-[max(1.5rem,env(safe-area-inset-top))] sm:px-8 lg:grid lg:max-w-[90rem] lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.8fr)_minmax(22rem,26rem)] lg:gap-x-12 lg:px-16 lg:pt-0">
            <div className="lg:self-center lg:py-16">
              <p className="text-lg font-semibold lg:text-2xl">Life</p>
              <h1 className="mt-1 text-balance text-[2.75rem] font-semibold leading-[1.05] tracking-tight lg:mt-4 lg:text-7xl xl:text-8xl">Two people, one plan</h1>
              <p className="mt-3 max-w-lg text-pretty leading-relaxed text-indigo-100 lg:mt-6 lg:text-xl lg:leading-relaxed">
                One private app for our jobs, meals, money, wedding and trips. Each morning it picks out what needs doing.
              </p>
            </div>
            <div className="relative mt-4 min-h-20 flex-1 max-lg:[@media(max-height:740px)]:min-h-0 lg:mt-0">
              <Cup className="absolute max-lg:[@media(max-height:740px)]:hidden inset-x-0 bottom-0 mx-auto h-full max-h-72 max-w-full lg:h-auto lg:max-h-[80%] lg:w-full" />
            </div>
            <div className="text-foreground lg:self-center lg:py-16">{children}</div>
          </div>
          <a href="#day" className="mx-auto flex items-center gap-1.5 px-4 py-3 text-sm font-medium text-indigo-100 hover:text-white lg:hidden">
            See what it does <ChevronDown className="size-4" aria-hidden />
          </a>
        </section>

        <section className="mx-auto max-w-6xl px-5 pt-14 sm:px-8 lg:pt-24" aria-labelledby="day">
          <h2 id="day" className="text-3xl font-semibold tracking-tight">A day with Life</h2>
          <p className="mt-2 text-sm text-muted-foreground">Rob, Nina and their figures are made up.</p>
          <ol className="mt-8 divide-y border-y">
            {DAY.map((d) => (
              <li key={d.when} className="grid gap-x-10 gap-y-4 py-8 md:grid-cols-2 md:items-start lg:grid-cols-[9rem_minmax(0,1fr)_minmax(0,1.15fr)]">
                <p className="text-sm font-medium text-primary md:col-span-2 lg:col-span-1 lg:pt-1">{d.when}</p>
                <div>
                  <h3 className="text-xl font-semibold tracking-tight">{d.title}</h3>
                  <p className="mt-2 max-w-prose text-pretty leading-relaxed text-muted-foreground">{d.text}</p>
                </div>
                <div>{d.example}</div>
              </li>
            ))}
          </ol>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-14 sm:px-8 lg:py-24" aria-labelledby="inside">
          <h2 id="inside" className="text-3xl font-semibold tracking-tight">What’s inside</h2>
          <ul className="mt-8 grid gap-x-10 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
            {AREAS.flatMap(({ id, blurb }) => menuModules.filter((m) => m.id === id).map((m) => ({ m, blurb }))).map(({ m, blurb }) => (
              <li key={m.id} className="flex gap-3">
                <m.icon className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
                <div>
                  <h3 className="font-medium">{m.label}</h3>
                  <p className="text-sm text-muted-foreground">{blurb}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </main>

      <footer className="border-t">
        <p className="mx-auto max-w-6xl px-5 py-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-sm text-muted-foreground sm:px-8">
          {signupsOpen ? 'What you put in Life is only seen by your household.' : 'Life is a private app for one household. Accounts are by invitation only.'}
        </p>
      </footer>
    </div>
  )
}
