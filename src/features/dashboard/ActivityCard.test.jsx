import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, it, expect } from 'vitest'
import { ActivityCard } from './DashboardWidgets'
import { useProjectsStore } from '../../store/projectsStore'
import { useSessionStore } from '../../store/sessionStore'

// Regression: a developer's dashboard went blank because the activity feed contained an entry by an admin
// the developer is not allowed to see (not a teammate), so the author could not be looked up.
describe('ActivityCard with an author the viewer cannot see', () => {
  it('shows "Someone" instead of crashing', () => {
    useProjectsStore.setState({ users: [{ id: 'dev1', name: 'Chinni Gopi', role: 'DEV', color: '#4f46e5' }] })
    useSessionStore.setState({ userId: 'dev1' })
    const activity = [{ id: 'a1', actor_id: 'hidden-admin', kind: 'COMMENT', text: 'moved a task', task_key: 'TE2-1', at: new Date().toISOString() }]
    render(<MemoryRouter><ActivityCard activity={activity} /></MemoryRouter>)
    expect(screen.getByText('Someone')).toBeInTheDocument()
    expect(screen.getByText(/moved a task/)).toBeInTheDocument()
  })
})
