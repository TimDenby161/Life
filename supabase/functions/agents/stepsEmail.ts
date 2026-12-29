// The day's next steps by email, for anyone who has asked for it
// (user_preferences.steps_email). Off unless RESEND_API_KEY (a send-only key),
// STEPS_EMAIL_FROM and APP_URL are set. Each person only ever gets their own
// steps, at the address they sign in with. The hourly run sends it once a day;
// the Claude routine has no part in it and can't send anything.
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.118.0'
import { type EmailStep, stepsEmail, toLog } from '../_shared/agents/steps.ts'
import { loadReadings } from './context.ts'

export const EMAIL_FROM_HOUR = 7
const EMAIL_UNTIL_HOUR = 12

export async function sendStepsEmails(db: SupabaseClient, householdId: string, wants: Record<string, string | null>, today: string, hour: number): Promise<number> {
  const key = Deno.env.get('RESEND_API_KEY')
  const from = Deno.env.get('STEPS_EMAIL_FROM')
  const appUrl = Deno.env.get('APP_URL')
  // wants: who asked for it, and the day they were last sent it.
  const due = Object.entries(wants).filter(([, last]) => last !== today).map(([id]) => id)
  if (!key || !from || !appUrl || !due.length || hour < EMAIL_FROM_HOUR || hour >= EMAIL_UNTIL_HOUR) return 0

  const res = await db
    .from('next_steps')
    .select('id, owner_id, label, title, minutes, url, extra_title, extra_url, extra_minutes')
    .eq('household_id', householdId)
    .eq('day', today)
    .eq('status', 'open')
    .order('sort_order')
  if (res.error) throw new Error(res.error.message)

  let sent = 0
  for (const id of due) {
    const steps = (res.data as EmailStep[]).filter((s) => s.owner_id === null || s.owner_id === id)
    if (!steps.length) continue
    const { data } = await db.auth.admin.getUserById(id)
    const to = data.user?.email
    if (!to) continue
    const mail = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      // The same key all day: a retry can't send it twice.
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', 'Idempotency-Key': `steps-${id}-${today}` },
      body: JSON.stringify({ from, to: [to], ...stepsEmail(steps, today, appUrl, await stillToLog(db, householdId, id, today)) }),
      signal: AbortSignal.timeout(10_000),
    })
    await mail.body?.cancel()
    // 409: already sent today with different content.
    if (!mail.ok && mail.status !== 409) {
      console.warn(`agents: steps email refused (${mail.status})`)
      continue
    }
    const marked = await db.rpc('agent_steps_emailed', { p_household_id: householdId, p_user_id: id, p_day: today })
    if (marked.error) throw new Error(marked.error.message)
    sent++
  }
  return sent
}

/** Someone's weight and sleep goals against the days they last logged each. Only the days are used: no reading goes in the email. */
async function stillToLog(db: SupabaseClient, householdId: string, userId: string, today: string): Promise<string | null> {
  const goals = await db.from('life_goals').select('measure').eq('household_id', householdId).eq('owner_id', userId).in('measure', ['weight', 'sleep'])
  if (goals.error) throw new Error(goals.error.message)
  const measures = (goals.data as { measure: string }[]).map((g) => g.measure)
  if (!measures.length) return null
  const readings = (await loadReadings(db, householdId, today, 7)).filter((r) => r.user_id === userId)
  const last = (key: string) => readings.filter((r) => r.key === key).map((r) => r.date).sort().at(-1) ?? null
  return toLog(measures, { weight: last('weight'), sleep: last('sleep_duration') }, today)
}
