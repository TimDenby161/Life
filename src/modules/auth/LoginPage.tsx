import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Field, Input } from '@/components/ui/input'
import { signupsOpen } from '@/lib/env'
import { getErrorMessage } from '@/lib/errors'
import { supabase } from '@/lib/supabase'
import { Landing } from './Landing'
import { MIN_PASSWORD_LENGTH } from './SetPasswordPage'

type Mode = 'signin' | 'signup' | 'forgot'

const TEXT: Record<Mode, { title: string; button: string }> = {
  signin: { title: 'Sign in', button: 'Sign in' },
  signup: { title: 'Create an account', button: 'Create account' },
  forgot: { title: 'Reset your password', button: 'Send reset link' },
}

/** Signed out: the landing page around the sign-in form. The form keeps its own state, so typing doesn't redraw the page. */
export function LoginPage() {
  return (
    <Landing>
      <SignInForm />
    </Landing>
  )
}

function SignInForm() {
  const [mode, setMode] = useState<Mode>('signin')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  function go(next: Mode) {
    setMode(next)
    setError(null)
    setNotice(null)
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      if (mode === 'signin') {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
        if (error) throw error
      } else if (mode === 'signup') {
        if (password.length < MIN_PASSWORD_LENGTH) return setError(`Use at least ${MIN_PASSWORD_LENGTH} characters for your password.`)
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { display_name: name.trim() }, emailRedirectTo: new URL(import.meta.env.BASE_URL, window.location.origin).toString() },
        })
        if (error) throw error
        // With a session the app moves on to picking areas; without one the address has to be confirmed first.
        if (!data.session) setNotice('Check your email and follow the link to finish.')
      } else {
        const redirectTo = new URL(import.meta.env.BASE_URL, window.location.origin).toString()
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo })
        if (error) throw error
        setNotice('If that address has an account, a reset link is on its way.')
      }
    } catch (err) {
      const code = (err as { code?: string }).code
      setError(
        code === 'invalid_credentials' ? 'Email or password is incorrect.'
        : code === 'signup_disabled' ? 'New accounts aren’t open yet.'
        : getErrorMessage(err),
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-4 rounded-2xl bg-card p-5 shadow-lg sm:p-6">
      <h2 className="text-lg font-semibold tracking-tight">{TEXT[mode].title}</h2>
      {mode === 'signup' ? (
        <Field label="Your name" htmlFor="name">
          <Input id="name" autoComplete="given-name" required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
      ) : null}
      <Field label="Email" htmlFor="email">
        <Input
          id="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </Field>
      {mode !== 'forgot' ? (
        <Field label="Password" htmlFor="password" hint={mode === 'signup' ? `At least ${MIN_PASSWORD_LENGTH} characters` : undefined}>
          <Input
            id="password"
            type="password"
            autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </Field>
      ) : null}
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p role="status" className="text-sm text-success">
          {notice}
        </p>
      ) : null}
      <Button type="submit" size="lg" disabled={busy}>
        {busy ? 'Please wait…' : TEXT[mode].button}
      </Button>
      {signupsOpen && mode === 'signin' ? (
        <Button variant="outline" size="lg" onClick={() => go('signup')}>Create an account</Button>
      ) : null}
      <button type="button" className="text-sm text-muted-foreground hover:text-foreground" onClick={() => go(mode === 'signin' ? 'forgot' : 'signin')}>
        {mode === 'signin' ? 'Forgot your password?' : 'Back to sign in'}
      </button>
    </form>
  )
}
