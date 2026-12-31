// Hearing the speaker, free and without a key. The phone's own speech
// recognition where it works (Google's on Android, Apple's on iPhone, which may
// send the sound to them); otherwise a recording to play back, kept only in the
// page. Never both at once: phones give the microphone to one of them.
import { hush, soundFor } from './speech'

type Recognition = EventTarget & {
  lang: string
  interimResults: boolean
  maxAlternatives: number
  onstart: (() => void) | null
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null
  onerror: ((e: { error: string }) => void) | null
  onend: (() => void) | null
  start(): void
  stop(): void
  abort(): void
}

const recognition = () => {
  const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition
}

export const canRecognise = () => typeof window !== 'undefined' && !!recognition()
/** Opened from the Home Screen icon rather than in a browser. */
export const installed = () => window.matchMedia('(display-mode: standalone)').matches
export const canRecord = () => typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia

/** blocked: the microphone was refused. unavailable: this phone or browser can't do it. */
export class ListenError extends Error {
  constructor(readonly reason: 'blocked' | 'unavailable') {
    super(reason)
  }
}

export type Listening<T> = { done: Promise<T>; stop: () => void; cancel: () => void }

/** Long enough for any phrase here, said slowly. */
const MAX_MS = 9_000
/** Time to answer the permission question; an installed iPhone app can otherwise wait for ever. */
const START_MS = 15_000

/** What the phone thinks was said, best guess first; empty when it heard nothing. */
export function recognise(lang: string): Listening<string[]> {
  hush()
  soundFor('play-and-record')
  const r = new (recognition()!)()
  r.lang = lang
  r.interimResults = false
  r.maxAlternatives = 5
  let guesses: string[] = []
  let timer: ReturnType<typeof setTimeout> | undefined
  let finish: (error?: ListenError) => void = () => {}
  const stop = () => {
    clearTimeout(timer)
    // Some phones never say they've ended.
    timer = setTimeout(() => finish(), 3_000)
    try {
      r.stop()
    } catch {
      finish()
    }
  }
  const done = new Promise<string[]>((resolve, reject) => {
    finish = (error) => {
      clearTimeout(timer)
      if (error) reject(error)
      else resolve(guesses)
    }
    timer = setTimeout(() => {
      finish(new ListenError('unavailable'))
      r.abort()
    }, START_MS)
    r.onstart = () => {
      clearTimeout(timer)
      timer = setTimeout(stop, MAX_MS)
    }
    r.onresult = (e) => {
      guesses = Array.from(e.results[0] ?? [], (a) => a.transcript)
    }
    r.onerror = (e) => {
      if (e.error === 'no-speech' || e.error === 'aborted') finish()
      else finish(new ListenError(e.error === 'not-allowed' ? 'blocked' : 'unavailable'))
    }
    r.onend = () => finish()
    try {
      r.start()
    } catch {
      finish(new ListenError('unavailable'))
    }
  })
  return { done, stop, cancel: () => { finish(); r.abort() } }
}

/** Records until stopped, for playing back next to the real thing. */
export function record(): Listening<Blob | null> {
  hush()
  soundFor('play-and-record')
  let recorder: MediaRecorder | null = null
  let over = false
  const stop = () => {
    over = true
    if (recorder?.state === 'recording') recorder.stop()
  }
  const done = (async () => {
    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    } catch (e) {
      throw new ListenError(e instanceof DOMException && e.name === 'NotAllowedError' ? 'blocked' : 'unavailable')
    }
    const release = () => stream.getTracks().forEach((t) => t.stop())
    if (over) {
      release()
      return null
    }
    try {
      const parts: Blob[] = []
      const rec = new MediaRecorder(stream)
      recorder = rec
      rec.ondataavailable = (e) => parts.push(e.data)
      const stopped = new Promise((resolve) => { rec.onstop = resolve })
      rec.start()
      const timer = setTimeout(stop, MAX_MS)
      await stopped
      clearTimeout(timer)
      return parts.some((p) => p.size) ? new Blob(parts, { type: rec.mimeType }) : null
    } catch {
      throw new ListenError('unavailable')
    } finally {
      release()
    }
  })()
  return { done, stop, cancel: stop }
}
