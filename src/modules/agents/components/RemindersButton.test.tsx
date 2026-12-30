import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import { RemindersButton } from './RemindersButton'

const h = vi.hoisted(() => ({
  push: { on: false, stepsEmail: true, devices: 0, thisDevice: false },
  support: 'ready',
  set: vi.fn(),
  test: vi.fn(),
}))
vi.mock('../api', () => ({
  usePushSettings: () => ({ data: h.push }),
  useSetBriefingPush: () => ({ mutate: h.set, isPending: false }),
  useSendTestPush: () => ({ mutate: h.test, isPending: false }),
}))
vi.mock('../push', () => ({ pushSupport: () => h.support }))

beforeEach(() => {
  h.push = { on: false, stepsEmail: true, devices: 0, thisDevice: false }
  h.support = 'ready'
  h.set.mockReset()
  h.test.mockReset()
  vi.stubGlobal('matchMedia', () => ({ matches: true }))
  vi.stubGlobal('Notification', { requestPermission: () => Promise.resolve('granted') })
})
const button = () => screen.queryByRole('button', { name: 'Turn on reminders' })

it('turns reminders on and sends a test in one tap', async () => {
  h.set.mockImplementation((_v, o) => o.onSuccess())
  h.test.mockImplementation((_v, o) => o.onSuccess({ status: 'ok' }))
  render(<RemindersButton />)
  await userEvent.click(button()!)
  expect(h.set.mock.calls[0][0]).toMatchObject({ on: true })
  expect(screen.getByRole('status')).toHaveTextContent('A test is on its way')
})

it('keeps what went wrong on screen', async () => {
  h.set.mockImplementation((_v, o) => o.onError(new Error('Notifications are blocked for Life.')))
  render(<RemindersButton />)
  await userEvent.click(button()!)
  expect(screen.getByRole('status')).toHaveTextContent('Notifications are blocked for Life.')
  expect(button()).toBeInTheDocument()
})

it('says how to get them where the phone can’t yet', () => {
  h.support = 'install'
  render(<RemindersButton />)
  expect(screen.getByRole('status')).toHaveTextContent('Add to Home Screen')
  expect(button()).toBeNull()
})

it('is only for someone who gets the steps email, on a phone without reminders', () => {
  h.push = { on: false, stepsEmail: false, devices: 0, thisDevice: false }
  expect(render(<RemindersButton />).container).toBeEmptyDOMElement()
  h.push = { on: true, stepsEmail: true, devices: 1, thisDevice: true }
  expect(render(<RemindersButton />).container).toBeEmptyDOMElement()
  h.push = { on: false, stepsEmail: true, devices: 0, thisDevice: false }
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  expect(render(<RemindersButton />).container).toBeEmptyDOMElement()
})
