import { FolderKanban, CheckSquare, MessagesSquare, Video, Clock3, UsersRound, LayoutList, ShieldCheck, KanbanSquare, FileCheck2, Gauge } from 'lucide-react'
import { ACTIONS } from '../lib/permissions'

// Describes each module that is built in a later phase. Used by <ModulePage/>.
// `access` lists the matrix actions relevant to that module so the page can
// show what the current role can do there (already live from Phase 0).
export const MODULES = {
  myTasks: {
    title: 'My Tasks', icon: CheckSquare, phase: 2, module: 'B · Agile Task Management',
    summary: 'Everything assigned to you across projects, grouped by pipeline stage.',
    coming: ['Assigned tasks grouped by status', 'Filters by project, priority and tag', 'Quick status changes and time logging'],
    access: [ACTIONS.MANAGE_TASKS, ACTIONS.LOG_TIME],
  },
  timeReports: {
    title: 'Time Reports', icon: Clock3, phase: 2, module: 'B · Agile Task Management',
    summary: 'Billable versus non-billable hours per project, person and task. Admin only.',
    coming: ['Billable / non-billable breakdown', 'Hours by project and by team member', 'Date range filter and export-ready table'],
    access: [ACTIONS.VIEW_BILLABLE_REPORTS, ACTIONS.LOG_TIME],
  },
  chat: {
    title: 'Chat', icon: MessagesSquare, phase: 4, module: 'D · Real-time Chat Interface',
    summary: 'Two channels per project, direct messages and a comment thread on every task.',
    coming: ['#project-internal (Admin & Developers only)', '#project-updates (everyone, including the Client)', '1-on-1 direct messages', 'Task threads, typing indicators and presence (simulated)'],
    access: [ACTIONS.ACCESS_INTERNAL_CHANNEL, ACTIONS.ACCESS_CLIENT_CHANNEL],
  },
  meetings: {
    title: 'Meetings', icon: Video, phase: 5, module: 'E · Video Conferencing Interface',
    summary: 'Start or join a video sync for demos and technical catch-ups.',
    coming: ['Lobby with “Start Video Sync” (Admin & Developers)', 'Join-only experience for Clients', 'Simulated call room: mute, camera, audio meter, screen share', 'Invite posted to the project channel'],
    access: [ACTIONS.VIDEO_START, ACTIONS.VIDEO_JOIN],
  },
}

// Project sub-pages (/projects/:slug/:section)
export const PROJECT_SECTIONS = {
  overview: { label: 'Overview', icon: Gauge, phase: 1, module: 'A · Workspace & Project Management', summary: 'Progress, sprint summary, members and recent activity for this project.', coming: ['Completion and sprint summary', 'Member list with Project Lead label', 'Project activity feed'], access: [ACTIONS.VIEW_PROGRESS_DASHBOARD] },
  board: { label: 'Board', icon: KanbanSquare, phase: 2, module: 'B · Agile Task Management', summary: 'Kanban board: Backlog, In Progress, Code Review, UAT and Done.', coming: ['Optimistic drag-and-drop (Admin & Developers)', 'Task drawer with Markdown descriptions and code blocks', 'Client visibility toggle (is_visible_to_client)'], access: [ACTIONS.DRAG_TASKS, ACTIONS.MANAGE_TASKS], action: ACTIONS.MANAGE_TASKS },
  backlog: { label: 'Backlog & Sprints', icon: LayoutList, phase: 2, module: 'B · Agile Task Management', summary: 'Refine the backlog and plan active sprints.', coming: ['Backlog table with priority and tag', 'Sprint assignment', 'Task create / edit / delete'], access: [ACTIONS.MANAGE_TASKS], action: ACTIONS.MANAGE_TASKS },
  time: { label: 'Time', icon: Clock3, phase: 2, module: 'B · Agile Task Management', summary: 'Log billable and non-billable hours against tasks.', coming: ['Time log form', 'Billable report (Admin only)'], access: [ACTIONS.LOG_TIME, ACTIONS.VIEW_BILLABLE_REPORTS], action: ACTIONS.LOG_TIME },
  members: { label: 'Members', icon: UsersRound, phase: 1, module: 'A · Workspace & Project Management', summary: 'Allocate members and set the Project Lead label.', coming: ['Allocate / remove members', 'Project Lead label'], access: [ACTIONS.PROVISION_PROJECTS], action: ACTIONS.PROVISION_PROJECTS },
  chat: { label: 'Chat', icon: MessagesSquare, phase: 4, module: 'D · Real-time Chat Interface', summary: 'Project channels and task threads.', coming: ['#project-internal', '#project-updates', 'Task comment threads'], access: [ACTIONS.ACCESS_INTERNAL_CHANNEL, ACTIONS.ACCESS_CLIENT_CHANNEL] },
}

export const PORTAL = { label: 'Client Portal', icon: FileCheck2, phase: 3, module: 'C · Client Portal', summary: 'Milestone progress, a simplified four-phase board and UAT approval gates.', coming: ['Milestone completion percentages', 'Planned → In Progress → Ready for Review (UAT) → Approved board', 'Approve and Request Changes (Markdown feedback) actions'], access: [ACTIONS.VIEW_PROGRESS_DASHBOARD, ACTIONS.SUBMIT_UAT_DECISION] }

export const SHIELD = ShieldCheck
