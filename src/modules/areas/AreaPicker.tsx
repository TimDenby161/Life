import { cn } from '@/lib/utils'
import { menuModules } from '@/modules/registry'
import { AREAS, toggleArea } from './lib/areas'

/** Every area, most popular first. Tapping one gives it the next number; tapping it again takes it out. */
export function AreaPicker({ value, onChange, disabled }: { value: string[]; onChange: (areas: string[]) => void; disabled?: boolean }) {
  return (
    <div className="grid grid-cols-3 gap-2 sm:grid-cols-5" role="group" aria-label="Areas, in order of importance">
      {AREAS.map(({ id }) => {
        const m = menuModules.find((x) => x.id === id)
        if (!m) return null
        const rank = value.indexOf(id) + 1
        return (
          <button
            key={id}
            type="button"
            aria-pressed={rank > 0}
            aria-label={rank ? `${m.label}, number ${rank}` : m.label}
            disabled={disabled}
            onClick={() => onChange(toggleArea(value, id))}
            className={cn(
              'relative grid min-h-[clamp(4rem,10dvh,6.5rem)] content-center justify-items-center gap-1.5 rounded-xl border px-1 py-2.5 text-[13px] font-medium leading-tight transition-colors',
              rank ? 'border-primary bg-accent text-accent-foreground' : 'border-input bg-card text-muted-foreground hover:text-foreground',
            )}
          >
            <m.icon className="size-5" aria-hidden />
            {m.label}
            {rank ? (
              <span className="absolute right-1.5 top-1.5 grid size-5 place-items-center rounded-full bg-primary text-[11px] font-semibold tabular-nums text-primary-foreground">{rank}</span>
            ) : null}
          </button>
        )
      })}
    </div>
  )
}
