import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, it, expect, vi, beforeEach } from 'vitest'

const retryLoad = vi.fn()
const signOutAll = vi.fn()
vi.mock('../../lib/auth', () => ({ retryLoad: (...a) => retryLoad(...a), signOutAll: (...a) => signOutAll(...a) }))
vi.mock('../../store/selectors', () => ({ useCurrentUser: () => null, useCan: () => true }))
vi.mock('../../pages/ForbiddenPage', () => ({ default: () => null }))

import { RequireAuth } from './guards'
import { useSessionStore } from '../../store/sessionStore'

const show = () => render(<MemoryRouter initialEntries={['/dashboard']}><RequireAuth><p>dashboard</p></RequireAuth></MemoryRouter>)

describe('RequireAuth when the workspace fails to load', () => {
  beforeEach(() => { retryLoad.mockClear(); signOutAll.mockClear() })

  it('keeps the person signed in and offers Try again, not the login page', async () => {
    useSessionStore.setState({ ready: true, userId: 'u1', loadError: 'TypeError: Failed to fetch' })
    show()
    expect(screen.getByText(/couldn’t load your workspace/i)).toBeInTheDocument()
    await userEvent.setup().click(screen.getByRole('button', { name: /try again/i }))
    expect(retryLoad).toHaveBeenCalledTimes(1)
    expect(signOutAll).not.toHaveBeenCalled()
  })

  it('Sign out button signs out', async () => {
    useSessionStore.setState({ ready: true, userId: 'u1', loadError: 'x' })
    show()
    await userEvent.setup().click(screen.getByRole('button', { name: /sign out/i }))
    expect(signOutAll).toHaveBeenCalledTimes(1)
  })

  it('shows the loading skeleton while the session is not ready', () => {
    useSessionStore.setState({ ready: false, userId: null, loadError: null })
    show()
    expect(screen.getByRole('status')).toBeInTheDocument()
  })
})
