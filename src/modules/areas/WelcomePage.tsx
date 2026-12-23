import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { getErrorMessage } from '@/lib/errors'
import { supabase } from '@/lib/supabase'
import { AreaPicker } from './AreaPicker'
import { useCreateHousehold } from './api'

/** Signed in with a new account: pick areas in order, which opens your own household. Sized to fit a phone screen. */
export function WelcomePage() {
  const [areas, setAreas] = useState<string[]>([])
  const create = useCreateHousehold()
  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col gap-5 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(1.25rem,env(safe-area-inset-top))] sm:justify-center">
      <div>
        <h1 className="text-balance text-3xl font-semibold tracking-tight">What matters most to you?</h1>
        <p className="mt-2 text-pretty text-muted-foreground">Tap your favourites in order. They go first in your menu, and everything else is still there. You can change it in Settings.</p>
      </div>
      <AreaPicker value={areas} onChange={setAreas} disabled={create.isPending} />
      <div className="mt-auto grid gap-2 sm:mt-0">
        {create.error ? <p role="alert" className="text-sm text-destructive">{getErrorMessage(create.error)}</p> : null}
        <Button size="lg" disabled={!areas.length || create.isPending} onClick={() => create.mutate(areas, { onError: () => undefined })}>
          {create.isPending ? 'Setting up…' : areas.length ? 'Start' : 'Pick at least one'}
        </Button>
        <Button variant="ghost" size="sm" onClick={() => supabase.auth.signOut()}>Sign out</Button>
      </div>
    </main>
  )
}
