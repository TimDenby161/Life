import { Plus, Star } from 'lucide-react'
import { useState } from 'react'
import { PageHeader, SectionTitle } from '@/components/PageHeader'
import { EmptyState, ErrorState, ListSkeleton } from '@/components/states'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Badge, Progress } from '@/components/ui/misc'
import { todayISO } from '@/lib/dates'
import { useHousehold } from '@/modules/household/HouseholdProvider'
import { type GoalRow, useGoals } from './api'
import { GOAL_AREAS } from './areas'
import { GoalDialog } from './GoalDialog'
import { useTargets } from './useTargets'
import { STATUS, type TargetView, targetView } from './view'

const areaRank = (area: string) => GOAL_AREAS.findIndex((a) => a.key === area)
const areaLabel = (area: string) => GOAL_AREAS.find((a) => a.key === area)?.label ?? ''

/**
 * What each of you, and the two of you together, is aiming for. Goals with a
 * target come first, with how far along they are; the rest follow by area. Each
 * morning Claude picks the next steps on Home from all of them, top goals first.
 */
export default function GoalsPage() {
  const today = todayISO()
  const goals = useGoals()
  const targets = useTargets(today)
  const { me, partner } = useHousehold()
  const [editing, setEditing] = useState<Partial<GoalRow> | null>(null)
  const people = [{ id: me.id as string | null, name: me.display_name }, { id: null, name: 'Together' }, ...(partner ? [{ id: partner.id as string | null, name: partner.display_name }] : [])]
  const all = goals.data ?? []
  const plain = all.filter((g) => !g.measure)

  return (
    <>
      <PageHeader title="Goals" actions={<Button size="sm" onClick={() => setEditing({ owner_id: me.id })}><Plus /> Add</Button>} />
      {goals.error ? (
        <ErrorState error={goals.error} onRetry={() => goals.refetch()} />
      ) : goals.isPending ? (
        <ListSkeleton rows={6} />
      ) : !all.length ? (
        <EmptyState title="No goals yet" />
      ) : (
        <>
          {targets.error ? <ErrorState error={targets.error} onRetry={targets.refetch} /> : null}
          {people.map((p) => {
            const rows = all
              .filter((g) => g.measure && g.owner_id === p.id)
              .sort((a, b) => Number(b.top) - Number(a.top) || areaRank(a.area) - areaRank(b.area) || (a.due_on ?? '9').localeCompare(b.due_on ?? '9') || a.sort_order - b.sort_order)
            return rows.length ? (
              <section key={p.id ?? 'together'} className="mt-6 first:mt-0">
                <SectionTitle>{p.name}</SectionTitle>
                <Card className="p-1.5">
                  <ul className="divide-y">
                    {rows.map((g) => <TargetRow key={g.id} goal={g} view={targets.counts ? targetView(g, targets.counts(g), today) : null} onOpen={() => setEditing(g)} />)}
                  </ul>
                </Card>
              </section>
            ) : null
          })}
          {plain.length ? (
            <section className="mt-6 first:mt-0">
              <SectionTitle>No target</SectionTitle>
              <Card className="p-1.5">
                <ul className="divide-y">
                  {plain
                    .toSorted((a, b) => areaRank(a.area) - areaRank(b.area) || people.findIndex((p) => p.id === a.owner_id) - people.findIndex((p) => p.id === b.owner_id) || a.sort_order - b.sort_order)
                    .map((g) => (
                      <li key={g.id}>
                        <button type="button" onClick={() => setEditing(g)} className="w-full px-2.5 py-3 text-left text-sm">
                          <span className="block text-xs text-muted-foreground">{areaLabel(g.area)} · {people.find((p) => p.id === g.owner_id)?.name}</span>
                          <GoalText goal={g} />
                        </button>
                      </li>
                    ))}
                </ul>
              </Card>
            </section>
          ) : null}
        </>
      )}
      {editing ? <GoalDialog goal={editing} sortOrder={(area) => all.filter((g) => g.area === area).length + 1} counts={targets.counts} onClose={() => setEditing(null)} /> : null}
    </>
  )
}

function GoalText({ goal }: { goal: GoalRow }) {
  return (
    <span className="break-words">
      {goal.goal}
      {goal.top ? <Star className="ml-1.5 inline size-3.5 fill-primary align-[-2px] text-primary" aria-label="Top goal" /> : null}
    </span>
  )
}

/** One goal: what it is, whether it's on track, and how far along. */
function TargetRow({ goal, view, onOpen }: { goal: GoalRow; view: TargetView | null; onOpen: () => void }) {
  const status = view ? STATUS[view.status] : null
  return (
    <li>
      <button type="button" onClick={onOpen} className="grid w-full gap-1.5 px-2.5 py-3 text-left text-sm">
        <span className="flex items-start justify-between gap-3">
          <span className="min-w-0 flex-1"><GoalText goal={goal} /></span>
          {status ? <Badge tone={status.tone}>{status.label}</Badge> : null}
        </span>
        {goal.measure === 'done' ? null : <Progress value={view?.share ?? 0} className="h-1.5" indicatorClassName={view?.status === 'done' ? 'bg-success' : undefined} />}
        {view?.detail ? <span className="text-xs text-muted-foreground tabular">{view.detail}</span> : null}
      </button>
    </li>
  )
}
