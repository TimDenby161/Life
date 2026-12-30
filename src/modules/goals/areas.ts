import { AREAS } from '../../../supabase/functions/_shared/agents/ideas.ts'

/** The areas a goal can be in. Learning is served by the daily article and home by its jobs, not by a planned step. */
export const GOAL_AREAS: readonly { key: string; label: string }[] = [{ key: 'reading', label: 'Learning' }, ...AREAS, { key: 'home', label: 'Home' }]
