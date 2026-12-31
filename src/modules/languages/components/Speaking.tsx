import { Mic, Play, Square, Volume2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { ErrorState } from '@/components/states'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { todayISO } from '@/lib/dates'
import { getErrorMessage } from '@/lib/errors'
import { cn } from '@/lib/utils'
import { useUserId } from '@/modules/auth/AuthProvider'
import { useSetStep, useSteps } from '@/modules/steps/api'
import { speakingStep } from '@/modules/steps/lib/home'
import { type Language, type Progress, useLearnItem, usePhrases, useProgress, useReviewItem } from '../api'
import { LANGUAGES } from '../lib/languages'
import { canRecognise, canRecord, installed, ListenError, type Listening, recognise, record } from '../lib/listen'
import { daysSpoken, matchHeard, type Phrase, speakingToday } from '../lib/speaking'
import { canSpeak, hush, soundFor, speak } from '../lib/speech'

/** One phrase in the session. row: said before, so it's asked from the English. repeat: already marked today, once more for practice. */
type Turn = { phrase: Phrase; row?: Progress; repeat?: boolean }

/** Today's phrases to say aloud, and how many days this week it was done. */
export function Speaking({ language }: { language: Language }) {
  const me = useUserId()
  const phrases = usePhrases(language)
  const progress = useProgress()
  const [params, setParams] = useSearchParams()
  const [turns, setTurns] = useState<Turn[] | null>(null)
  const today = todayISO()
  const rows = (progress.data ?? []).filter((p) => p.user_id === me && p.language === language)
  const { again, fresh } = speakingToday(phrases.data ?? [], rows, today)
  const count = again.length + fresh.length
  const ready = Boolean(phrases.data && progress.data)
  const session = (): Turn[] => [...again, ...fresh.map((phrase) => ({ phrase }))]

  const asked = params.get('speak') === language
  useEffect(() => {
    if (!asked || !ready) return
    if (count) setTurns(session())
    setParams((p) => { p.delete('speak'); return p }, { replace: true })
  }, [asked, ready]) // eslint-disable-line react-hooks/exhaustive-deps

  if (phrases.error) return <ErrorState error={phrases.error} onRetry={() => phrases.refetch()} />
  if (!ready) return null
  const days = daysSpoken(rows, today)

  return (
    <Card className="flex items-center justify-between gap-3 p-3">
      <div className="min-w-0">
        <h2 className="text-[15px] font-semibold tracking-tight">Speaking</h2>
        <p className="text-sm text-muted-foreground tabular">
          {count ? [fresh.length ? `${fresh.length} new` : '', again.length ? `${again.length} to say again` : ''].filter(Boolean).join(', ') : 'Done for today'}
          {days ? ` · ${days} of the last 7 days` : ''}
        </p>
      </div>
      {count ? (
        <Button
          onClick={() => {
            // Inside the tap: phones only let a page make sound from one.
            if (!again.length) speak(fresh[0].text, LANGUAGES[language].speech)
            setTurns(session())
          }}
        >
          <Mic /> Start
        </Button>
      ) : null}
      {turns ? <SpeakingDialog language={language} turns={turns} onClose={() => setTurns(null)} /> : null}
    </Card>
  )
}

type Said = { kind: 'heard'; result: ReturnType<typeof matchHeard> } | { kind: 'recorded'; url: string } | { kind: 'problem'; text: string }

const VERDICT = { yes: 'Your phone understood you', nearly: 'Nearly. Your phone heard', no: 'Your phone heard' } as const

function SpeakingDialog({ language, turns, onClose }: { language: Language; turns: Turn[]; onClose: () => void }) {
  const lang = LANGUAGES[language].speech
  const learn = useLearnItem()
  const review = useReviewItem()
  const finishStep = useFinishStep(language)
  // Fixed when the session starts; phrases to say again join the end.
  const [queue, setQueue] = useState(turns)
  const [index, setIndex] = useState(0)
  const [revealed, setRevealed] = useState(false)
  const [listening, setListening] = useState(false)
  const [said, setSaid] = useState<Said | null>(null)
  // Speech recognition gives way to recording for good once it proves not to work here.
  const [recognises, setRecognises] = useState(canRecognise)
  const active = useRef<Listening<unknown> | null>(null)
  const url = useRef<string | null>(null)

  const turn = queue[index]
  const shown = revealed || (!!turn && !turn.row)
  const canListen = recognises || canRecord()
  const error = learn.error ?? review.error

  const clearSaid = () => {
    if (url.current) URL.revokeObjectURL(url.current)
    url.current = null
    setSaid(null)
  }
  useEffect(
    () => () => {
      active.current?.cancel()
      if (url.current) URL.revokeObjectURL(url.current)
      hush()
    },
    [],
  )

  async function listen() {
    clearSaid()
    setListening(true)
    const attempt = recognises ? recognise(lang) : record()
    active.current = attempt
    const current = () => active.current === attempt
    try {
      const got = await attempt.done
      if (!current()) return
      if (Array.isArray(got)) {
        if (!got.length) setSaid({ kind: 'problem', text: 'Nothing heard. Try again, a bit louder.' })
        else {
          const result = matchHeard(turn.phrase.text, got)
          setSaid({ kind: 'heard', result })
          if (result.result === 'yes') setRevealed(true)
        }
      } else if (got) {
        url.current = URL.createObjectURL(got)
        setSaid({ kind: 'recorded', url: url.current })
        setRevealed(true)
      }
    } catch (e) {
      if (!current()) return
      const blocked = e instanceof ListenError && e.reason === 'blocked'
      if (recognises) setRecognises(false)
      setSaid({
        kind: 'problem',
        // A refusal to check speech says nothing about the microphone: iPhones refuse it in an app on the Home Screen.
        text: recognises && canRecord()
          ? `${installed() ? 'Your phone won’t check speech in the Home Screen app. Open Life in Safari or Chrome for that, or tap' : 'Your phone won’t check speech here. Tap'} again to record yourself and compare.`
          : blocked
            ? 'The microphone is off for this site. Allow it in your phone’s settings, or say it aloud and mark yourself.'
            : 'Your phone can’t record here. Say it aloud and mark yourself.',
      })
    } finally {
      if (current()) {
        active.current = null
        setListening(false)
      }
    }
  }

  function answer(good: boolean) {
    const { phrase, row, repeat } = turn
    active.current?.cancel()
    active.current = null
    setListening(false)
    clearSaid()
    setRevealed(false)
    // A new phrase counts once it's been said; one said before is marked the first time round.
    if (!row && good) learn.mutate({ language, kind: 'phrase', item: phrase.text })
    if (row && !repeat) review.mutate({ row, remembered: good })
    const next = good ? queue : [...queue, { ...turn, repeat: true }]
    setQueue(next)
    setIndex(index + 1)
    const coming = next[index + 1]
    if (!coming) finishStep()
    else if (!coming.row) speak(coming.phrase.text, lang)
    else hush()
  }

  function playMine(src: string) {
    hush()
    soundFor('playback')
    void new Audio(src).play().catch(() => setSaid({ kind: 'problem', text: 'Couldn’t play that back. Try again.' }))
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent title="Speaking" className="sm:max-w-md">
        {turn ? (
          <div className="grid gap-4 text-center short:gap-3">
            <p className="text-xs text-muted-foreground tabular">{index + 1} of {queue.length} · {turn.repeat ? 'Once more' : turn.row ? 'Say it from memory' : 'New'}</p>
            <p className="text-pretty text-xl font-semibold tracking-tight">{turn.phrase.meaning}</p>
            <div className="grid min-h-28 content-center justify-items-center gap-1">
              {shown ? (
                <>
                  <p lang={lang} className={cn('text-pretty leading-tight', LANGUAGES[language].hasCharacters ? 'text-3xl' : 'text-2xl')}>{turn.phrase.text}</p>
                  {turn.phrase.reading ? <p className="text-pretty text-muted-foreground">{turn.phrase.reading}</p> : null}
                  {canSpeak() ? <Button variant="ghost" size="sm" disabled={listening} onClick={() => speak(turn.phrase.text, lang)}><Volume2 /> Listen</Button> : null}
                </>
              ) : (
                <Button variant="outline" size="sm" onClick={() => setRevealed(true)}>Show me</Button>
              )}
            </div>
            {canListen ? (
              <div className="grid justify-items-center gap-1.5">
                <button
                  type="button"
                  aria-label={listening ? 'Stop' : 'Say it'}
                  onClick={() => (listening ? active.current?.stop() : void listen())}
                  className={cn('grid size-18 place-items-center rounded-full bg-primary text-primary-foreground [&>svg]:size-7', listening && 'animate-pulse bg-destructive text-destructive-foreground')}
                >
                  {listening ? <Square /> : <Mic />}
                </button>
                <span className="text-sm font-medium">{listening ? 'Listening. Tap when done' : 'Tap and say it'}</span>
              </div>
            ) : null}
            <div aria-live="polite" className="grid min-h-12 content-center justify-items-center text-pretty text-sm text-muted-foreground">
              {said?.kind === 'heard' ? (
                <p>
                  <span className={cn('font-medium', said.result.result === 'yes' && 'text-success')}>{VERDICT[said.result.result]}</span>
                  <span lang={lang} className="block text-base text-foreground">{said.result.text}</span>
                </p>
              ) : said?.kind === 'recorded' ? (
                <Button variant="outline" size="sm" onClick={() => playMine(said.url)}><Play /> Play mine</Button>
              ) : said ? (
                <p>{said.text}</p>
              ) : null}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" onClick={() => answer(false)}>Again later</Button>
              <Button disabled={!shown} onClick={() => answer(true)}>Got it</Button>
            </div>
          </div>
        ) : (
          <div className="grid gap-4">
            <p className="text-sm">Done for today: {turns.length} {turns.length === 1 ? 'phrase' : 'phrases'}.</p>
            <Button onClick={onClose}>Close</Button>
          </div>
        )}
        {error ? <p className="mt-3 text-sm text-destructive">Not saved: {getErrorMessage(error)}</p> : null}
      </DialogContent>
    </Dialog>
  )
}

/** Finishing a session ticks today's step for that language on Home, so doing it is enough. */
function useFinishStep(language: Language) {
  const me = useUserId()
  const today = todayISO()
  const steps = useSteps(today)
  const set = useSetStep(today)
  return () => {
    const step = steps.data?.find((s) => s.owner_id === me && s.day === today && s.status === 'open' && speakingStep(s) === language)
    if (step) set.mutate({ id: step.id, status: 'done' })
  }
}
