import { Bell } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { getErrorMessage } from '@/lib/errors'
import { usePushSettings, useSendTestPush, useSetBriefingPush } from '../api'
import { pushSupport } from '../push'

const HELP = {
  ready: null,
  install: 'To get reminders, open Life in Safari, tap Share, then Add to Home Screen. Open it from that icon and sign in.',
  unsupported: 'This browser can’t show reminders. On iPhone, update to iOS 16.4 or later. On Android, open Life in Chrome.',
  blocked: 'Reminders are blocked. Allow notifications for Life in your phone’s settings, then open Life again.',
} as const

/**
 * On Home until this phone gets goal reminders: one tap turns them on and sends
 * a test. Only for someone who already gets their steps by email, and only on a
 * phone. What went wrong stays on screen, so it can be read out.
 */
export function RemindersButton() {
  const push = usePushSettings()
  const set = useSetBriefingPush()
  const test = useSendTestPush()
  const [note, setNote] = useState<string | null>(null)
  const [on, setOn] = useState(false)
  if (!push.data?.stepsEmail || !window.matchMedia?.('(pointer: coarse)').matches) return null
  if (push.data.on && push.data.thisDevice && !note) return null
  const support = pushSupport()
  const help = HELP[support]
  const sendTest = () =>
    test.mutate(undefined, {
      onSuccess: (r) => setNote(r.status === 'ok' ? 'Reminders are on. A test is on its way to this phone.' : `Reminders are on, but the test didn’t send. ${r.message ?? ''}`),
      onError: (e) => setNote(`Reminders are on, but the test didn’t send. ${getErrorMessage(e)}`),
    })
  const turnOn = () => {
    setNote(null)
    set.mutate(
      // Asked here, inside the tap: iPhone only shows the prompt for one.
      { on: true, permission: Notification.requestPermission() },
      {
        onSuccess: () => {
          setOn(true)
          setNote('Reminders are on. Sending a test…')
          sendTest()
        },
        onError: (e) => setNote(getErrorMessage(e)),
      },
    )
  }
  const busy = set.isPending || test.isPending
  return (
    <Card className="flex items-center justify-between gap-3 px-3.5 py-2">
      <p role="status" className="min-w-0 text-[13px] leading-snug">{note ?? help ?? 'Get your steps on this phone, at 7am and 7pm'}</p>
      {on ? (
        <Button size="sm" variant="outline" className="h-9 shrink-0 rounded-full px-3 text-[13px]" disabled={busy} onClick={sendTest}>Test again</Button>
      ) : support === 'ready' ? (
        <Button size="sm" className="h-9 shrink-0 rounded-full px-3 text-[13px]" disabled={busy} onClick={turnOn}><Bell /> Turn on reminders</Button>
      ) : null}
    </Card>
  )
}
