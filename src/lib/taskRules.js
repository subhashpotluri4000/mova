// Pure rules for tasks, sprints and time logs (Module B). No store access here, so the same
// checks can run in forms (to show errors) and in store actions (to refuse bad data).
import { differenceInCalendarDays, parseISO, isValid } from 'date-fns'
import { TASK_STATUSES, PRIORITIES, TAGS, defaultClientVisibility } from './constants'
import { ROLES } from './permissions'

const has = (list, v) => list.some((x) => x.value === v)

/** A task may only be assigned to a non-client member of ITS project. */
export function eligibleAssignees(project, members, users) {
  if (!project) return []
  const ids = new Set(members.filter((m) => m.project_id === project.id).map((m) => m.user_id))
  return users.filter((u) => ids.has(u.id) && u.role !== ROLES.CLIENT)
}

/** Client visibility only makes sense on client-work projects; internal SaaS has no client. */
export const projectHasClient = (project) => project?.type === 'CLIENT_WORK'
export const visibilityDefault = (project, tag) => projectHasClient(project) && defaultClientVisibility(tag)

export function validateTask(v, { project, assignees, existing }) {
  const e = {}
  const title = (v.title ?? '').trim()
  if (title.length < 3) e.title = 'Give the task a title (at least 3 characters).'
  else if (title.length > 120) e.title = 'Keep the title under 120 characters.'
  if ((v.description ?? '').length > 4000) e.description = 'Description is too long (4000 characters max).'
  if (!project) e.project_id = 'Choose a project.'
  else if (project.status === 'ARCHIVED') e.project_id = 'Archived projects are read-only. Restore the project first.'
  if (!has(TAGS, v.tag)) e.tag = 'Choose a task type.'
  if (!has(PRIORITIES, v.priority)) e.priority = 'Choose a priority.'
  if (!has(TASK_STATUSES, v.status)) e.status = 'Choose a status.'
  if (v.due_date) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v.due_date) || !isValid(parseISO(v.due_date))) e.due_date = 'Enter a valid date.'
  }
  if (v.assignee_id) {
    const sameAsBefore = existing && existing.assignee_id === v.assignee_id
    if (!sameAsBefore && !assignees.some((u) => u.id === v.assignee_id)) e.assignee_id = 'Only developers or admins on this project can be assigned.'
  }
  if (v.is_visible_to_client && !projectHasClient(project)) e.is_visible_to_client = 'Internal projects have no client, so tasks can’t be client-visible.'
  return e
}

export function validateSprint(v, { project, sprints, editingId }) {
  const e = {}
  const name = (v.name ?? '').trim()
  if (name.length < 3) e.name = 'Give the sprint a name (at least 3 characters).'
  else if (sprints.some((s) => s.project_id === project?.id && s.id !== editingId && s.name.trim().toLowerCase() === name.toLowerCase())) e.name = 'This project already has a sprint with that name.'
  if (!project) e.project_id = 'Choose a project.'
  else if (project.status === 'ARCHIVED') e.project_id = 'Archived projects are read-only.'
  if (!v.starts_at) e.starts_at = 'Choose a start date.'
  if (!v.ends_at) e.ends_at = 'Choose an end date.'
  if (v.starts_at && v.ends_at && v.ends_at < v.starts_at) e.ends_at = 'The end date must be on or after the start date.'
  if (!['PLANNED', 'ACTIVE', 'COMPLETED'].includes(v.state)) e.state = 'Choose a status.'
  if (v.state === 'ACTIVE' && sprints.some((s) => s.project_id === project?.id && s.id !== editingId && s.state === 'ACTIVE')) e.state = 'This project already has an active sprint. Complete it first.'
  if ((v.goal ?? '').length > 200) e.goal = 'Keep the goal under 200 characters.'
  return e
}

/**
 * Parse a duration typed as "1.5", "1h 30m", "90m", "2h" or "1:30" into hours.
 * Returns null if it isn't a sensible duration (0 < hours ≤ 24).
 */
export function parseDuration(input) {
  const s = String(input ?? '').trim().toLowerCase()
  if (!s) return null
  let h = null
  let m
  if ((m = s.match(/^(\d+(?:\.\d+)?)$/))) h = parseFloat(m[1])
  else if ((m = s.match(/^(\d+):([0-5]?\d)$/))) h = parseInt(m[1], 10) + parseInt(m[2], 10) / 60
  else if ((m = s.match(/^(?:(\d+(?:\.\d+)?)\s*h(?:ours?|rs?)?)?\s*(?:(\d+)\s*m(?:in(?:ute)?s?)?)?$/)) && (m[1] || m[2])) h = (m[1] ? parseFloat(m[1]) : 0) + (m[2] ? parseInt(m[2], 10) / 60 : 0)
  if (h === null || !Number.isFinite(h) || h <= 0 || h > 24) return null
  return Math.round(h * 100) / 100
}

export function validateTimeLog(v) {
  const e = {}
  if (!v.task_id) e.task_id = 'Choose a task.'
  const h = parseDuration(v.duration)
  if (h === null) e.duration = 'Enter a duration like 1.5, 1h 30m or 45m (up to 24h).'
  const d = (v.description ?? '').trim()
  if (d.length < 3) e.description = 'Add a short note about the work (at least 3 characters).'
  else if (d.length > 200) e.description = 'Keep the note under 200 characters.'
  return { errors: e, hours: h }
}

export const formatDuration = (hrs) => {
  const total = Math.round(hrs * 60)
  const h = Math.floor(total / 60)
  const m = total % 60
  return h && m ? `${h}h ${m}m` : h ? `${h}h` : `${m}m`
}

/** 'overdue' | 'soon' (≤2 days) | 'ok' | null — for the due-date chip. Done tasks are never overdue. */
export function dueState(task) {
  if (!task.due_date || task.status === 'DONE') return null
  const diff = differenceInCalendarDays(parseISO(task.due_date), new Date())
  return diff < 0 ? 'overdue' : diff <= 2 ? 'soon' : 'ok'
}

export const nextKeyNumber = (project, tasks, counters) => {
  const prefix = `${project.key}-`
  const fromTasks = Math.max(0, ...tasks.filter((t) => t.project_id === project.id && t.key.startsWith(prefix)).map((t) => parseInt(t.key.slice(prefix.length), 10) || 0))
  return Math.max(fromTasks, counters[project.id] ?? 0) + 1
}

export const nextId = (prefix, list) => `${prefix}${Math.max(0, ...list.map((x) => parseInt(String(x.id).slice(prefix.length), 10) || 0)) + 1}`

export const statusLabel = (v) => TASK_STATUSES.find((s) => s.value === v)?.label ?? v
export const priorityLabel = (v) => PRIORITIES.find((p) => p.value === v)?.label ?? v
export const tagLabel = (v) => TAGS.find((t) => t.value === v)?.label ?? v
