import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogFooter } from '@/components/ui/dialog'
import { Field, Input, NativeSelect, Textarea } from '@/components/ui/input'
import { Switch } from '@/components/ui/misc'
import { todayISO } from '@/lib/dates'
import { getErrorMessage } from '@/lib/errors'
import { usePots } from '@/modules/finances/hooks'
import { useHousehold } from '@/modules/household/HouseholdProvider'
import { useOpenOccurrences } from '@/modules/tasks/hooks'
import { type GoalRow, useDeleteGoal, useSaveGoal } from './api'
import { GOAL_AREAS } from './areas'
import type { Counts } from './view'

const onError = (e: unknown) => toast.error(getErrorMessage(e))

const MEASURES = [
  { key: '', label: 'No target', own: false },
  { key: 'done', label: 'Get it done by a date', own: false },
  { key: 'number', label: 'A number I update', own: false },
  { key: 'job', label: 'A repeating job, days a week', own: false },
  { key: 'savings', label: 'Something in a savings pot', own: false },
  { key: 'articles', label: 'Articles read', own: true },
  { key: 'words_zh', label: 'Mandarin words learned', own: true },
  { key: 'words_es', label: 'Spanish words learned', own: true },
  { key: 'weight', label: 'Weight', own: true },
  { key: 'sleep', label: 'Hours of sleep most nights', own: true },
]

const text = (v: number | null | undefined) => (v === null || v === undefined ? '' : String(v))
const number = (v: string) => (v.trim() === '' || !Number.isFinite(Number(v)) ? null : Number(v))

export function GoalDialog({ goal, sortOrder, counts, onClose }: {
  goal: Partial<GoalRow>
  /** Where a new goal goes in its area. */
  sortOrder: (area: string) => number
  counts: ((g: GoalRow) => Counts) | null
  onClose: () => void
}) {
  const { me, partner } = useHousehold()
  const save = useSaveGoal()
  const del = useDeleteGoal()
  const pots = usePots()
  const open = useOpenOccurrences()
  const jobs = [...new Map((open.data ?? []).filter((o) => o.task.recurrence !== null).map((o) => [o.task_id, o.task.title]))].sort((a, b) => a[1].localeCompare(b[1]))
  const [form, setForm] = useState({
    owner_id: goal.owner_id ?? null,
    area: goal.area ?? 'reading',
    goal: goal.goal ?? '',
    top: goal.top ?? false,
    measure: goal.measure ?? '',
    target: text(goal.target_value),
    now: text(goal.current_value),
    unit: goal.unit ?? '',
    start_on: goal.start_on ?? todayISO(),
    due_on: goal.due_on ?? '',
    savings_goal_id: goal.savings_goal_id ?? '',
    task_id: goal.task_id ?? '',
    done: (goal.current_value ?? 0) >= 1,
  })
  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }))
  const { measure } = form
  const counted = !['', 'done', 'savings', 'sleep', 'job'].includes(measure)

  function submit(e: React.FormEvent) {
    e.preventDefault()
    const same = goal.id && goal.measure === measure && goal.start_on === form.start_on
    const current_value = measure === 'number' ? (number(form.now) ?? 0) : measure === 'done' ? (form.done ? 1 : 0) : null
    // The pace is worked out from where it stood when the target was set.
    const startsAt = () => (measure === 'number' ? current_value : (counts?.({ ...goal, owner_id: form.owner_id, measure, start_on: form.start_on, due_on: null } as GoalRow).now ?? null))
    save.mutate(
      {
        id: goal.id,
        owner_id: form.owner_id,
        area: form.area,
        goal: form.goal.trim(),
        top: form.top,
        measure: measure || null,
        target_value: counted || measure === 'sleep' || measure === 'job' ? number(form.target) : null,
        current_value,
        unit: measure === 'number' ? form.unit.trim() || null : null,
        start_value: !counted ? null : same ? (goal.start_value ?? null) : measure === 'articles' ? 0 : startsAt(),
        start_on: counted || measure === 'job' ? form.start_on : null,
        due_on: counted || measure === 'done' ? form.due_on || null : null,
        savings_goal_id: measure === 'savings' ? form.savings_goal_id || null : null,
        task_id: measure === 'job' ? form.task_id || null : null,
        sort_order: goal.id ? undefined : sortOrder(form.area),
      },
      { onSuccess: onClose, onError },
    )
  }

  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose() }}>
      <DialogContent title={goal.id ? 'Goal' : 'New goal'}>
        <form className="grid gap-4" onSubmit={submit}>
          <Field label="Goal" htmlFor="goal-text">
            <Textarea id="goal-text" autoFocus={!goal.id} required rows={2} maxLength={200} value={form.goal} onChange={(e) => set({ goal: e.target.value })} />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Whose" htmlFor="goal-owner">
              <NativeSelect
                id="goal-owner"
                value={form.owner_id ?? ''}
                onChange={(e) => set({ owner_id: e.target.value || null, ...(!e.target.value && MEASURES.find((m) => m.key === measure)?.own ? { measure: '' } : {}) })}
              >
                <option value={me.id}>{me.display_name}</option>
                {partner ? <option value={partner.id}>{partner.display_name}</option> : null}
                <option value="">Together</option>
              </NativeSelect>
            </Field>
            <Field label="Area" htmlFor="goal-area">
              <NativeSelect id="goal-area" value={form.area} onChange={(e) => set({ area: e.target.value })}>
                {GOAL_AREAS.map((a) => <option key={a.key} value={a.key}>{a.label}</option>)}
              </NativeSelect>
            </Field>
          </div>
          <Field label="Target" htmlFor="goal-measure">
            <NativeSelect id="goal-measure" value={measure} onChange={(e) => set({ measure: e.target.value })}>
              {MEASURES.filter((m) => form.owner_id || !m.own).map((m) => <option key={m.key} value={m.key}>{m.label}</option>)}
            </NativeSelect>
          </Field>
          {measure === 'savings' ? (
            <Field label="Saving for" htmlFor="goal-savings">
              <NativeSelect id="goal-savings" required value={form.savings_goal_id} onChange={(e) => set({ savings_goal_id: e.target.value })}>
                <option value="">Choose…</option>
                {(pots.data?.items ?? []).map((i) => <option key={i.id} value={i.id}>{i.name}{i.target_date ? ` (${i.target_date.slice(0, 4)})` : ''}</option>)}
              </NativeSelect>
            </Field>
          ) : null}
          {measure === 'job' ? (
            <div className="grid grid-cols-[minmax(0,1fr)_7rem] gap-4">
              <Field label="Job" htmlFor="goal-job">
                <NativeSelect id="goal-job" required value={form.task_id} onChange={(e) => set({ task_id: e.target.value })}>
                  <option value="">Choose…</option>
                  {form.task_id && !jobs.some(([id]) => id === form.task_id) ? <option value={form.task_id}>The job it has now</option> : null}
                  {jobs.map(([id, title]) => <option key={id} value={id}>{title}</option>)}
                </NativeSelect>
              </Field>
              <Field label="Days a week" htmlFor="goal-days">
                <Input id="goal-days" type="number" inputMode="numeric" min="1" max="7" step="1" required value={form.target} onChange={(e) => set({ target: e.target.value })} />
              </Field>
            </div>
          ) : null}
          {counted || measure === 'sleep' ? (
            <div className="grid grid-cols-2 gap-4">
              <Field label={measure === 'weight' ? 'Aim (kg)' : measure === 'sleep' ? 'Hours a night' : 'How many'} htmlFor="goal-target">
                <Input id="goal-target" type="number" inputMode="decimal" min="0.1" step="any" required value={form.target} onChange={(e) => set({ target: e.target.value })} />
              </Field>
              {measure === 'number' ? (
                <Field label="Now" htmlFor="goal-now">
                  <Input id="goal-now" type="number" inputMode="decimal" min="0" step="any" value={form.now} onChange={(e) => set({ now: e.target.value })} />
                </Field>
              ) : null}
            </div>
          ) : null}
          {measure === 'number' ? (
            <Field label="Of what" htmlFor="goal-unit">
              <Input id="goal-unit" maxLength={30} placeholder="e.g. orders" value={form.unit} onChange={(e) => set({ unit: e.target.value })} />
            </Field>
          ) : null}
          {counted || measure === 'done' ? (
            <div className="grid grid-cols-2 gap-4">
              {counted ? (
                <Field label="From" htmlFor="goal-start">
                  <Input id="goal-start" type="date" required value={form.start_on} onChange={(e) => set({ start_on: e.target.value })} />
                </Field>
              ) : null}
              <Field label="By" htmlFor="goal-due">
                <Input id="goal-due" type="date" required min={counted ? form.start_on : undefined} value={form.due_on} onChange={(e) => set({ due_on: e.target.value })} />
              </Field>
            </div>
          ) : null}
          {measure === 'done' ? (
            <label className="flex items-center justify-between gap-3 text-sm">
              Done
              <Switch checked={form.done} onCheckedChange={(done) => set({ done })} />
            </label>
          ) : null}
          <label className="flex items-center justify-between gap-3 text-sm">
            Top goal: its steps come first
            <Switch checked={form.top} onCheckedChange={(top) => set({ top })} />
          </label>
          <DialogFooter>
            {goal.id ? (
              <Button variant="ghost" type="button" className="text-destructive sm:mr-auto" disabled={del.isPending} onClick={() => del.mutate(goal.id!, { onSuccess: onClose, onError })}>
                <Trash2 /> Remove
              </Button>
            ) : null}
            <Button variant="ghost" type="button" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={save.isPending || !form.goal.trim()}>Save</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
