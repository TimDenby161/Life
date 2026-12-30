import { formatDistanceToNow } from 'date-fns'
import { Bell, Play } from 'lucide-react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Badge, Segmented, Switch } from '@/components/ui/misc'
import { getErrorMessage } from '@/lib/errors'
import { AGENTS, type AgentDef, type AgentSchedule } from '../../../../supabase/functions/_shared/agents/registry.ts'
import {
  type AgentRun,
  useAgentRuns,
  useAgentSettings,
  useAiPriorities,
  useAiSummaries,
  usePushSettings,
  useRunAgent,
  useSaveAgentSetting,
  useSendTestPush,
  useSetAiPriorities,
  useSetAiSummaries,
  useSetBriefingPush,
} from '../api'
import { pushSupport } from '../push'
import { CareerGoals } from './CareerGoals'
import { EventCoaching } from './EventCoaching'
import { FitnessGoals } from './FitnessGoals'
import { FoodGoals } from './FoodGoals'
import { LanguageTargets } from './LanguageTargets'
import { Renewals } from './Renewals'
import { SideProjects } from './SideProjects'
import { SleepGoals } from './SleepGoals'
import { TravelTimes } from './TravelTimes'
import { Trips } from './Trips'
import { RunStatus } from './HistoryTab'

function LiveAgent({ agent, lastRun }: { agent: AgentDef; lastRun: AgentRun | undefined }) {
  const settings = useAgentSettings()
  const save = useSaveAgentSetting()
  const run = useRunAgent()
  const row = settings.data?.find((s) => s.agent_id === agent.id)
  const enabled = row?.enabled ?? true
  const schedule = (row?.schedule ?? 'daily') as AgentSchedule
  const change = (patch: { enabled?: boolean; schedule?: AgentSchedule }) =>
    save.mutate({ agentId: agent.id, enabled, schedule, ...patch }, { onError: (e) => toast.error(getErrorMessage(e)) })

  return (
    <Card className="grid gap-3 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-semibold">{agent.name}</h3>
          <p className="text-sm text-muted-foreground">{agent.summary}</p>
        </div>
        <Switch checked={enabled} onCheckedChange={(v) => change({ enabled: v })} aria-label={`${agent.name} on`} disabled={settings.isPending || save.isPending} />
      </div>
      {agent.schedules.length ? (
        <Segmented
          aria-label={`${agent.name} schedule`}
          size="sm"
          className="w-fit"
          value={schedule}
          onChange={(v) => change({ schedule: v as AgentSchedule })}
          options={agent.schedules.map((s) => ({ value: s, label: s === 'daily' ? 'Every morning' : 'Mondays' }))}
        />
      ) : (
        <p className="text-sm">{agent.runs}</p>
      )}
      {agent.id === 'health_coach' ? <FitnessGoals key={row ? 'saved' : 'new'} row={row} /> : null}
      {agent.id === 'life_admin' ? <Renewals /> : null}
      {agent.id === 'travel' ? <Trips /> : null}
      {agent.id === 'career' ? (
        <>
          <CareerGoals />
          <EventCoaching key={row ? 'saved' : 'new'} row={row} />
        </>
      ) : null}
      {agent.id === 'chief_of_staff' ? <TravelTimes key={row ? 'saved' : 'new'} row={row} /> : null}
      {agent.id === 'sleep' ? <SleepGoals key={row ? 'saved' : 'new'} row={row} /> : null}
      {agent.id === 'nutrition' ? <FoodGoals key={row ? 'saved' : 'new'} row={row} /> : null}
      {agent.id === 'language_coach' ? <LanguageTargets key={row ? 'saved' : 'new'} row={row} /> : null}
      {agent.id === 'side_projects' ? <SideProjects key={row ? 'saved' : 'new'} row={row} /> : null}
      {agent.id === 'friends' ? (
        <p className="text-sm">
          Add friends, birthdays and how often you’d like to see them on the <Link className="underline" to="/people">People</Link> page.
        </p>
      ) : null}
      <dl className="grid gap-1 text-sm sm:grid-cols-[8rem_1fr]">
        <dt className="text-muted-foreground">Reads</dt>
        <dd>{agent.reads.join(', ')}</dd>
        <dt className="text-muted-foreground">Can, if you approve</dt>
        <dd>{agent.can.length ? agent.can.join(', ') : 'Nothing: it only reports'}</dd>
        <dt className="text-muted-foreground">Last run</dt>
        <dd className="flex items-center gap-2">
          {lastRun ? (
            <>
              {formatDistanceToNow(new Date(lastRun.created_at), { addSuffix: true })} <RunStatus run={lastRun} />
            </>
          ) : (
            'Not yet'
          )}
        </dd>
      </dl>
      <div>
        <Button
          size="sm"
          variant="outline"
          disabled={!enabled || run.isPending}
          onClick={() =>
            run.mutate(agent.id, {
              onSuccess: (r) => (r.status === 'ok' ? toast.success(`${agent.name} ran`) : r.status === 'recent' ? toast(r.message) : toast.error(r.message)),
            })
          }
        >
          <Play /> Run now
        </Button>
      </div>
    </Card>
  )
}

function AiPriorities() {
  const on = useAiPriorities()
  const set = useSetAiPriorities()
  return (
    <Card className="grid gap-2 p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold">AI picks my top jobs</h3>
          <p className="text-sm text-muted-foreground">
            Each morning Claude chooses your most important jobs for the day from what’s due, late, important or close to a deadline, fitting
            them around your calendar. They go first in Top jobs, marked ✦ with the reason. It sends Anthropic your job titles, categories and
            dates and today’s busy times (not what the events are). Runs as a morning Claude routine on your Claude plan; if it doesn’t run,
            Top jobs keeps the usual order.
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            It also does the jobs it can: one-off jobs it can do or speed up by searching the web and writing (finding options, looking things
            up, drafting). What it finds is left on the job, marked ✦, and wedding venues go on the Venues list; you still tick the job off.
            When it needs to know something first it adds a short question as a task; your answer is read the next morning. Never work (C4) or
            repeating jobs, and at most three jobs and two questions a day.
          </p>
        </div>
        <Switch
          checked={on.data ?? false}
          onCheckedChange={(v) => set.mutate(v, { onError: (e) => toast.error(getErrorMessage(e)) })}
          aria-label="AI picks my top jobs"
          disabled={on.isPending}
        />
      </div>
    </Card>
  )
}

function AiSummaries() {
  const on = useAiSummaries()
  const set = useSetAiSummaries()
  return (
    <Card className="grid gap-2 p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold">AI sentence on my briefing</h3>
          <p className="text-sm text-muted-foreground">
            Adds one sentence written by Claude to your morning briefing. It sends Anthropic your briefing’s task titles, counts and dates, nothing
            else. Off by default; only works once an API key is set on the server, and stops at the monthly spending cap.
          </p>
        </div>
        <Switch
          checked={on.data ?? false}
          onCheckedChange={(v) => set.mutate(v, { onError: (e) => toast.error(getErrorMessage(e)) })}
          aria-label="AI sentence on my briefing"
          disabled={on.isPending}
        />
      </div>
    </Card>
  )
}

const SUPPORT_NOTE = {
  ready: null,
  install: 'On iPhone: add Life to your Home Screen (Share, then Add to Home Screen), open it from there, and turn this on.',
  unsupported: 'This browser can’t show notifications.',
  blocked: 'Notifications are blocked for Life. Allow them in Settings, then come back.',
} as const

function Notifications() {
  const push = usePushSettings()
  const set = useSetBriefingPush()
  const test = useSendTestPush()
  const support = pushSupport()
  const on = push.data?.on ?? false
  const change = (v: boolean) =>
    set.mutate(
      // Asked here, inside the tap: iPhone only shows the prompt for one.
      { on: v, permission: v ? Notification.requestPermission() : undefined },
      { onSuccess: () => toast.success(v ? 'Notifications on for this device' : 'Notifications off'), onError: (e) => toast.error(getErrorMessage(e)) },
    )
  const note = SUPPORT_NOTE[support]
  return (
    <Card className="grid gap-2 p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold">Goal reminders</h3>
          <p className="text-sm text-muted-foreground">
            Your steps for the day on your phone just after 7am, and what’s left just after 7pm. It says how many and how long, not what they are.
            Turn it on once on each phone or computer.
          </p>
          {note && !on ? <p className="mt-1 text-sm">{note}</p> : null}
        </div>
        <Switch
          checked={on}
          onCheckedChange={change}
          aria-label="Goal reminders"
          disabled={push.isPending || set.isPending || (!on && support !== 'ready')}
        />
      </div>
      {on ? (
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            disabled={test.isPending}
            onClick={() =>
              test.mutate(undefined, { onSuccess: (r) => (r.status === 'ok' ? toast.success('Sent') : toast.error(r.message)) })
            }
          >
            <Bell /> Send a test
          </Button>
          {support === 'ready' && push.data && !push.data.thisDevice ? (
            <Button size="sm" variant="outline" disabled={set.isPending} onClick={() => change(true)}>
              Add this device
            </Button>
          ) : null}
          <span className="text-sm text-muted-foreground">{push.data?.devices === 1 ? '1 device' : `${push.data?.devices ?? 0} devices`}</span>
        </div>
      ) : null}
    </Card>
  )
}

export function AgentsTab() {
  const runs = useAgentRuns()
  const lastRun = (id: string) => runs.data?.find((r) => r.agent_id === id)
  return (
    <div className="grid grid-cols-1 gap-3">
      <p className="text-sm text-muted-foreground">These settings are yours alone; your partner has their own.</p>
      {AGENTS.filter((a) => a.status === 'live').map((a) => (
        <LiveAgent key={a.id} agent={a} lastRun={lastRun(a.id)} />
      ))}
      <AiPriorities />
      <Notifications />
      <AiSummaries />
      {AGENTS.some((a) => a.status === 'planned') ? (
        <h2 className="mt-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">Not built yet</h2>
      ) : null}
      {AGENTS.filter((a) => a.status === 'planned').map((a) => (
        <Card key={a.id} className="grid gap-1 p-4 opacity-80">
          <div className="flex items-center gap-2">
            <h3 className="font-semibold">{a.name}</h3>
            <Badge tone="outline">Not built yet</Badge>
          </div>
          <p className="text-sm text-muted-foreground">{a.summary}</p>
          <p className="text-sm">{a.blockedBy}</p>
        </Card>
      ))}
    </div>
  )
}
