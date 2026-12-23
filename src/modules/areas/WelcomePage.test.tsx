import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { WelcomePage } from './WelcomePage'

const rpc = vi.fn()
vi.mock('@/lib/supabase', () => ({ supabase: { rpc: (...a: unknown[]) => rpc(...a), auth: { signOut: vi.fn() } } }))

it('ranks areas in the order they are tapped and opens a household with them', async () => {
  rpc.mockResolvedValue({ data: 'id', error: null })
  render(<QueryClientProvider client={new QueryClient()}><WelcomePage /></QueryClientProvider>)
  expect(screen.getByRole('button', { name: 'Pick at least one' })).toBeDisabled()
  for (const name of ['Health', 'Meals', 'Tasks', 'Health']) await userEvent.click(screen.getByRole('button', { name: new RegExp(`^${name}`) }))
  expect(screen.getByRole('button', { name: 'Meals, number 1' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Tasks, number 2' })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Start' }))
  expect(rpc).toHaveBeenCalledWith('create_my_household', { p_areas: ['meals', 'tasks'] })
})
