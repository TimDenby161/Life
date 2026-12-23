import type { AppModule } from '@/modules/registry'
import { AREAS } from './areas'

const ON_BAR = 3

/**
 * The menu in someone's own order: Home and their first three areas on the
 * bottom bar, then the rest of what they picked, then what they didn't (most
 * popular first). Nothing is hidden. With no areas picked it's the usual order.
 */
export function menuFor(modules: AppModule[], areas: string[] | null) {
  if (!areas?.length) {
    return {
      primary: modules.filter((m) => m.mobilePrimary).toSorted((a, b) => a.mobilePrimary! - b.mobilePrimary!),
      interests: modules.filter((m) => !m.mobilePrimary && m.group !== 'app'),
      appPages: modules.filter((m) => m.group === 'app'),
    }
  }
  const byId = new Map(modules.map((m) => [m.id, m]))
  const ranked = [...new Set([...areas, ...AREAS.map((a) => a.id)])].flatMap((id) => byId.get(id) ?? [])
  const bar = ranked.slice(0, ON_BAR)
  // A page of the app's own (Tasks, Calendar…) stays with those unless it was picked.
  const interests = ranked.slice(ON_BAR).filter((m) => areas.includes(m.id) || m.group !== 'app')
  const used = new Set(['home', ...bar.map((m) => m.id), ...interests.map((m) => m.id)])
  return {
    primary: [...modules.filter((m) => m.id === 'home'), ...bar],
    interests,
    appPages: modules.filter((m) => !used.has(m.id)),
  }
}
