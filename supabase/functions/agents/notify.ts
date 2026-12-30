// Step notifications, morning and evening. Off unless the VAPID secrets are set
// and the person has turned "Goal reminders" on; then how many steps they have
// (counts only) goes to each device they allowed.
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.118.0'
import { type PushMessage, type PushTarget, sendPush, STEPS_HOURS, stepsMessage, type StepState, type Vapid } from '../_shared/push.ts'

export function vapidFromEnv(): Vapid | null {
  const publicKey = Deno.env.get('VAPID_PUBLIC_KEY')
  const privateKey = Deno.env.get('VAPID_PRIVATE_KEY')
  const subject = Deno.env.get('VAPID_SUBJECT')
  return publicKey && privateKey && subject ? { publicKey, privateKey, subject } : null
}

type Device = PushTarget & { id: string; user_id: string }

async function devices(db: SupabaseClient, householdId: string, userIds: string[]): Promise<Device[]> {
  if (!userIds.length) return []
  const res = await db.from('push_subscriptions').select('id, user_id, endpoint, p256dh, auth').eq('household_id', householdId).in('user_id', userIds)
  if (res.error) throw new Error(res.error.message)
  return res.data as Device[]
}

/** Sends each message to its person's devices; forgets devices the push service says are gone. Returns how many arrived. */
async function deliver(db: SupabaseClient, householdId: string, vapid: Vapid, messages: Map<string, PushMessage>, now: Date) {
  const targets = await devices(db, householdId, [...messages.keys()])
  const results = await Promise.all(targets.map((d) => sendPush(d, messages.get(d.user_id)!, vapid, now).catch(() => ({ ok: false, gone: false, status: 0 }))))
  const gone = targets.filter((_, i) => results[i].gone).map((d) => d.id)
  if (gone.length) await db.rpc('push_subscriptions_gone', { p_household_id: householdId, p_ids: gone })
  const failed = results.filter((r) => !r.ok && !r.gone)
  if (failed.length) console.warn(`agents: ${failed.length} notification(s) refused (${failed.map((r) => r.status).join(', ')})`)
  return results.filter((r) => r.ok).length
}

/** Called by every hourly run; only two hours of the day send anything. Each person is only told about their own steps and the shared ones. */
export async function notifySteps(db: SupabaseClient, householdId: string, wantsPush: Set<string>, today: string, hour: number, now: Date) {
  const vapid = vapidFromEnv()
  const when = STEPS_HOURS[hour]
  if (!vapid || !when || !wantsPush.size) return
  const res = await db.from('next_steps').select('owner_id, status, minutes, shorter, shorter_minutes').eq('household_id', householdId).eq('day', today)
  if (res.error) throw new Error(res.error.message)
  const steps = res.data as (StepState & { owner_id: string | null })[]
  const messages = new Map<string, PushMessage>()
  for (const id of wantsPush) {
    const message = stepsMessage(when, steps.filter((s) => s.owner_id === null || s.owner_id === id))
    if (message) messages.set(id, message)
  }
  if (messages.size) await deliver(db, householdId, vapid, messages, now)
}

/** "Send a test" from the AI Hub: only to the caller's own devices. */
export async function notifyTest(db: SupabaseClient, householdId: string, userId: string, now: Date) {
  const vapid = vapidFromEnv()
  if (!vapid) return null
  const message: PushMessage = { title: 'Life', body: 'Notifications are working.', url: '', tag: 'test' }
  return deliver(db, householdId, vapid, new Map([[userId, message]]), now)
}
