import { LayoutDashboard, FolderKanban, CheckSquare, ListTodo, MessagesSquare, Video, Clock3, UsersRound, Activity } from 'lucide-react'
import { ACTIONS } from '../../lib/permissions'

// One list drives the sidebar, the mobile drawer and the bottom tab bar.
// `action` = hidden unless the role passes that permission (Spec §4.1).
export const NAV_SECTIONS = [
  {
    label: 'Workspace',
    items: [
      { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/projects', label: 'Projects', icon: FolderKanban },
      { to: '/backlog', label: 'Backlog', icon: ListTodo, action: ACTIONS.MANAGE_TASKS },
      { to: '/my-tasks', label: 'My Tasks', icon: CheckSquare, action: ACTIONS.MANAGE_TASKS },
    ],
  },
  {
    label: 'Collaborate',
    items: [
      { to: '/chat', label: 'Chat', icon: MessagesSquare },
      { to: '/meetings', label: 'Meetings', icon: Video },
    ],
  },
  {
    label: 'Administration',
    items: [
      { to: '/reports/time', label: 'Time Reports', icon: Clock3, action: ACTIONS.VIEW_BILLABLE_REPORTS },
      { to: '/activity', label: 'Recent activity', icon: Activity, action: ACTIONS.PROVISION_PROJECTS },
      { to: '/members', label: 'Members & Access', icon: UsersRound, action: ACTIONS.PROVISION_PROJECTS },
    ],
  },
]

export const BOTTOM_TABS = ['/dashboard', '/projects', '/chat', '/meetings']
