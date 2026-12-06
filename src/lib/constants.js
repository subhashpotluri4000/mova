// Enumerations from Spec §3.1 plus their display metadata.
// `tone` maps to the `.ap-pill--{tone}` style in the design system.

export const TASK_STATUSES = [
  { value: 'BACKLOG', label: 'Backlog', tone: 'neutral', color: '#94a3b8' },
  { value: 'IN_PROGRESS', label: 'In Progress', tone: 'info', color: '#0ea5e9' },
  { value: 'CODE_REVIEW', label: 'Code Review', tone: 'violet', color: '#8b5cf6' },
  { value: 'UAT', label: 'UAT', tone: 'warning', color: '#f59e0b' },
  { value: 'DONE', label: 'Done', tone: 'success', color: '#22c55e' },
]

export const PRIORITIES = [
  { value: 'LOW', label: 'Low', tone: 'neutral' },
  { value: 'MEDIUM', label: 'Medium', tone: 'info' },
  { value: 'HIGH', label: 'High', tone: 'warning' },
  { value: 'CRITICAL', label: 'Critical', tone: 'danger' },
]

export const TAGS = [
  { value: 'FEATURE', label: 'Feature', tone: 'primary' },
  { value: 'BUG', label: 'Bug', tone: 'danger' },
  { value: 'HOTFIX', label: 'Hotfix', tone: 'warning' },
  { value: 'CHORE', label: 'Chore', tone: 'neutral' },
]

export const PROJECT_TYPES = [
  { value: 'CLIENT_WORK', label: 'Client Work', tone: 'primary' },
  { value: 'INTERNAL_SAAS', label: 'Internal SaaS', tone: 'violet' },
]

export const PROJECT_STATUSES = [
  { value: 'ACTIVE', label: 'Active', tone: 'success' },
  { value: 'ARCHIVED', label: 'Archived', tone: 'neutral' },
]

// Client Portal board — Spec §4.3 (four phases)
export const CLIENT_PHASES = [
  { value: 'PLANNED', label: 'Planned', color: '#94a3b8' },
  { value: 'IN_PROGRESS', label: 'In Progress', color: '#0ea5e9' },
  { value: 'READY_FOR_REVIEW', label: 'Ready for Review', color: '#f59e0b' },
  { value: 'APPROVED', label: 'Approved', color: '#22c55e' },
]

// Internal 5-stage pipeline → client 4-phase board
const STATUS_TO_PHASE = {
  BACKLOG: 'PLANNED',
  IN_PROGRESS: 'IN_PROGRESS',
  CODE_REVIEW: 'IN_PROGRESS',
  UAT: 'READY_FOR_REVIEW',
  DONE: 'APPROVED',
}
export const toClientPhase = (status) => STATUS_TO_PHASE[status]

// Plain-language help for non-technical clients (no internal terms such as CODE_REVIEW or BACKLOG)
export const CLIENT_PHASE_HELP = {
  PLANNED: 'Lined up and scheduled. Work hasn’t started yet.',
  IN_PROGRESS: 'Our team is building and checking this.',
  READY_FOR_REVIEW: 'Built and waiting for your approval.',
  APPROVED: 'You’ve signed this off. It’s done.',
}

// Spec §4.2: BUG, HOTFIX and CHORE default to hidden from the client.
export const defaultClientVisibility = (tag) => tag === 'FEATURE'

// Chat endpoints every project auto-generates (Spec §4.4)
export const CHANNEL_NAMES = { INTERNAL: '#project-internal', CLIENT: '#project-updates' }

const find = (list, value) => list.find((x) => x.value === value)
export const statusMeta = (v) => find(TASK_STATUSES, v)
export const priorityMeta = (v) => find(PRIORITIES, v)
export const tagMeta = (v) => find(TAGS, v)
export const projectTypeMeta = (v) => find(PROJECT_TYPES, v)
export const projectStatusMeta = (v) => find(PROJECT_STATUSES, v)
