import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { LoginPage } from './LoginPage'

const signInWithPassword = vi.fn()
const resetPasswordForEmail = vi.fn()
const signUp = vi.fn()
const flags = vi.hoisted(() => ({ signupsOpen: false }))
vi.mock('@/lib/env', async (actual) => ({ ...(await actual<object>()), get signupsOpen() { return flags.signupsOpen } }))
vi.mock('@/lib/supabase', () => ({
  supabase: { auth: { signUp: (...a: unknown[]) => signUp(...a), signInWithPassword: (...a: unknown[]) => signInWithPassword(...a), resetPasswordForEmail: (...a: unknown[]) => resetPasswordForEmail(...a) } },
}))

describe('LoginPage', () => {
  beforeEach(() => {
    signInWithPassword.mockReset()
    resetPasswordForEmail.mockReset()
    signUp.mockReset()
    flags.signupsOpen = false
  })

  it('signs in with email and password', async () => {
    signInWithPassword.mockResolvedValue({ error: null })
    render(<LoginPage />)
    await userEvent.type(screen.getByLabelText('Email'), ' rob@example.com ')
    await userEvent.type(screen.getByLabelText('Password'), 'correct horse')
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(signInWithPassword).toHaveBeenCalledWith({ email: 'rob@example.com', password: 'correct horse' })
  })

  it('shows a friendly message for wrong credentials', async () => {
    signInWithPassword.mockResolvedValue({ error: Object.assign(new Error('Invalid login credentials'), { code: 'invalid_credentials' }) })
    render(<LoginPage />)
    await userEvent.type(screen.getByLabelText('Email'), 'rob@example.com')
    await userEvent.type(screen.getByLabelText('Password'), 'wrong')
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Email or password is incorrect.')
  })

  it('offers a password reset without revealing whether an account exists', async () => {
    resetPasswordForEmail.mockResolvedValue({ error: null })
    render(<LoginPage />)
    await userEvent.click(screen.getByRole('button', { name: 'Forgot your password?' }))
    await userEvent.type(screen.getByLabelText('Email'), 'someone@example.com')
    await userEvent.click(screen.getByRole('button', { name: 'Send reset link' }))
    expect(await screen.findByRole('status')).toHaveTextContent('If that address has an account')
  })

  it('says what Life is, with only made-up people in the examples', () => {
    render(<LoginPage />)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Two people, one plan')
    expect(screen.getByRole('heading', { name: 'Meals' })).toBeInTheDocument()
    expect(screen.getByText('Rob, Nina and their figures are made up.')).toBeInTheDocument()
  })

  it('does not offer an account while sign-ups are closed', () => {
    render(<LoginPage />)
    expect(screen.queryByText(/sign up|create account|register/i)).toBeNull()
  })

  describe('when sign-ups are open', () => {
    const fill = async (password: string) => {
      flags.signupsOpen = true
      render(<LoginPage />)
      await userEvent.click(screen.getByRole('button', { name: 'Create an account' }))
      await userEvent.type(screen.getByLabelText('Your name'), 'Kit')
      await userEvent.type(screen.getByLabelText('Email'), 'kit@example.com')
      await userEvent.type(screen.getByLabelText('Password'), password)
      await userEvent.click(screen.getByRole('button', { name: 'Create account' }))
    }

    it('creates an account and says to check your email when it has to be confirmed', async () => {
      signUp.mockResolvedValue({ data: { session: null }, error: null })
      await fill('long enough pw')
      expect(signUp).toHaveBeenCalledWith(expect.objectContaining({ email: 'kit@example.com', options: expect.objectContaining({ data: { display_name: 'Kit' } }) }))
      expect(await screen.findByRole('status')).toHaveTextContent('Check your email')
    })

    it('asks for a longer password before sending anything', async () => {
      await fill('short')
      expect(await screen.findByRole('alert')).toHaveTextContent('at least 10 characters')
      expect(signUp).not.toHaveBeenCalled()
    })

    it('says so when the server has sign-ups switched off', async () => {
      signUp.mockResolvedValue({ data: {}, error: Object.assign(new Error('Signups not allowed'), { code: 'signup_disabled' }) })
      await fill('long enough pw')
      expect(await screen.findByRole('alert')).toHaveTextContent('New accounts aren’t open yet.')
    })
  })
})
