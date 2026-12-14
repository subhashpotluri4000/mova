import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, it, expect } from 'vitest'
import MeetingsPage from './MeetingsPage'
import { useSessionStore } from '../../store/sessionStore'

describe('Meetings page for real accounts', () => {
  it('explains that meetings are coming soon instead of showing a broken screen', () => {
    useSessionStore.setState({ mode: 'real', userId: 'u1', ready: true })
    render(<MemoryRouter><MeetingsPage /></MemoryRouter>)
    expect(screen.getByText(/meetings are coming soon/i)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /new meeting/i })).not.toBeInTheDocument()
  })
})
